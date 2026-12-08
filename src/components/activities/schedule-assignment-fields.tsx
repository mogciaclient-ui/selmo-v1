export const scheduleAssignmentFields = [
  ["fieldOwner", "現場担当"], ["companionOwner", "同行"], ["appointmentOwner", "アポ"],
  ["splitOwner", "折半"], ["informationOwner", "情報"], ["vehicle", "車種"],
] as const;

export function ScheduleAssignmentFields({ defaults = {} }: { defaults?: Record<string, string | boolean> }) {
  return <div className="grid gap-4 sm:grid-cols-2">{scheduleAssignmentFields.map(([name, label]) => <label key={name} className="block text-sm font-bold">{label}<input name={name} defaultValue={String(defaults[name] ?? "")} maxLength={200} className="mt-2 h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm font-normal"/></label>)}</div>;
}
