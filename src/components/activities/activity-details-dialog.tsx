"use client";

import { ScheduleAssignmentFields, scheduleAssignmentFields } from "./schedule-assignment-fields";
import { TimeSelect } from "./time-select";

import { useActionState, useEffect, useId, useRef, useState } from "react";
import { TriangleAlert, BriefcaseBusiness, CalendarDays, Clock3, LoaderCircle, MapPin, Pencil, Trash2, X } from "lucide-react";
import { NavigationLink as Link } from "@/components/layout/navigation-link";
import { deleteActivity, type MutateActivityState, updateActivity } from "@/app/activities/actions";
import type { DashboardActivity } from "@/domain/dashboard/types";
import { calendarActivityDetailHref } from "@/domain/calendar/activity-detail-link";
import { activityTypeLabel } from "@/domain/activities/labels";
import { scheduleCategories, visitTypes, scheduleInputCategory, isMissingResult, type ScheduleInputCategory } from "@/domain/schedules/rules";

const timeFormatter = new Intl.DateTimeFormat("ja-JP", { timeZone: "Asia/Tokyo", hour: "2-digit", minute: "2-digit", hour12: false });
const dateFormatter = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Tokyo", year: "numeric", month: "2-digit", day: "2-digit" });
const longDateFormatter = new Intl.DateTimeFormat("ja-JP", { timeZone: "Asia/Tokyo", year: "numeric", month: "long", day: "numeric", weekday: "short" });

const initialState: MutateActivityState = {};

export function ActivityDetailsDialog({ activity, variant = "calendar", canManage = false }: { activity: DashboardActivity; variant?: "calendar" | "list" | "button"; calendarView?: "month" | "week"; canManage?: boolean }) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [editing, setEditing] = useState(false);
  const [opened, setOpened] = useState(false);
  const [updateState, updateAction, updatePending] = useActionState(updateActivity, initialState);
  const [deleteState, deleteAction, deletePending] = useActionState(deleteActivity, initialState);
  const headingId = useId();
  const [selectedCategory, setCategory] = useState<ScheduleInputCategory>(scheduleInputCategory(activity.scheduleDetails));
  const [selectedVisitType, setActivityType] = useState(String(activity.scheduleDetails?.visitType ?? "first"));
  const category: ScheduleInputCategory = selectedCategory in scheduleCategories ? selectedCategory : "new";
  const activityType = selectedVisitType in visitTypes ? selectedVisitType : "first";
  const [product, setProduct] = useState(String(activity.scheduleDetails?.product ?? ""));
  const [products, setProducts] = useState<string[]>([]);
  const [productError, setProductError] = useState("");
  useEffect(() => {
    if (!editing) return;
    const controller = new AbortController();
    fetch("/api/products/options", { signal: controller.signal }).then(async response => {
      if (!response.ok) throw new Error("商材マスタを取得できませんでした。");
      const body = await response.json(); setProducts(body.products);
    }).catch(error => { if (!controller.signal.aborted) setProductError(error.message); });
    return () => controller.abort();
  }, [editing]);
  const overdue = isMissingResult(activity);
  const stateLabel = activity.status === "completed" ? "完了" : ["cancelled", "canceled"].includes(activity.status) ? "中止" : "";
  const busy = updatePending || deletePending;

  useEffect(() => {
    if (updateState.success || deleteState.success) {
      dialogRef.current?.close();
    }
  }, [deleteState.success, updateState.success]);

  const timeUndecided = activity.scheduleDetails?.timeUndecided === true;
  const date = toTokyoDate(activity.startsAt);
  const startTime = toTokyoTime(activity.startsAt);
  const endTime = toTokyoTime(activity.endsAt);
  const cardDetails = [activity.scheduleDetails?.area || activity.scheduleDetails?.location, activity.scheduleDetails?.customerType]
    .map(value => String(value ?? "").trim()).filter(Boolean).join(" · ");
  const displayTime = timeUndecided ? "-:--" : (activity.scheduleDetails?.endTimeUndecided && !activity.commonReport?.endTime) ? startTime : `${startTime}〜${endTime}`;
  const opportunityHref = calendarActivityDetailHref(activity, canManage);
  function openDialog() {
    setOpened(true);
    setEditing(false);
    dialogRef.current?.showModal();
  }

  return (
    <>
      <button type="button" onClick={openDialog} aria-label={overdue ? `要入力：${activity.customerName ?? "顧客未設定"}の活動報告` : undefined} className={`block w-full rounded-none border px-2 py-1.5 text-left text-xs leading-4 transition ${overdue ? "calendar-warning-glow border-red-800 bg-red-700 text-white ring-1 ring-red-800 hover:bg-red-800" : "border-slate-200 bg-white text-slate-800 hover:bg-amber-50"} ${variant === "button" ? "w-auto" : ""}`}>
        <span className="flex flex-wrap items-center gap-x-2 gap-y-0.5 font-bold tabular-nums">{overdue && <span className="inline-flex items-center gap-1"><TriangleAlert size={12} aria-hidden="true"/>要入力</span>}<span>{displayTime}</span></span>
        <span className="mt-0.5 block truncate font-bold">{activity.customerName ?? "顧客未設定"}</span>
        {cardDetails && <span className="mt-0.5 block truncate">{cardDetails}</span>}
        {stateLabel && <span className="mt-1 block text-[10px] font-bold text-slate-500">{stateLabel}</span>}
      </button>

      <dialog ref={dialogRef} onClose={() => setEditing(false)} aria-labelledby={headingId} className="m-auto max-h-[85vh] w-[min(720px,calc(100%-2rem))] overflow-y-auto rounded-2xl border border-slate-200 bg-white p-0 text-[#18212f] shadow-2xl backdrop:bg-slate-950/40">
        {opened && <>
        <div className="border-b border-slate-100 px-6 py-5">
          <div className="flex items-start justify-between gap-4">
            <div><p className="text-xs font-semibold text-amber-800">予定の詳細</p><h2 id={headingId} className="mt-1 text-xl font-bold">{activity.title}</h2></div>
            <button type="button" onClick={() => dialogRef.current?.close()} aria-label="閉じる" className="rounded-lg p-2 text-slate-400 hover:bg-slate-100"><X size={20} /></button>
          </div>
        </div>

        {editing ? (
          <form action={updateAction} className="p-6">
            <input type="hidden" name="id" value={activity.id} />
            <div className="space-y-5">
              <label className="block text-sm font-bold">カテゴリー<select name="category" required value={category} onChange={event => { setCategory(event.target.value as ScheduleInputCategory); }} className="mt-2 h-11 w-full rounded-xl border px-3">{Object.entries(scheduleCategories).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
              <label className="block text-sm font-bold">活動種別<select name="activityType" required value={activityType} onChange={event => setActivityType(event.target.value)} className="mt-2 h-11 w-full rounded-xl border px-3"><option value="">選択してください</option>{Object.entries(visitTypes).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
              <Field label="客先担当" name="customerContact" defaultValue={String(activity.scheduleDetails?.customerContact ?? "")}/>

              <Field label="エリア" name="area" defaultValue={String(activity.scheduleDetails?.area ?? activity.scheduleDetails?.location ?? "")}/>
              <ScheduleAssignmentFields defaults={activity.scheduleDetails}/>
              <label className="block text-sm font-bold">商材<select name="product" value={product} onChange={event => setProduct(event.target.value)} className="mt-2 h-11 w-full rounded-xl border px-3"><option value="">選択してください</option>{[...new Set([product, ...products].filter(Boolean))].map(name => <option key={name}>{name}</option>)}</select></label>{productError && <p role="alert" className="text-sm text-red-600">{productError}</p>}

              <div className="grid gap-4 sm:grid-cols-3">
                <Field label="日付" name="date" type="date" defaultValue={date} required />
                <Field label="開始" name="startTime" type="time" defaultValue={timeUndecided ? "" : startTime} required />
                <input type="hidden" name="endTime" value={(activity.scheduleDetails?.endTimeUndecided && !activity.commonReport?.endTime) ? "" : endTime}/>
              </div>
              {updateState.message && <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{updateState.message}</p>}
            </div>
            <div className="mt-6 flex justify-end gap-3 border-t border-slate-100 pt-4">
              <button type="button" onClick={() => setEditing(false)} disabled={busy} className="rounded-xl border border-slate-200 px-5 py-2.5 text-sm font-semibold text-slate-600">キャンセル</button>
              <button type="submit" disabled={busy} className="flex min-w-28 items-center justify-center gap-2 rounded-xl bg-[#f2c94c] px-5 py-2.5 text-sm font-semibold text-slate-900 disabled:opacity-50">{updatePending && <LoaderCircle size={17} className="animate-spin" />}{updatePending ? "保存中" : "保存する"}</button>
            </div>
          </form>
        ) : (
          <div className="p-4 sm:p-5">
            <div className="grid grid-cols-2 gap-x-4 gap-y-3 sm:grid-cols-3">
              <Detail icon={MapPin} label="顧客" value={activity.customerName ?? "顧客未設定"} />
              <Detail icon={MapPin} label="客先担当" value={String(activity.scheduleDetails?.customerContact || "—")} />
              {scheduleAssignmentFields.map(([key, label]) => activity.scheduleDetails?.[key] ? <Detail key={key} icon={MapPin} label={label} value={String(activity.scheduleDetails[key])}/> : null)}
              <div className="col-span-2"><Detail icon={CalendarDays} label="日付" value={formatTokyoDate(activity.startsAt)} /></div>
              {stateLabel && <p className="rounded-lg bg-slate-50 p-3 text-sm font-bold">{stateLabel}</p>}
              <Detail icon={Clock3} label="時間" value={displayTime} />
              <div className="rounded-xl bg-slate-50 px-4 py-3"><p className="text-xs font-semibold text-slate-400">活動種別</p><p className="mt-1 text-sm font-semibold">{visitTypes[String(activity.scheduleDetails?.visitType) as keyof typeof visitTypes] ?? activityTypeLabel(activity.activityType)}</p></div>
              {(activity.scheduleDetails?.area || activity.scheduleDetails?.location) && <div className="rounded-xl bg-slate-50 px-4 py-3"><p className="text-xs font-semibold text-slate-400">エリア</p><p className="mt-1 text-sm font-semibold">{String(activity.scheduleDetails.area ?? activity.scheduleDetails.location)}</p></div>}
              {activity.scheduleDetails?.notes && <div className="col-span-2 rounded-lg bg-slate-50 px-3 py-2 sm:col-span-3"><p className="text-xs font-semibold text-slate-400">備考</p><p className="mt-1 whitespace-pre-wrap text-sm">{String(activity.scheduleDetails.notes)}</p></div>}
              {(activity.scheduleDetails?.product || activity.commonReport?.product) && <div className="rounded-xl bg-slate-50 px-4 py-3"><p className="text-xs font-semibold text-slate-400">商材</p><p className="mt-1 text-sm font-semibold">{activity.scheduleDetails?.product || activity.commonReport?.product}</p></div>}
              {activity.commonReport?.salesProcess && <div className="rounded-xl bg-slate-50 px-4 py-3"><p className="text-xs font-semibold text-slate-400">営業プロセス</p><p className="mt-1 text-sm font-semibold">{activity.commonReport.salesProcess}</p></div>}
              {(activity.commonReport?.progressStep ?? activity.scheduleDetails?.progressStep) && <div className="rounded-xl bg-slate-50 px-4 py-3"><p className="text-xs font-semibold text-slate-400">進行工程</p><p className="mt-1 text-sm font-semibold">{activity.commonReport?.progressStep ?? activity.scheduleDetails?.progressStep}</p></div>}
              {activity.commonReport?.activityStatus && <div className="rounded-xl bg-slate-50 px-4 py-3"><p className="text-xs font-semibold text-slate-400">活動ステータス</p><p className="mt-1 text-sm font-semibold">{activity.commonReport.activityStatus}</p></div>}
              {/* AI機能は一時停止中。
              {activity.aiAnalysisSummary && <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3"><p className="flex items-center gap-2 text-xs font-bold text-amber-800"><Bot size={15} />AI分析の要約</p><p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-slate-700">{activity.aiAnalysisSummary}</p></div>}
*/}
              {(updateState.message || deleteState.message) && <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{updateState.message ?? deleteState.message}</p>}
            </div>
            <div className={`mt-5 grid gap-2 ${opportunityHref && canManage ? "grid-cols-2" : "grid-cols-1"}`}>
              {opportunityHref && <Link href={opportunityHref} className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:border-amber-300 hover:bg-amber-50"><BriefcaseBusiness size={16} />{canManage ? "過去の活動内容" : "顧客ページへ"}</Link>}
              {canManage && <Link href={`/activities/${activity.id}/report`} className="flex items-center justify-center rounded-xl bg-amber-100 px-3 py-2.5 text-center text-sm font-bold text-amber-900">活動詳細・結果入力へ</Link>}
            </div>
            {canManage && <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
              <form action={deleteAction} onSubmit={(event) => { if (!window.confirm("この予定を削除しますか？この操作は取り消せません。")) event.preventDefault(); }}>
                <input type="hidden" name="id" value={activity.id} />
                <button type="submit" disabled={busy} className="flex items-center gap-2 rounded-xl px-3 py-2.5 text-sm font-semibold text-red-600 hover:bg-red-50 disabled:opacity-50">{deletePending ? <LoaderCircle size={17} className="animate-spin" /> : <Trash2 size={17} />}削除</button>
              </form>
              <button type="button" onClick={() => setEditing(true)} disabled={busy} className="flex items-center gap-2 rounded-xl bg-[#f2c94c] px-5 py-2.5 text-sm font-semibold text-slate-900 disabled:opacity-50"><Pencil size={16} />編集する</button>
            </div>}
          </div>
        )}
        </>}
      </dialog>
    </>
  );
}

function Detail({ icon: Icon, label, value }: { icon: typeof CalendarDays; label: string; value: string }) {
  return <div className="flex min-w-0 items-start gap-2"><div className="grid size-7 shrink-0 place-items-center rounded-lg bg-amber-50 text-amber-800"><Icon size={14} /></div><div className="min-w-0"><p className="text-xs font-semibold text-slate-400">{label}</p><p className="mt-0.5 break-words text-sm font-semibold">{value}</p></div></div>;
}

function Field({ label, name, type = "text", defaultValue, required }: { label: string; name: string; type?: string; defaultValue: string; required?: boolean }) {
  const id = useId();
  return <div><label htmlFor={id} className="mb-2 block text-sm font-semibold">{label}</label>{type === "time" ? <TimeSelect id={id} name={name} interval={30} defaultValue={defaultValue} required={required} className="h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm outline-none focus:border-amber-500"/> : <input id={id} name={name} type={type} defaultValue={defaultValue} required={required} className="h-11 w-full rounded-xl border border-slate-200 px-3 text-sm outline-none focus:border-amber-500" />}</div>;
}

function toTokyoDate(value: string) {
  return dateFormatter.format(new Date(value));
}

function toTokyoTime(value: string) {
  return timeFormatter.format(new Date(value));
}

function formatTokyoDate(value: string) {
  return longDateFormatter.format(new Date(value));
}
