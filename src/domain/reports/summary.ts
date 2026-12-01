import { toTokyoDateKey } from "../calendar/month-grid.ts";
import { closingPeriod, defaultClosingMonth } from '../analytics/metrics.ts';

export type ReportQuery = { mode?: string; year?: string; month?: string };
export type ReportActivity = { id: string; employee_id: string; starts_at: string; activity_type: string; status: string; common_report: Record<string, unknown> | null; schedule_details: Record<string, unknown> | null; employees: { name: string } | { name: string }[] | null };
export type Counts = { visits: number; online: number; won: number; lost: number; open: number };
const empty = (): Counts => ({ visits: 0, online: 0, won: 0, lost: 0, open: 0 });
const shift = (month: string, offset: number) => { const [year, m] = month.split('-').map(Number); return new Date(Date.UTC(year, m - 1 + offset, 1)).toISOString().slice(0, 7); };
export function reportPeriod(query: ReportQuery, today: string) {
  const current = defaultClosingMonth(today);
  const year = /^20\d{2}$/.test(query.year ?? '') && Number(query.year) >= 2001 ? query.year! : current.slice(0, 4);
  const month = /^(0[1-9]|1[0-2])$/.test(query.month ?? '') ? query.month! : current.slice(5);
  const mode = query.mode === 'year' ? 'year' : 'month';
  const endMonth = mode === 'year' ? `${year}-12` : `${year}-${month}`;
  const months = Array.from({ length: mode === 'year' ? 12 : 13 }, (_, index) => shift(endMonth, index - (mode === 'year' ? 11 : 12)));
  const start = closingPeriod(mode === 'year' ? `${year}-01` : endMonth).start;
  const last = closingPeriod(endMonth);
  return { mode, year, month, months, start, end: last.end, endExclusive: last.endExclusive, trendStart: closingPeriod(months[0]).start, label: mode === 'year' ? `${year}年 年間レポート` : `${year}年${Number(month)}月 月間レポート` };
}
function day(activity: ReportActivity) { return toTokyoDateKey(activity.starts_at); }
function add(counts: Counts, activity: ReportActivity) {
  if (activity.activity_type === 'visit') counts.visits++; else counts.online++;
  const status = activity.common_report?.activityStatus;
  if (status === '受注') counts.won++;
  else if (status === '失注') counts.lost++;
  else if (status === '提案中' || status === '提案') counts.open++;
}
export function summarizeReport(activities: ReportActivity[], period: ReturnType<typeof reportPeriod>) {
  const actual = activities.filter(activity => activity.status === 'completed' && ['visit', 'online'].includes(activity.activity_type) && activity.common_report?.registrationType !== 'planned');
  const dates = new Map(actual.map(activity => [activity.id, day(activity)]));
  const date = (activity: ReportActivity) => dates.get(activity.id)!;
  const selected = actual.filter(activity => date(activity) >= period.start && date(activity) <= period.end);
  const total = empty();
  const members = new Map<string, Counts & { id: string; name: string }>();
  const attributes = new Map<string, Counts>();
  const orderReasons = new Map<string, number>(), lossReasons = new Map<string, number>();
  for (const activity of selected) {
    add(total, activity);
    const relation = Array.isArray(activity.employees) ? activity.employees[0] : activity.employees;
    const member = members.get(activity.employee_id) ?? { ...empty(), id: activity.employee_id, name: relation?.name ?? '担当者未設定' };
    add(member, activity); members.set(activity.employee_id, member);
    const attribute = String(activity.common_report?.customerAttribute || '未分類');
    const bucket = attributes.get(attribute) ?? empty(); add(bucket, activity); attributes.set(attribute, bucket);
    const orderReason = activity.common_report?.axcelOrderReason;
    const lossReason = activity.common_report?.axcelLossDetail;
    if (typeof orderReason === 'string' && orderReason && activity.common_report?.activityStatus === '受注') orderReasons.set(orderReason, (orderReasons.get(orderReason) ?? 0) + 1);
    if (typeof lossReason === 'string' && lossReason && activity.common_report?.activityStatus === '失注') lossReasons.set(lossReason, (lossReasons.get(lossReason) ?? 0) + 1);
  }
  const trend = period.months.map(month => {
    const range = closingPeriod(month), counts = empty();
    for (const activity of actual) if (date(activity) >= range.start && date(activity) <= range.end) add(counts, activity);
    return { month, ...counts };
  });
  return { total, trend, members: [...members.values()].sort((a, b) => (b.visits + b.online) - (a.visits + a.online) || a.name.localeCompare(b.name, 'ja')), attributes: [...attributes].map(([name, counts]) => ({ name, ...counts })), orderReasons: [...orderReasons].sort((a, b) => b[1] - a[1]), lossReasons: [...lossReasons].sort((a, b) => b[1] - a[1]), points: null };
}
