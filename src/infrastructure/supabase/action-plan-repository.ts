import type { AuthContext } from '@/lib/auth/types';
import { sortActionPlanRows, type ActionPlanRow } from '../../domain/action-plan/fields.ts';
export async function getActionPlan(context:AuthContext,date:string):Promise<ActionPlanRow[]> {
  const start=new Date(`${date}T00:00:00+09:00`);
  const end=new Date(start.getTime()+86400000);
  const rows:ActionPlanRow[]=[];
  // This shared board intentionally shows the organization, rather than only
  // the signed-in employee. Every read and write remains organization-scoped.
  for(let offset=0;;offset+=1000) {
    const {data,error}=await context.db.from('activities')
      .select('id,updated_at,starts_at,ends_at,employee_id,customer_id,schedule_details,employees(name),customers(name)')
      .eq('organization_id',context.organizationId).gte('starts_at',start.toISOString()).lt('starts_at',end.toISOString())
      .not('status','in','(cancelled,canceled)').order('starts_at').order('id').range(offset,offset+999);
    if(error) throw new Error('行動予定表を取得できませんでした。');
    for(const row of data??[]) rows.push({id:row.id,updatedAt:row.updated_at,startsAt:row.starts_at,endsAt:row.ends_at,
      ownerName:first(row.employees)?.name??'担当未設定',customerName:first(row.customers)?.name??'顧客未設定',customerId:row.customer_id,details:row.schedule_details??{}});
    if(!data||data.length<1000) break;
  }
  return sortActionPlanRows(rows);
}
function first<T>(value:T|T[]|null){return Array.isArray(value)?value[0]:value;}
