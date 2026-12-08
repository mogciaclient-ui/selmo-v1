import { toTokyoDateKey } from "../calendar/month-grid.ts";
export const categoryOptions = {
  sales: { label: "営業活動", types: ["visit", "online"] },
  non_sales: { label: "営業外活動", types: ["documents", "construction", "survey", "follow_up"] },
  accompaniment: { label: "同行活動", types: ["visit", "online"] },
} as const;
export type ScheduleCategory = keyof typeof categoryOptions;
export const scheduleTypeLabels: Record<string, string> = {
  visit: "訪問", online: "オンライン", documents: "書類不備", construction: "工事立ち会い", survey: "下見", follow_up: "フォロー",
};
export const customerTypes = ["新規", "GUP", "他商材"] as const;
export function validScheduleType(category: string, type: string) {
  return category in categoryOptions && (categoryOptions[category as ScheduleCategory].types as readonly string[]).includes(type);
}
export function defaultScheduleType(category: ScheduleCategory) { return category === "non_sales" ? "" : "visit"; }
export function tokyoDate(value: string | Date) { return toTokyoDateKey(value); }
export function tokyoDayStart(value = new Date()) { return new Date(`${tokyoDate(value)}T00:00:00+09:00`).toISOString(); }
export type CompletionActivity = { activityType: string; startsAt: string; status: string; result: string | null; completedAt?: string | null; wasOverdue?: boolean };
export function isMissingResult(activity: CompletionActivity, now = new Date()) {
  return ["visit", "online"].includes(activity.activityType) && !["cancelled", "canceled", "completed"].includes(activity.status) && !activity.result?.trim() && tokyoDate(activity.startsAt) < tokyoDate(now);
}
export function completionLabel(activity: CompletionActivity) {
  if (activity.status === "cancelled" || activity.status === "canceled") return "中止";
  if (activity.status !== "completed" && !activity.result?.trim()) return "未完了";
  const late = activity.wasOverdue ?? Boolean(activity.completedAt && tokyoDate(activity.completedAt) > tokyoDate(activity.startsAt));
  return late ? "未完了→完了" : "完了";
}

export function scheduleReportDefaults(category: string, activityType: string) {
  if (category in scheduleCategories) {
    const salesType = ["processing", "response", "attendance"].includes(category) ? "IT営業外活動" : "IT営業活動";
    return { salesType, salesProcess: ({ new: "新規", gup: "", other_product: "他商材", other_stock: "その他ストック" } as Record<string, string>)[category] ?? "" };
  }
  const salesType = category === "non_sales" ? "IT営業外活動" : category === "accompaniment" ? "IT同行活動" : "IT営業活動";
  return { salesType, salesProcess: category === "non_sales" ? scheduleTypeLabels[activityType] ?? "" : salesType };
}

export const scheduleCategories = {
  new: "新規", gup: "GUP", other_product: "他商材", processing: "処理", response: "対応",
  attendance: "立ち会い", new_user: "新規ユ", other_stock: "他ストック", axcel: "AXCEL",
} as const;
export type ScheduleInputCategory = keyof typeof scheduleCategories;
export const visitTypes = { first: "初訪", revisit: "再訪" } as const;
export function scheduleCategoryLabel(value: string) {
  return scheduleCategories[value as ScheduleInputCategory] ?? categoryOptions[value as ScheduleCategory]?.label ?? value;
}
export function scheduleInputCategory(details: Record<string, string | boolean> | undefined): ScheduleInputCategory {
  const category = String(details?.category ?? "");
  if (category in scheduleCategories) return category as ScheduleInputCategory;
  return details?.customerType === "GUP" ? "gup" : details?.customerType === "他商材" ? "other_product" : "new";
}
export function scheduleInputTimes(date: string, startTime: string, endTime = "") {
  const startsAt = new Date(`${date}T${startTime}:00+09:00`);
  const endsAt = endTime ? new Date(`${date}T${endTime}:00+09:00`) : new Date(startsAt.getTime() + 60000);
  return { startsAt: startsAt.toISOString(), endsAt: endsAt.toISOString() };
}
