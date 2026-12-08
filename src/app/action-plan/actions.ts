'use server';
import {z} from 'zod';
import {revalidatePath} from 'next/cache';
import {getCurrentUser} from '@/lib/auth/get-current-user';
import {boardPatchSchema} from '@/domain/action-plan/fields';
import {scheduleReportDefaults,scheduleCategoryLabel,visitTypes,tokyoDate} from '@/domain/schedules/rules';
export type BoardSaveState={success?:boolean;message?:string;updatedAt?:string};
export async function saveActionPlanRow(id:string,version:string,patch:unknown):Promise<BoardSaveState> {
  const context=await getCurrentUser();
  if(!context) return {message:'ログインし直してください。'};
  if(!z.uuid().safeParse(id).success||!z.iso.datetime({offset:true}).safeParse(version).success) return {message:'対象の予定が正しくありません。'};
  const parsed=boardPatchSchema.safeParse(patch);
  if(!parsed.success) return {message:'入力内容を確認してください。時刻・金額・選択肢が正しくありません。'};
  if(!Object.keys(parsed.data).length) return {success:true,updatedAt:version,message:'変更はありません。'};
  const {data:row,error}=await context.db.from('activities').select('id,updated_at,starts_at,ends_at,schedule_details')
    .eq('organization_id',context.organizationId).eq('id',id).maybeSingle();
  if(error||!row) return {message:'予定を取得できませんでした。'};
  if(row.updated_at!==version) return {message:'この予定は更新されています。入力を保持しています。最新の予定を確認してから保存してください。'};
  const {startTime,...changes}=parsed.data;
  const details={...(row.schedule_details??{}),...changes};
  const update:Record<string,unknown>={schedule_details:details,updated_at:new Date().toISOString()};
  if(parsed.data.category) Object.assign(details,scheduleReportDefaults(parsed.data.category,String(details.visitType??'')));
  if(startTime) {
    const start=new Date(`${tokyoDate(row.starts_at)}T${startTime}:00+09:00`);
    const duration=new Date(row.ends_at).getTime()-new Date(row.starts_at).getTime();
    update.starts_at=start.toISOString();
    update.ends_at=new Date(start.getTime()+Math.max(duration,60000)).toISOString();
    details.timeUndecided=false;
  }
  if(parsed.data.category||parsed.data.visitType) update.title=[scheduleCategoryLabel(String(details.category??'')),visitTypes[details.visitType as keyof typeof visitTypes]].filter(Boolean).join('・');
  // Board results are stored only in schedule_details: they never complete SFA
  // reports, change activity.status/result, or create consideration cases.
  const {data:saved,error:saveError}=await context.db.from('activities').update(update)
    .eq('organization_id',context.organizationId).eq('id',id).eq('updated_at',version).select('updated_at').maybeSingle();
  if(saveError||!saved) return {message:'保存できませんでした。予定の更新が競合した可能性があります。入力内容は保持しています。'};
  revalidatePath('/action-plan'); revalidatePath('/'); revalidatePath(`/activities/${id}/report`);
  return {success:true,message:'保存しました。',updatedAt:saved.updated_at};
}
