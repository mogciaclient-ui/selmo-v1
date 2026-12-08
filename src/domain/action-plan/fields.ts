import { z } from 'zod';
import { scheduleCategories, scheduleCategoryLabel, visitTypes } from '../schedules/rules.ts';
export const resultOptions = ['', '◯', '×', '△', '終了', '済'];
export const collaborationOptions = ['', '◯', '×', '△', '済', 'ｴﾘｱ外', '―'];
export const boardFields = [
  ['fieldOwner','現場担当','person'], ['companionOwner','同行','person'], ['appointmentOwner','アポ','person'],
  ['splitOwner','折半','person'], ['informationOwner','情報','person'], ['vehicle','車種','text'],
  ['startTime','アポ時間','time'], ['returnTime','帰社時間','time'], ['area','エリア','text'],
  ['customerContact','客先担当','text'], ['category','目的','category'], ['visitType','訪問','visit'],
  ['boardResult','結果','result'], ['axcelResult','AXCEL','collaboration'], ['hikariResult','α光','collaboration'],
  ['electricityResult','α電気','collaboration'], ['faxResult','FAX','fax'], ['profit','利益','number'],
] as const;
export const scheduleDisplayFields: readonly string[] = ['fieldOwner','companionOwner','appointmentOwner','splitOwner','informationOwner','vehicle','startTime','customerContact','area','category','visitType'];
export type BoardField = typeof boardFields[number][0];
const text = z.string().trim().max(200);
const clock = z.union([z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),z.literal('')]);
export const boardPatchSchema = z.object({
  fieldOwner:text, companionOwner:text, appointmentOwner:text, splitOwner:text, informationOwner:text,
  vehicle:text, startTime:z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/), returnTime:clock,
  area:text, customerContact:text,
  category:z.enum(['new','gup','other_product','processing','response','attendance','new_user','other_stock','axcel']),
  visitType:z.enum(['first','revisit']), boardResult:z.string().refine(v=>resultOptions.includes(v)),
  axcelResult:z.string().refine(v=>collaborationOptions.includes(v)), hikariResult:z.string().refine(v=>collaborationOptions.includes(v)),
  electricityResult:z.string().refine(v=>collaborationOptions.includes(v)), faxResult:z.enum(['','◯','ｴﾙｶﾞﾅ']),
  profit:z.string().regex(/^(?:-?\d{1,12}(?:\.\d{1,2})?)?$/),
}).partial().strict();
export type ActionPlanRow = {
  id:string; updatedAt:string; startsAt:string; endsAt:string; ownerName:string; customerName:string; customerId:string|null;
  details:Record<string,string|boolean>;
};
export const clockText = (value:string) => new Date(value).toLocaleTimeString('en-GB',{timeZone:'Asia/Tokyo',hour:'2-digit',minute:'2-digit'});
export function boardValues(row:ActionPlanRow):Record<string,string> {
  return Object.fromEntries(boardFields.map(([key])=>[key,key==='startTime' ? row.details.timeUndecided ? '' : clockText(row.startsAt) : String(row.details[key]??'')]));
}
export function boardValueLabel(key:string,value:string) {
  if(key==='category') return scheduleCategoryLabel(value);
  if(key==='visitType') return visitTypes[value as keyof typeof visitTypes]??value;
  return value;
}
export {scheduleCategories,visitTypes};

export function sortActionPlanRows(rows:ActionPlanRow[]):ActionPlanRow[] {
  return [...rows].sort((a,b)=>
    Number(Boolean(String(a.details.boardResult??'').trim()))-Number(Boolean(String(b.details.boardResult??'').trim()))
    ||a.ownerName.localeCompare(b.ownerName,'ja')||a.startsAt.localeCompare(b.startsAt)||a.id.localeCompare(b.id));
}
