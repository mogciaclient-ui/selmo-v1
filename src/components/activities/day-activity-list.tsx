"use client";

import { useId, useRef, useState } from "react";
import { NavigationLink as Link } from "@/components/layout/navigation-link";
import { X } from "lucide-react";
import { calendarActivityDetailHref } from "@/domain/calendar/activity-detail-link";
import type { DashboardActivity } from "@/domain/dashboard/types";

export function DayActivityList({ date, activities, buttonLabel, buttonClassName, compact = false, viewerEmployeeId }: { viewerEmployeeId: string; date: string; activities: DashboardActivity[]; buttonLabel?: string; buttonClassName?: string; compact?: boolean }) {
  const [opened, setOpened] = useState(false);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const headingId = useId();
  if (!activities.length) return null;

  return <>
    <button type="button" onClick={() => { setOpened(true); dialogRef.current?.showModal(); }} className={buttonClassName ?? (compact ? "whitespace-nowrap rounded-md border border-yellow-400 bg-yellow-300 px-2 py-1 text-[10px] font-bold text-black hover:bg-yellow-400" : "rounded-md border border-yellow-400 bg-yellow-300 px-1.5 py-1 text-[10px] font-bold text-black hover:bg-yellow-400")} aria-label={`${date}の予定一覧を開く`}>{compact ? `予定 ${activities.length}件` : buttonLabel ?? `予定一覧 ${activities.length}`}</button>
    <dialog ref={dialogRef} onClick={(event) => { if (event.target === dialogRef.current) dialogRef.current.close(); }} aria-labelledby={headingId} className="m-auto w-[min(720px,calc(100%-2rem))] max-h-[85vh] rounded-2xl border border-slate-200 bg-white p-0 shadow-2xl backdrop:bg-slate-950/40">
      {opened && <>
      <div className="sticky top-0 flex items-center justify-between border-b border-slate-200 bg-white px-5 py-4"><h2 id={headingId} className="text-lg font-bold">{date} の予定一覧 <span className="text-sm font-medium text-slate-500">{activities.length}件</span></h2><button type="button" onClick={() => dialogRef.current?.close()} aria-label="閉じる" className="rounded-lg p-2 text-slate-500 hover:bg-slate-100"><X size={18}/></button></div>
      <div className="max-h-[calc(85vh-72px)] overflow-y-auto p-4">
        {activities.map((activity) => { const detailHref = calendarActivityDetailHref(activity, activity.employeeId === viewerEmployeeId); return <div key={activity.id} className="mb-2 rounded-xl border border-slate-200 p-4 last:mb-0">
          <div className="flex flex-wrap items-start justify-between gap-3"><div><p className="text-xs font-bold text-amber-800">{activity.scheduleDetails?.timeUndecided === true ? "-:--" : (activity.scheduleDetails?.endTimeUndecided && !activity.commonReport?.endTime) ? time(activity.startsAt) : `${time(activity.startsAt)}〜${time(activity.endsAt)}`}</p><p className="mt-1 font-bold text-slate-900">{activity.customerName ?? activity.title}</p>{activity.customerName && <p className="text-sm text-slate-600">{activity.title}</p>}</div>{detailHref && <Link href={detailHref} className="rounded-lg border border-amber-300 px-3 py-2 text-xs font-bold text-amber-900 hover:bg-amber-50">{activity.employeeId === viewerEmployeeId ? "詳細情報" : "顧客ページへ"}</Link>}</div>
          {(activity.commonReport?.product || activity.commonReport?.salesProcess || activity.commonReport?.activityStatus || activity.scheduleDetails?.opportunityName) && <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 border-t border-slate-100 pt-3 text-xs text-slate-600">{activity.scheduleDetails?.opportunityName && <span>案件：{activity.scheduleDetails.opportunityName}</span>}{activity.commonReport?.product && <span>商材：{activity.commonReport.product}</span>}{(activity.commonReport?.salesProcess ?? activity.scheduleDetails?.salesProcess) && <span>営業プロセス：{activity.commonReport?.salesProcess ?? activity.scheduleDetails?.salesProcess}</span>}{activity.commonReport?.activityStatus && <span>ステータス：{activity.commonReport.activityStatus}</span>}</div>}
        </div>; })}
      </div>
      </>}
    </dialog>
  </>;
}

const timeFormatter = new Intl.DateTimeFormat("ja-JP", { timeZone: "Asia/Tokyo", hour: "2-digit", minute: "2-digit", hour12: false });
function time(value: string) { return timeFormatter.format(new Date(value)); }
