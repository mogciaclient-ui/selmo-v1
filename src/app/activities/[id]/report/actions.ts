"use server";

import { isSeqmoAllowed } from "@/lib/seqmo/server";
import { salesProcesses, companionExtras } from "@/domain/activities/report-options";
import { axcelOrderReasons, axcelLossDetails } from "@/domain/activities/axcel-reasons";
import { optionalReportNumber } from "@/domain/activities/optional-number";
import { findProductOptions } from "@/infrastructure/supabase/product-options-repository";
import { salesManualContext } from "@/lib/activities/sales-manuals";
import { missingReportFields } from "@/domain/schedules/report-requirements";
import { canActAsSalesRep } from "@/lib/auth/roles";

import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth/get-current-user";
import { analyzeSalesTranscript } from "@/lib/openai/analyze-sales-transcript";
import { syncOpportunityFromActivity } from "@/lib/activities/sync-opportunity-from-activity";
import { processActivityAudio } from "@/lib/activities/process-activity-audio";
import { syncNextVisitFromReport } from "@/lib/activities/sync-next-visit-from-report";

export type DetailedReportState = { success?: boolean; message?: string };
const text = (max = 500) => z.string().trim().max(max);
const optionalText = (max = 500) => text(max).optional().default("");
const reportSchema = z.object({
  id: z.uuid(), activityOwnerId: z.uuid(), registrationType: z.enum(["actual", "planned"]), salesType: text(100), salesProcess: text(100),
  activityStatus: optionalText(100), activityDate: optionalText(10), product: text(200), customerContact: optionalText(200),
  axcelOrderReason: z.union([z.enum(axcelOrderReasons), z.literal("")]).optional(),
  axcelLossDetail: z.union([z.enum(axcelLossDetails), z.literal("")]).optional(),
  confidence: optionalText(100), collaborationProposal: optionalText(100), dealChange: optionalText(100),
  customerAttribute: optionalText(200),
  startTime: text(5), endTime: text(5), details: optionalText(5000), visitCount: optionalText(100),
  appointmentType: optionalText(200), negotiator: optionalText(200), negotiatorTitle: optionalText(200), dealStage: optionalText(100), vendor: optionalText(200),
  model: optionalText(200), proposedModel: optionalText(200), currentLeaseCompany: optionalText(200), leaseCompany: optionalText(200),
  currentLeaseFee: optionalReportNumber, proposedLeaseFee: optionalReportNumber,
  stayMinutes: optionalReportNumber, plannedStayMinutes: optionalReportNumber,
  remainingLeasePayments: optionalReportNumber, pricingSetting: optionalText(100), aiTranscript: optionalText(30000),
  audioPath: optionalText(1000), audioContentType: optionalText(100),
});

export async function saveDetailedActivityReport(_: DetailedReportState, formData: FormData): Promise<DetailedReportState> {
  const context = await getCurrentUser();
  if (!context) return { message: "ログインし直してください。" };
  if (!await isSeqmoAllowed(context, { operation: "activities.analyze", write: true })) return { message: "現在この操作は保護機能で制限されています。" };
  if (!canActAsSalesRep(context.role)) return { message: "管理者アカウントは閲覧専用です。" };
  const parsed = reportSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { message: parsed.error.issues[0]?.message ?? "入力内容を確認してください。" };
  const input = parsed.data;
  if (input.salesType === "IT営業外活動") input.activityStatus = "";
  if (input.activityStatus !== "提案中") input.confidence = "";
  if (input.salesType !== "IT営業活動" || input.activityStatus !== "提案中") {
    input.dealChange = "";
    input.customerAttribute = "";
  }
  const missingFields = missingReportFields(formData, input.salesType, input.activityStatus, input.registrationType === "actual");
  if (missingFields.length) return { message: "活動詳細の必須項目を入力してください。" };
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(input.startTime) || !/^([01]\d|2[0-3]):[0-5]\d$/.test(input.endTime)) return { message: "活動日時を確認してください。" };

  if (!salesProcesses[input.salesType]?.includes(input.salesProcess)) return { message: "営業タイプと営業プロセスの組み合わせを確認してください。" };
  if (input.salesType !== "IT営業外活動" && !["提案中", "受注", "失注"].includes(input.activityStatus)) return { message: "ステータスを確認してください。" };
  const value = (name: string) => String(formData.get(name) ?? "").trim();
  const list = (name: string) => formData.getAll(name).flatMap((item) => String(item).split(/[、,]/)).map((item) => item.trim()).filter(Boolean);
  const missing = (fields: Array<[string, string]>) => fields.find(([name]) => !value(name));
  const requiredCommon: Array<[string, string]> = [["product", "商材"], ["startTime", "活動開始時間"], ["endTime", "活動終了時間"]];
  if (input.activityStatus === "提案中") requiredCommon.push(["confidence", "確度"]);
  if (input.activityStatus === "受注") requiredCommon.push(["orderAmount", "受注額"], ["orderDate", "受注日"]);
  if (["IT営業活動", "IT同行活動"].includes(input.salesType) && input.activityStatus === "提案中") requiredCommon.push(["nextVisitDate", "次回アクション日"], ["nextActionDetails", "次回アクション内容"]);
  if (["IT営業外活動", "IT同行活動", "CS営業活動", "CS営業外活動"].includes(input.salesType)) requiredCommon.push(["stayMinutes", "滞在時間"]);
  const missingField = missing(requiredCommon);
  if (missingField) return { message: `${missingField[1]}を入力してください。` };
  let activityQuery = context.db.from("activities").select("id,updated_at,department_id,employee_id,customer_id,title,starts_at,schedule_details,common_report").eq("id", input.id).eq("organization_id", context.organizationId);
  activityQuery = activityQuery.eq("employee_id", context.employeeId);
  const { data: activity, error: lookupError } = await activityQuery.maybeSingle();
  if (lookupError || !activity) return { message: "この活動を登録する権限がありません。" };
  input.activityDate = new Date(activity.starts_at).toLocaleDateString("sv-SE", { timeZone: "Asia/Tokyo" });
  if (formData.has("draftBase")) {
    const { data: draft, error: draftError } = await context.db.from("activity_report_drafts").select("revision")
      .eq("activity_id", input.id).eq("organization_id", context.organizationId).eq("employee_id", context.employeeId).maybeSingle();
    if (draftError || new Date(activity.updated_at).getTime() !== new Date(value("draftBase")).getTime() || (draft?.revision ?? 0) !== Number(value("draftRevision"))) {
      return { message: "別の画面で活動または下書きが更新されました。入力内容をコピーしてから再読み込みしてください。" };
    }
  }
  if (input.audioPath && !input.audioPath.startsWith(`${context.organizationId}/activities/${input.id}/`)) return { message: "アップロードした音声の保存先が不正です。" };

  const attendeeEmployeeIds: string[] = [];
  const assigneeKeys = [String(formData.get("appointmentOwnerId") ?? ""), String(formData.get("fieldOwnerId") ?? ""), String(formData.get("companionOwnerId") ?? "")].filter(Boolean);
  const relatedEmployeeIds = [...new Set([input.activityOwnerId, ...attendeeEmployeeIds, ...assigneeKeys.filter((id) => !id.startsWith("special:"))])];
  const employeeQuery = context.db.from("employees").select("id,name,primary_department_id").eq("organization_id", context.organizationId).eq("status", "active").in("id", relatedEmployeeIds);
  const { data: employeeRows, error: employeeError } = await employeeQuery;
  if (employeeError) return { message: "社員マスタを確認できませんでした。" };
  const employeeNames = new Map((employeeRows ?? []).map((employee) => [employee.id, employee.name]));
  if (!employeeNames.has(input.activityOwnerId)) return { message: "活動担当者を選び直してください。" };
  if (relatedEmployeeIds.some((id) => !employeeNames.has(id))) return { message: "選択した社内担当者を確認してください。" };
  const specialNames = new Map<string, string>([["special:none", "該当なし"], ["special:external", "外部"], ["special:ntt", "NTT"], ["special:manufacturer", "メーカー"], ...companionExtras.map(item => [`special:${item.id}`, item.name] as [string, string])]);
  if (assigneeKeys.some((id) => !employeeNames.has(id) && !specialNames.has(id))) return { message: "選択した担当者を確認してください。" };
  const companion = value("companionOwnerId");
  if (["special:none", "special:external", "special:ntt"].includes(companion)) return { message: "同行担当を選び直してください。同行者がいない場合は未選択にしてください。" };
  if (input.activityOwnerId !== context.employeeId) return { message: "活動担当者を変更する権限がありません。" };

  let startsAt: Date | undefined;
  let endsAt: Date | undefined;
  if (input.activityDate && input.startTime && input.endTime) {
    startsAt = new Date(`${input.activityDate}T${input.startTime}:00+09:00`);
    endsAt = new Date(`${input.activityDate}T${input.endTime}:00+09:00`);
    if (Number.isNaN(startsAt.getTime()) || Number.isNaN(endsAt.getTime())) return { message: "活動日時の形式を確認してください。" };
    if (endsAt <= startsAt) return { message: "終了時刻は開始時刻より後にしてください。" };
  }

  const analysisRequested = Boolean(input.aiTranscript || input.audioPath);
  const previousCommon = (activity.common_report ?? {}) as Record<string, unknown>;
  let products: Array<{ name: string; amount: string; quantity: string; main: boolean }> = [];
  try { products = z.array(z.object({ name: z.string().min(1).max(200), amount: z.string().max(20), quantity: z.string().max(20), main: z.boolean() })).max(20).parse(JSON.parse(value("productsJson") || "[]")); } catch { return { message: "商材の入力内容を確認してください。" }; }
  products = products.map(product => ({ ...product, quantity: "" }));
  if (!products.length || products.filter((product) => product.main).length !== 1 || products.find(product => product.main)?.name !== input.product) return { message: "メイン商材を選択してください。" };
  const masterProducts = await findProductOptions(context.db, context.organizationId).catch(() => null);
  if (!masterProducts) return { message: "商材マスタを取得できませんでした。" };
  const historicalProducts = [previousCommon.product, activity.schedule_details?.product, ...(Array.isArray(previousCommon.products) ? previousCommon.products.map((p: { name?: string }) => p.name) : [])].filter((name): name is string => typeof name === "string" && Boolean(name));
  const allowedProducts = new Set([...masterProducts, ...historicalProducts]);
  if (products.some(product => !allowedProducts.has(product.name))) return { message: "商材マスタから有効な商材を選択してください。" };
  const hasNextAction = ["IT営業活動", "IT同行活動"].includes(input.salesType) && input.activityStatus === "提案中";
  const showNextActionOnCalendar = hasNextAction && value("showNextActionOnCalendar") === "1";
  if (hasNextAction && !z.iso.date().safeParse(value("nextVisitDate")).success) return { message: "次回アクション日を確認してください。" };
  const common = {
    ...previousCommon,
    registrationType: input.registrationType, salesType: input.salesType, salesProcess: input.salesProcess, activityStatus: input.activityStatus,
    activityDate: input.activityDate, endTime: input.endTime, product: input.product, products,
    confidence: input.confidence, collaborationProposal: input.collaborationProposal,
    dealChange: input.dealChange, contactRoles: list("contactRoles"),
    customerAttribute: input.customerAttribute,
    activityLocation: "", priority: "", nextVisitDate: hasNextAction ? value("nextVisitDate") : "", showNextActionOnCalendar,
    expectedOrderYear: value("expectedOrderYear"), expectedOrderMonth: value("expectedOrderMonth"), orderAmount: value("orderAmount"), orderQuantity: "", orderDate: value("orderDate"),
    lossReason: value("lossReason"), holdReason: value("holdReason"), commonNotes: "", nextActionDetails: hasNextAction ? value("nextActionDetails") : "", followUpVisitDate: "",
    ...(input.axcelOrderReason !== undefined ? { axcelOrderReason: input.axcelOrderReason } : {}),
    ...(input.axcelLossDetail !== undefined ? { axcelLossDetail: input.axcelLossDetail } : {}),
    oaOrderReason: value("oaOrderReason"), oaLossDetail: value("oaLossDetail"),
    speakerSeparationStatus: analysisRequested ? "pending" : String(previousCommon.speakerSeparationStatus ?? ""),
    aiAnalysisStatus: analysisRequested ? "waiting_for_speaker_separation" : String(previousCommon.aiAnalysisStatus ?? ""),
  };
  const individual = {
    startTime: input.startTime, endTime: input.endTime, details: input.details, visitCount: input.visitCount,
    activityOwnerId: input.activityOwnerId,
    appointmentOwnerId: value("appointmentOwnerId"), appointmentOwner: employeeNames.get(value("appointmentOwnerId")) ?? specialNames.get(value("appointmentOwnerId")) ?? "",
    fieldOwnerId: value("fieldOwnerId"), fieldOwner: employeeNames.get(value("fieldOwnerId")) ?? specialNames.get(value("fieldOwnerId")) ?? "",
    companionOwnerId: value("companionOwnerId"), companionOwner: employeeNames.get(value("companionOwnerId")) ?? specialNames.get(value("companionOwnerId")) ?? "",
    appointmentType: input.appointmentType, negotiator: input.negotiator, negotiatorTitle: input.negotiatorTitle,
    dealStage: input.dealStage, vendor: input.vendor, model: input.model, proposedModel: input.proposedModel,
    currentLeaseCompany: input.currentLeaseCompany, leaseCompany: input.leaseCompany,
    currentLeaseFee: input.currentLeaseFee, proposedLeaseFee: input.proposedLeaseFee,
    remainingLeasePayments: input.remainingLeasePayments, pricingSetting: input.pricingSetting,
    stayMinutes: input.stayMinutes, plannedStayMinutes: input.plannedStayMinutes, travelMinutes: value("travelMinutes"), returnTime: value("returnTime"),
    csCustomerRank: value("csCustomerRank"), itCustomerRank: value("itCustomerRank"), respondent: value("respondent"), vehicle: value("vehicle"), csActivityContent: value("csActivityContent"), episode: value("episode"),
    csNonSalesActivity: value("csNonSalesActivity"), constructionContent: value("constructionContent"), constructionProgress: value("constructionProgress"),
    homeworkAcquired: value("homeworkAcquired"), homeworkDetails: value("homeworkDetails"), nextAppointment: value("nextAppointment"), effectMeasurementItems: list("effectMeasurementItems"), referral: value("referral"), remote: value("remote"),
    ...(analysisRequested ? { aiTranscript: input.aiTranscript, audioPath: input.audioPath, aiAnalysisRequested: true, speakerSeparationStatus: "pending", aiAnalysisStatus: "waiting_for_speaker_separation" } : {}),
  };
  const now = new Date().toISOString();
  const summary = [input.salesType, input.product, input.activityStatus, input.registrationType === "actual" ? input.details : "活動予定"].filter(Boolean).join(" / ");
  if (formData.has("draftBase")) {
    const { error } = await context.db.rpc("commit_activity_report_draft", {
      p_activity: input.id, p_org: context.organizationId, p_employee: context.employeeId,
      p_revision: Number(value("draftRevision")), p_base: value("draftBase"),
      p_common: common, p_individual: individual, p_start: startsAt!.toISOString(), p_end: endsAt!.toISOString(),
      p_result: summary, p_actual: input.registrationType === "actual",
    });
    if (error) return { message: error.message.includes("draft_conflict") ? "別の画面で更新されました。入力内容をコピーしてから再読み込みしてください。" : "活動を保存できませんでした。入力内容は保持しています。" };
  } else {
    if (input.registrationType === "actual") {
      const { error } = await context.db.from("activity_individual_reports").upsert({
        organization_id: context.organizationId, activity_id: input.id, employee_id: input.activityOwnerId,
        report: individual, updated_at: now,
      }, { onConflict: "activity_id,employee_id" });
      if (error) return { message: "個別活動報告を保存できませんでした。" };
    }
    const { error } = await context.db.from("activities").update({
      common_report: common, schedule_details: { ...(activity.schedule_details ?? {}), timeUndecided: false },
      employee_id: input.activityOwnerId, starts_at: startsAt!.toISOString(), ends_at: endsAt!.toISOString(),
      result: input.registrationType === "actual" ? summary : null,
      status: input.registrationType === "actual" ? "completed" : "scheduled", updated_at: now,
    }).eq("id", input.id).eq("organization_id", context.organizationId);
    if (error) return { message: "共通活動を保存できませんでした。" };
  }

  const scheduleDetails = (activity.schedule_details ?? {}) as Record<string, unknown>;
  let syncWarning = "";
  try {
    const syncedOpportunityId = input.registrationType === "actual" && input.salesType !== "IT営業外活動" ? await syncOpportunityFromActivity(context.db, {
      organizationId: context.organizationId,
      activityId: input.id,
      departmentId: activity.department_id,
      customerId: activity.customer_id,
      employeeId: input.activityOwnerId,
      title: activity.title,
      activityDate: input.activityDate,
      opportunityId: String(scheduleDetails.opportunityId ?? ""),
      opportunityName: String(scheduleDetails.opportunityName ?? ""),
      product: input.product,
      salesType: input.salesType || String(scheduleDetails.salesType ?? ""),
      salesProcess: input.salesProcess || String(scheduleDetails.salesProcess ?? ""),
      progressStep: String(previousCommon.progressStep ?? scheduleDetails.progressStep ?? ""),
      activityStatus: input.activityStatus,
      confidence: input.confidence,
    }) : String(scheduleDetails.opportunityId ?? "");
    const nextVisitDate = showNextActionOnCalendar ? value("nextVisitDate") : "";
    await syncNextVisitFromReport(context.db, {
      organizationId: context.organizationId,
      sourceActivityId: input.id,
      departmentId: activity.department_id,
      customerId: activity.customer_id,
      employeeId: input.activityOwnerId,
      nextVisitDate,
      title: value("nextActionDetails") || `${String(scheduleDetails.opportunityName ?? activity.title)} 次回訪問`,
      opportunityId: syncedOpportunityId ?? "",
      opportunityName: String(scheduleDetails.opportunityName ?? ""),
      salesType: input.salesType || String(scheduleDetails.salesType ?? ""),
      salesProcess: input.salesProcess || String(scheduleDetails.salesProcess ?? ""),
      progressStep: String(previousCommon.progressStep ?? scheduleDetails.progressStep ?? ""),
      notes: value("nextActionDetails"),
      product: input.product, customerType: String(scheduleDetails.customerType ?? ""), area: String(scheduleDetails.area ?? ""),
    });
  } catch (syncError) {
    console.error("[activity-report] opportunity sync failed", { activityId: input.id, error: syncError });
    syncWarning = "案件または次回訪問予定への反映に失敗しました。";
  }

  let message = "活動内容を保存しました。";
  if (analysisRequested) {
    const { error: queueError } = await context.db.from("activity_ai_analyses").upsert({
      organization_id: context.organizationId, activity_id: input.id, employee_id: input.activityOwnerId,
      status: input.audioPath ? "pending" : "processing", raw_transcript: input.aiTranscript, separated_transcript: null, analysis: null,
      audio_path: input.audioPath || null, model: null, error_message: null, updated_at: now,
    }, { onConflict: "activity_id" });
    if (queueError) {
      message = queueError.code === "42P01" ? "活動は保存しました。AI分析用のDB更新を適用してください。" : "活動は保存しましたが、AI分析を開始できませんでした。";
    } else if (input.audioPath) {
      after(() => processActivityAudio({ workspace: context.workspace, organizationId: context.organizationId, activityId: input.id, employeeId: input.activityOwnerId, audioPath: input.audioPath }));
      message = "活動を保存しました。音声は自動で分析され、完了後にカレンダーから確認できます。";
    } else {
      try {
        const { model, result } = await analyzeSalesTranscript(input.aiTranscript, await salesManualContext(context.db, context.organizationId, activity.department_id));
        await context.db.from("activity_ai_analyses").update({
          status: "completed", separated_transcript: result.dialogue, analysis: result,
          model, error_message: null, updated_at: new Date().toISOString(),
        }).eq("organization_id", context.organizationId).eq("activity_id", input.id);
        await context.db.from("activities").update({
          common_report: { ...common, speakerSeparationStatus: "completed", aiAnalysisStatus: "completed" },
          updated_at: new Date().toISOString(),
        }).eq("organization_id", context.organizationId).eq("id", input.id);
        message = "活動を保存し、話者分離とAI分析が完了しました。";
      } catch (analysisError) {
        const errorMessage = analysisError instanceof Error ? analysisError.message : "AI分析に失敗しました。";
        await context.db.from("activity_ai_analyses").update({ status: "failed", error_message: errorMessage, updated_at: new Date().toISOString() }).eq("organization_id", context.organizationId).eq("activity_id", input.id);
        await context.db.from("activities").update({ common_report: { ...common, speakerSeparationStatus: "failed", aiAnalysisStatus: "failed" }, updated_at: new Date().toISOString() }).eq("organization_id", context.organizationId).eq("id", input.id);
        message = `活動は保存しましたが、AI分析に失敗しました：${errorMessage}`;
      }
    }
  }
  revalidatePath("/action-plan");
  revalidatePath("/targets");
  revalidatePath("/"); revalidatePath("/results"); revalidatePath("/customers"); revalidatePath("/opportunities"); revalidatePath(`/activities/${input.id}/report`);
  revalidatePath("/analysis");
  return { success: true, message: syncWarning ? `${message} ${syncWarning}` : message };
}
