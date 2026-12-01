"use client";

import { editedReportFields } from "@/domain/activities/report-form-values";
import { axcelOrderReasons, axcelLossDetails } from "@/domain/activities/axcel-reasons";
import { optionalNumberFields, optionalNumberPattern } from "@/domain/activities/number-fields";
import { TimeSelect } from "./time-select";

import { useActionState, useEffect, useId, useRef, useState } from "react";
import { CheckCircle2, FileAudio, LoaderCircle } from "lucide-react";
import { saveDetailedActivityReport, type DetailedReportState } from "@/app/activities/[id]/report/actions";

type Member = { id: string; name: string };
import { missingReportFields } from "@/domain/schedules/report-requirements";

import { ReportFormContext, useReportField, type ReportValues } from "./report-form-context";
import { useReportAutosave, type DraftSnapshot } from "./use-report-autosave";
import { TranscriptInput } from "./transcript-input";

type Defaults = { showNextActionOnCalendar?: boolean; date: string; startTime: string; endTime: string; product: string; ownerId: string; salesType: string; salesProcess: string; activityStatus: string; nextVisitDate: string; nextActionDetails: string; details: string; aiSummary: string };

const salesProcesses: Record<string, string[]> = {
  "IT営業活動": ["IT営業活動"], "IT営業外活動": ["書類不備", "工事立会", "工事立ち会い", "下見", "納品", "フォロー"], "IT同行活動": ["IT同行活動"],
  "CS営業活動": ["CS営業活動"], "CS営業外活動": ["CS営業外活動"], "アルファサポート": ["アルファサポート"],
};
const statuses = ["提案中", "受注", "失注"];
const ranks = ["A", "B", "C", "D", "E"];

export function ActivityReportForm(props: Omit<Parameters<typeof ActivityReportEditor>[0], "initialDraft"> & { serverDraft?: DraftSnapshot; initialDraftError?: string }) {
  const [snapshot, setSnapshot] = useState<DraftSnapshot | null>(() => props.serverDraft ?? null);
  const [error, setError] = useState(props.initialDraftError ?? "");
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    if (retry === 0 && (props.serverDraft || props.initialDraftError)) return;
    const controller = new AbortController();
    const timer = setTimeout(() => {
      setError("下書きの読み込みに時間がかかっています。通信状況を確認して再試行してください。");
      controller.abort();
    }, 10000);
    fetch(`/api/activities/${props.activityId}/draft`, { cache: "no-store", signal: controller.signal }).then(async response => {
      const body = await response.json();
      if (!response.ok) throw new Error(body.message);
      setSnapshot(body); setError("");
    }).catch(cause => { if (!controller.signal.aborted) setError(cause instanceof Error ? cause.message : "下書きを読み込めませんでした。"); }).finally(() => clearTimeout(timer));
    return () => { clearTimeout(timer); controller.abort(); };
  }, [props.activityId, props.serverDraft, props.initialDraftError, retry]);
  if (!snapshot) return <div role="status" className="rounded-lg bg-slate-50 p-4 text-sm">{error || "下書きを確認しています…"}{error && <button type="button" onClick={() => { setError(""); setRetry(value => value + 1); }} className="ml-3 underline">再試行</button>}</div>;
  return <ActivityReportEditor {...props} initialDraft={snapshot}/>;
}

function ActivityReportEditor({ activityId, defaults, members, activityOwners, productOptions, previousVisit, initialDraft, initialValues = {} }: { initialDraft: DraftSnapshot; initialValues?: ReportValues; previousVisit?: { date: string; values: Record<string, string | string[]> }; productOptions: string[]; activityId: string; defaults: Defaults; members: Member[]; activityOwners: Member[] }) {
  const formId = useId();
  const [values, setValues] = useState<ReportValues>(() => ({ ...initialValues, ...initialDraft.draft?.values }));
  const set = (name: string, value: string) => setValues(current => ({ ...current, [name]: value }));
  const editedFields = useRef(new Set(editedReportFields(values, initialDraft.draft?.values)));
  const inheritedOnce = useRef(values.__inherited === "1");
  const inherited = values.__inherited === "1";
  const inheritedProduct = values.product ?? defaults.product;
  function handleChange(event: React.ChangeEvent<HTMLFormElement>) {
    const target = event.target;
    if (!(target instanceof HTMLInputElement || target instanceof HTMLSelectElement || target instanceof HTMLTextAreaElement)) return;
    editedFields.current.add(target.name);
    setValues(current => ({ ...current, __editedFields: JSON.stringify([...editedFields.current]) }));
    if (target.name !== "visitCount" || !["再訪問", "3回目", "4回目以降"].includes(target.value) || !previousVisit || inheritedOnce.current) return;
    inheritedOnce.current = true;
    setValues(current => {
      const next: ReportValues = { ...current, __inherited: "1" };
      for (const [name, value] of Object.entries(previousVisit.values)) {
        if (editedFields.current.has(name) || Array.isArray(value)) continue;
        next[name] = value;
        if (name === "product" && !editedFields.current.has("productSelection")) next.__productRows = JSON.stringify([{ id: 1, name: value, amount: "", quantity: "" }]);
      }
      return next;
    });
  }
  const [draftStopped, setDraftStopped] = useState(false);
  const autosave = useReportAutosave(activityId, initialDraft, values, draftStopped);
  const [state, action, pending] = useActionState(async (previous: DetailedReportState, form: FormData) => {
    setDraftStopped(true);
    let success = false;
    try {
      const draft = await autosave.prepareSubmission();
      if (!draft) return { message: "下書きの保存を確認できませんでした。入力内容は保持しています。下書きの状態を確認して再試行してください。" };
      form.set("draftBase", draft.base); form.set("draftRevision", String(draft.revision));
      const result = await saveDetailedActivityReport(previous, form);
      success = Boolean(result.success);
      return result;
    }
    catch { return { message: "保存に失敗しました。入力内容は保持しています。もう一度登録してください。" }; }
    finally { setDraftStopped(success); }
  }, {} as DetailedReportState);
  const salesType = values.salesType ?? (salesProcesses[defaults.salesType] ? defaults.salesType : "IT営業活動");
  const setSalesType = (value: string) => setValues(current => ({ ...current, salesType: value, salesProcess: salesProcesses[value].includes(current.salesProcess) ? current.salesProcess : salesProcesses[value][0] }));
  const status = values.activityStatus ?? (statuses.includes(defaults.activityStatus) ? defaults.activityStatus : "提案中");
  const setStatus = (value: string) => set("activityStatus", value);
  const registrationType = values.registrationType === "planned" ? "planned" : "actual";
  const setRegistrationType = (value: string) => set("registrationType", value);
  const processOptions = salesProcesses[salesType];
  const isItSales = salesType === "IT営業活動";

  const [validationError, setValidationError] = useState("");
  return <ReportFormContext.Provider value={{ values, set }}><form action={action} onChange={handleChange} onSubmit={event => {
    const form = event.currentTarget;
    const missing = missingReportFields(new FormData(form), salesType, status, registrationType === "actual");
    if (missing.length) { event.preventDefault(); setValidationError("活動詳細の表示項目をすべて入力してください。該当しない項目は「該当なし」を選択・入力してください。"); const target = form.elements.namedItem(missing[0]); if (target instanceof HTMLElement) target.focus(); }
    else setValidationError("");
  }} className="activity-report-form space-y-5"><input type="hidden" name="id" value={activityId}/><div role="status" className={`rounded-lg p-3 text-sm ${autosave.error ? "bg-red-50 text-red-700" : "bg-slate-50 text-slate-600"}`}>{state.success ? "登録が完了しました。" : autosave.message}{autosave.error && !autosave.conflict && <button type="button" onClick={() => void autosave.flush()} className="ml-3 underline">再試行</button>}</div>
    {previousVisit && <p role="status" className="rounded-lg bg-amber-50 p-3 text-sm text-amber-900">{inherited ? `${previousVisit.date} の訪問内容を引き継ぎました。変更がある項目を修正してください。` : `訪問回数で「再訪問」「3回目」「4回目以降」を選ぶと、${previousVisit.date} の訪問内容を引き継ぎます。入力済みの項目は保持します。`}</p>}
    <nav aria-label="活動登録の入力項目" className="sticky top-16 z-20 flex flex-wrap gap-2 rounded-xl border border-slate-200 bg-white/95 p-3 shadow-sm">{[["common", "共通活動"], ["individual", "個別情報"], ["analysis", "AI商談分析"]].map(([section, label]) => <a key={section} href={`#${formId}-${section}`} className="rounded-lg bg-slate-100 px-4 py-2 text-sm font-bold text-slate-700 hover:bg-amber-100">{label}</a>)}</nav>
    <Section title="登録内容の選択"><div className="flex flex-col items-start gap-5"><label className="inline-flex items-center gap-2 text-sm"><input type="radio" name="registrationType" value="actual" checked={registrationType === "actual"} onChange={() => setRegistrationType("actual")} className="size-4 accent-amber-500"/>活動実績を登録する（共通活動／個別活動）</label><label className="inline-flex items-center gap-2 text-sm"><input type="radio" name="registrationType" value="planned" checked={registrationType === "planned"} onChange={() => setRegistrationType("planned")} className="size-4 accent-amber-500"/>活動予定を登録する（活動予定のみ）</label></div></Section>
    <Section id={`${formId}-common`} title={registrationType === "actual" ? "共通活動" : "活動予定"} description="営業タイプとステータスに応じて、必要な項目が切り替わります。"><Grid>
      <Select name="salesType" label="営業タイプ" options={Object.keys(salesProcesses)} defaultValue={salesType} required onChange={setSalesType}/>
      <Select key={salesType} name="salesProcess" label="営業プロセス" options={processOptions} defaultValue={processOptions.includes(defaults.salesProcess) ? defaults.salesProcess : processOptions[0]} required/>
      <Select name="activityStatus" label="ステータス" options={statuses} defaultValue={status} required onChange={setStatus}/>
      <Field name="activityDate" label="活動日" value={defaults.date} type="date" required/>
      {salesType === "IT同行活動" && <Select name="activityLocation" label="活動拠点" options={["本社"]} defaultValue="本社" required/>}
      <div className="min-w-0"><ProductEditor productOptions={productOptions} initialProduct={inheritedProduct} status={status} showQuantity={isItSales || salesType === "IT同行活動"}/></div>
      {salesType === "IT同行活動" && <Select name="priority" label="優先順位" options={["Ａ 緊急", "Ｂ 高", "Ｃ 普通", "Ｄ 低"]} defaultValue="Ｃ 普通" required/>}
      <Select name="confidence" label="確度" options={["Ａ：高い", "Ｂ：普通", "Ｃ：低い"]} defaultValue="Ｂ：普通" required/>
      {isItSales && status === "提案中" && <Field name="nextVisitDate" label="次回訪問予定日" value={defaults.nextVisitDate} type="date" required/>}
      {status === "失注" && salesType === "IT同行活動" && <Select name="lossReason" label="失注理由" options={["時期", "競合", "機能", "価格", "その他"]} required/>}
      {salesType === "IT同行活動" && <div className="min-w-0"><Area name="commonNotes" label="備考" rows={4}/></div>}
    </Grid>
      {isItSales && <Rows><Choice label="コラボ提案" name="collaborationProposal" options={["提案あり", "提案なし"]} required/><Choice label="商談変化" name="dealChange" options={["○", "△", "×", "△→○", "△→×"]} defaultValue="△" required/>{status === "提案中" && <><Area name="nextActionDetails" label="次回アクション内容" rows={4} value={defaults.nextActionDetails} required/><label className="flex items-center gap-2 py-3 text-sm font-semibold"><input type="checkbox" name="showNextActionOnCalendar" value="1" checked={(values.showNextActionOnCalendar ?? (defaults.showNextActionOnCalendar ? "1" : "")) === "1"} onChange={event => set("showNextActionOnCalendar", event.target.checked ? "1" : "")} className="size-4 accent-amber-500"/>次回アクションをスケジュールに表示する（時間未定）</label></>}</Rows>}
      {["IT営業活動", "CS営業活動", "CS営業外活動", "アルファサポート"].includes(salesType) && <Choice label="顧客属性" name="customerAttribute" options={["ユーザーAXCELなし", "新規", "ユーザーAXCELあり", "ユーザー（AXCEL解約履歴あり）"]} required/>}
      {isItSales && status === "受注" && <><Select name="oaOrderReason" label="OA受注理由" options={["経費削減", "新設・移設・増設などのタイミング", "保守一元化", "商品機能メリット", "信用獲得", "業務効率改善", "バンドル受注"]} required/></>}
      {isItSales && status === "失注" && <><Select name="oaLossDetail" label="OA失注内容" options={["料金アウト", "再リースアウト", "販売店アウト", "局アウト", "延長アウト", "ファッションアウト", "まだあるアウト", "時期NG"]} required/></>}
      {["IT営業活動", "IT同行活動"].includes(salesType) && <Grid>{status === "受注" && <Select name="axcelOrderReason" label="AXCEL受注理由" options={[...axcelOrderReasons]} required={false}/>} {status === "失注" && <Select name="axcelLossDetail" label="AXCEL失注内容" options={[...axcelLossDetails]} required={false}/>}</Grid>}
    </Section>
    <Section id={`${formId}-individual`} title={registrationType === "actual" ? "個別情報" : "活動予定の詳細"} description="活動担当者は社員マスタから選択します。ログインアカウントの有無とは別管理です。"><Grid>
      <MemberSelect name="activityOwnerId" label="活動担当者" members={activityOwners} defaultValue={defaults.ownerId} required/><TimeRange start={defaults.startTime} end={defaults.endTime} interval={registrationType === "actual" ? 15 : 30}/>{registrationType === "actual" && <div className="min-w-0"><AiDetailsArea initialDetails={defaults.details} aiSummary={defaults.aiSummary}/></div>}
      {isItSales && <><Choice label="訪問回数" name="visitCount" options={["初回訪問", "再訪問", "3回目", "4回目以降"]} required/><MemberSelect name="appointmentOwnerId" label="アポ担当" members={members} extraOptions={staffExtras}/><MemberSelect name="fieldOwnerId" label="現場担当" members={members} extraOptions={staffExtras}/><MemberSelect name="companionOwnerId" label="同行担当" members={members} extraOptions={staffExtras}/><Select name="appointmentType" label="アポ内容" options={["新規アポ", "GUP", "他商材", "増設", "コラボ", "直訪", "その他"]}/><Field name="negotiator" label="商談担当者"/><Field name="negotiatorTitle" label="商談担当者役職"/><Choice label="商談ステージ" name="dealStage" options={["アプローチ", "現状確認", "提案", "クロージング"]}/><Field name="vendor" label="販社"/><Field name="model" label="機種"/><Field name="proposedModel" label="提案機種"/><Field name="currentLeaseCompany" label="現在リース会社"/><Field name="leaseCompany" label="リース会社"/><Field name="currentLeaseFee" label="現在リース料金" type="number"/><Field name="proposedLeaseFee" label="提案リース料金" type="number"/><Field name="remainingLeasePayments" label="リース残回数" type="number"/><Select name="pricingSetting" label="料金設定" options={["料金UP", "料金DOWN", "等価"]}/></>}
      {salesType === "CS営業活動" && <><Select name="csCustomerRank" label="CS顧客ランク" options={ranks}/><Select name="itCustomerRank" label="IT顧客ランク" options={ranks}/><Field name="stayMinutes" label="滞在時間（分）" type="number" required/><Field name="returnTime" label="帰社時刻" type="time"/><Field name="respondent" label="応対者様"/><Select name="vehicle" label="車種" options={vehicles}/><Select name="csActivityContent" label="活動内容" options={["清掃活動", "PR活動", "チラシお渡し"]}/><div className="min-w-0"><Area name="episode" label="エピソード" rows={4}/></div></>}
      {salesType === "CS営業外活動" && <><Select name="csNonSalesActivity" label="CS営業外活動" options={["処理", "物品納入", "設定関係"]}/><Field name="stayMinutes" label="滞在時間（分）" type="number" required/></>}
      {salesType === "アルファサポート" && <><Field name="plannedStayMinutes" label="滞在予定時間（分）" type="number"/><Field name="stayMinutes" label="滞在時間（分）" type="number"/><Field name="returnTime" label="帰社時刻" type="time"/><Select name="vehicle" label="車種" options={vehicles}/><Select name="constructionContent" label="工事内容" options={["機器工事", "回線工事", "下見", "打合せ", "障害（代替え有り）", "障害（代替え無し）", "先行配線", "移転", "設定"]}/><Select name="constructionProgress" label="工事進捗" options={["完了", "残工事", "次回工事", "延期", "キャンセル"]}/></>}
      {["IT営業外活動", "IT同行活動"].includes(salesType) && <Field name="stayMinutes" label="滞在時間（分）" type="number" required/>}
    </Grid></Section>
    <Section id={`${formId}-analysis`} title="AI商談分析" description="文字起こし済みの商談テキストを貼り付けると、活動登録後に話者分離と詳細分析を行います。"><input type="hidden" name="audioPath" value=""/><input type="hidden" name="audioContentType" value=""/><TranscriptInput/><div className="flex items-start gap-3 rounded-xl border border-dashed border-slate-300 bg-slate-50 px-4 py-4 text-slate-500"><FileAudio size={20} className="mt-0.5 shrink-0"/><div><p className="text-sm font-bold text-slate-700">音声アップロードは準備中です</p><p className="mt-1 text-xs leading-6">現在は文字起こし済みテキストをご利用ください。</p></div></div></Section>
    {validationError && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{validationError}</p>}
    {state.message && !state.success && <p className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{state.message}</p>}{state.success && <p className="flex items-center gap-2 rounded-lg bg-emerald-50 p-3 text-sm font-semibold text-emerald-700"><CheckCircle2 size={18}/>{state.message}</p>}
    <div className="flex justify-end border-t border-slate-200 pt-5"><button disabled={pending || state.success || autosave.conflict} className="flex min-w-40 items-center justify-center gap-2 rounded-xl bg-[#f2c94c] px-5 py-3 text-sm font-bold text-slate-900 disabled:opacity-50">{pending && <LoaderCircle size={18} className="animate-spin"/>}{pending ? "保存中" : "活動を登録する"}</button></div>
  </form></ReportFormContext.Provider>;
}

const vehicles = ["カムリ", "IQ", "アクアみ532", "アクアに532", "アクアな532", "プリウスせ334", "プリウスに333", "スイフト", "プリウスら333", "プリウスも333", "イグニスな533", "イグニスと533", "ミライース", "フィットろ532", "イグニスぬ533", "モコ", "プリウスα", "代車"];
const staffExtras = [{ id: "none", name: "該当なし" }, { id: "external", name: "外部" }, { id: "ntt", name: "NTT" }, { id: "manufacturer", name: "メーカー" }];
const input = "mt-1.5 h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm font-normal outline-none focus:border-amber-500";
function Required() { return <span className="ml-1 text-red-500">★</span>; }
function Section({ id, title, description, children }: { id?: string; title: string; description?: string; children: React.ReactNode }) { return <section id={id} className="min-w-0 scroll-mt-36 overflow-hidden rounded-xl border border-slate-200"><div className="border-b border-slate-200 bg-slate-50 px-4 py-3"><h2 className="text-sm font-bold">{title}</h2>{description && <p className="mt-1 text-xs text-slate-400">{description}</p>}</div><div className="space-y-5 p-4 md:p-5">{children}</div></section>; }
function Grid({ children }: { children: React.ReactNode }) { return <div className="grid grid-cols-1 gap-4">{children}</div>; } function Rows({ children }: { children: React.ReactNode }) { return <div className="divide-y divide-slate-100">{children}</div>; }
function Field({ name, label, value, type = "text", placeholder, required = true }: { name: string; label: string; value?: string; type?: string; placeholder?: string; required?: boolean }) { const [current, change] = useReportField(name, value); return <label className="text-xs font-bold text-slate-500">{label}{required && <Required/>}<input name={name} type={type === "number" && optionalNumberFields.some(field => field === name) ? "text" : type} inputMode={type === "number" ? "numeric" : undefined} pattern={type === "number" && optionalNumberFields.some(field => field === name) ? optionalNumberPattern : undefined} min={type === "number" ? 0 : undefined} value={current} onChange={event => change(event.target.value)} placeholder={placeholder ?? (type === "number" && optionalNumberFields.some(field => field === name) ? "該当なしは -" : undefined)} required={required} className={input}/></label>; }
function Area({ name, label, rows, value, required = true }: { name: string; label: string; rows: number; value?: string; required?: boolean }) { const [current, change] = useReportField(name, value); return <label className="block text-xs font-bold text-slate-500">{label}{required && <Required/>}<textarea name={name} rows={rows} value={current} onChange={event => change(event.target.value)} required={required} className="mt-1.5 w-full rounded-xl border border-slate-200 p-3 text-sm font-normal outline-none focus:border-amber-500"/></label>; }
function Select({ name, label, options, defaultValue, required = true, onChange }: { name: string; label: string; options: string[]; defaultValue?: string; required?: boolean; onChange?: (value: string) => void }) { const [current, change] = useReportField(name, defaultValue); return <label className="text-xs font-bold text-slate-500">{label}{required && <Required/>}<select name={name} value={current} required={required} onChange={event => { change(event.target.value); onChange?.(event.target.value); }} className={input}><option value="">選択してください</option>{options.map((item) => <option key={item} value={item}>{name === "activityStatus" ? ({ 提案中: "△ 提案", 受注: "〇 受注", 失注: "✕ 失注" } as Record<string, string>)[item] ?? item : item}</option>)}</select></label>; }
function Choice({ label, name, options, defaultValue, required = true }: { label: string; name: string; options: string[]; defaultValue?: string; required?: boolean; allowEmpty?: boolean }) { return <div className="grid grid-cols-1 gap-2 py-3"><span className="text-xs font-bold text-slate-500">{label}{required && <Required/>}</span><div className="flex flex-col items-start gap-3">{options.map((item, index) => <Radio key={item} name={name} value={item} label={item} checked={defaultValue ? item === defaultValue : index === 0}/>)}</div></div>; }
function Radio({ name, value, label, checked }: { name: string; value: string; label: string; checked?: boolean }) { const [current, change] = useReportField(name, checked ? value : ""); return <label className="inline-flex items-center gap-2 text-sm"><input type="radio" name={name} value={value} checked={current === value} onChange={() => change(value)} className="size-4 accent-amber-500"/>{label}</label>; }
function MemberSelect({ name, label, members, defaultValue, required = true, extraOptions = [] }: { name: string; label: string; members: Member[]; defaultValue?: string; required?: boolean; extraOptions?: Member[] }) { const [current, change] = useReportField(name, defaultValue); return <label className="text-xs font-bold text-slate-500">{label}{required && <Required/>}<select name={name} value={current} onChange={event => change(event.target.value)} required={required} className={input}><option value="">選択してください</option>{members.map((member) => <option key={member.id} value={member.id}>{member.name}</option>)}{extraOptions.map((item) => <option key={item.id} value={`special:${item.id}`}>{item.name}</option>)}</select></label>; }
function TimeRange({ start, end, interval }: { start: string; end: string; interval: 15 | 30 }) { const [startValue, setStart] = useReportField("startTime", start); const [endValue, setEnd] = useReportField("endTime", end); return <div className="grid grid-cols-1 gap-4"><label className="text-xs font-bold text-slate-500">開始時刻<Required/><TimeSelect name="startTime" interval={interval} value={startValue} onChange={event => setStart(event.target.value)} required className={input}/></label><label className="text-xs font-bold text-slate-500">終了時刻<Required/><TimeSelect name="endTime" interval={interval} value={endValue} onChange={event => setEnd(event.target.value)} required className={input}/></label></div>; }

type ProductRow = { id: number; name: string; amount: string; quantity: string };
function ProductEditor({ initialProduct, status, showQuantity, productOptions }: { productOptions: string[]; initialProduct: string; status: string; showQuantity: boolean }) {
  const [rawRows, changeRows] = useReportField("__productRows", JSON.stringify([{ id: 1, name: initialProduct || "", amount: "", quantity: "" }]));
  const rows: ProductRow[] = JSON.parse(rawRows);
  const setRows = (update: (rows: ProductRow[]) => ProductRow[]) => changeRows(JSON.stringify(update(rows)));
  const availableProducts = [...new Set([initialProduct, ...productOptions].filter(Boolean))];
  const [rawMainId, changeMainId] = useReportField("__mainId", "1");
  const mainId = Number(rawMainId);
  const setMainId = (id: number) => changeMainId(String(id));
  const [rawPerProduct, changePerProduct] = useReportField("__perProduct", "");
  const perProduct = rawPerProduct === "1";
  const setPerProduct = (value: boolean) => changePerProduct(value ? "1" : "");
  const update = (id: number, values: Partial<ProductRow>) => setRows((current) => current.map((row) => row.id === id ? { ...row, ...values } : row));
  const mainProduct = rows.find((row) => row.id === mainId)?.name ?? rows[0]?.name ?? "";
  const totalAmount = perProduct ? rows.reduce((sum, row) => sum + Number(row.amount || 0), 0) : 0;
  const totalQuantity = perProduct ? rows.reduce((sum, row) => sum + Number(row.quantity || 0), 0) : 0;
  return <div className="rounded-xl border border-slate-200 p-3"><input type="hidden" name="product" value={mainProduct}/><input type="hidden" name="productsJson" value={JSON.stringify(rows.map(({ id, name, amount, quantity }) => ({ name, amount, quantity, main: id === mainId })))}/><p className="text-xs font-bold text-slate-500">商材<Required/></p><div className="mt-2 space-y-2">{rows.map((row, index) => <div key={row.id} className="grid grid-cols-1 gap-2"><label className="flex items-center gap-1 text-xs"><input type="radio" name="mainProductId" checked={mainId === row.id} onChange={() => setMainId(row.id)} className="accent-amber-500"/>{index === 0 ? "メイン" : "選択"}</label><select name="productSelection" value={row.name} onChange={(event) => update(row.id, { name: event.target.value })} className={input.replace("mt-1.5 ", "")} aria-label="商材を選択" required><option value="">選択してください</option>{availableProducts.map((item) => <option key={item} value={item}>{item}</option>)}</select><button type="button" disabled={rows.length === 1} onClick={() => { setRows((current) => current.filter((item) => item.id !== row.id)); if (mainId === row.id) setMainId(rows.find((item) => item.id !== row.id)?.id ?? 1); }} className="rounded-lg border px-3 text-sm disabled:opacity-30">－</button>{status === "受注" && perProduct && <div className="grid grid-cols-1 gap-2"><input aria-label={`${row.name}の受注額`} type="number" min={0} value={row.amount} onChange={(event) => update(row.id, { amount: event.target.value })} placeholder="受注額" required className={input.replace("mt-1.5 ", "")}/>{showQuantity && <input aria-label={`${row.name}の受注数量`} type="number" min={0} value={row.quantity} onChange={(event) => update(row.id, { quantity: event.target.value })} placeholder="数量" required className={input.replace("mt-1.5 ", "")}/>}</div>}</div>)}</div><button type="button" onClick={() => setRows((current) => [...current, { id: Math.max(...current.map((row) => row.id)) + 1, name: "", amount: "", quantity: "" }])} className="mt-2 rounded-lg border border-amber-300 px-3 py-2 text-xs font-bold text-amber-900">＋ 商材を追加</button>{status === "受注" && <div className="mt-4 border-t pt-3"><label className="inline-flex items-center gap-2 text-sm font-semibold"><input type="checkbox" checked={perProduct} onChange={(event) => setPerProduct(event.target.checked)} className="accent-amber-500"/>商材毎に入力する</label>{perProduct && <><input type="hidden" name="orderAmount" value={totalAmount}/><input type="hidden" name="orderQuantity" value={totalQuantity}/></>}{!perProduct && <div className="mt-3 grid grid-cols-1 gap-3"><Field name="orderAmount" label="受注額（円）" type="number" required/>{showQuantity && <Field name="orderQuantity" label="受注数量" type="number" required/>}</div>}<div className="mt-3"><Field name="orderDate" label="受注日" type="date" required/></div>{perProduct && <p className="mt-2 text-xs font-bold text-slate-600">合計：{totalAmount.toLocaleString("ja-JP")}円{showQuantity ? `／${totalQuantity}個` : ""}</p>}</div>}</div>;
}

function AiDetailsArea({ initialDetails, aiSummary }: { initialDetails: string; aiSummary: string }) { const [details, setDetails] = useReportField("details", initialDetails); return <div><div className="flex items-center justify-between gap-3"><span className="text-xs font-bold text-slate-500">活動詳細<Required/></span>{aiSummary && <button type="button" onClick={() => setDetails(details ? `${details}\n\n${aiSummary}` : aiSummary)} className="rounded-lg border border-amber-300 bg-amber-50 px-3 py-1.5 text-xs font-bold text-amber-900">AI要約を反映</button>}</div>{aiSummary && <p className="mt-2 rounded-lg bg-amber-50 p-3 text-xs leading-6 text-slate-600">AI要約：{aiSummary}</p>}<textarea name="details" required rows={6} value={details} onChange={(event) => setDetails(event.target.value)} className="mt-1.5 w-full rounded-xl border border-slate-200 p-3 text-sm font-normal outline-none focus:border-amber-500"/></div>; }
