import 'server-only';
import type { AuthContext } from '@/lib/auth/types';
import type { Action, Customer, Contract, Member, Settings } from '@/domain/axcel/types';
import { defaultSettings } from '@/domain/axcel/types';
import { accessFor } from './access';
import { rollup,text } from '@/domain/axcel/rules';
// Paginate to completion. Never silently truncate the source of summary totals.
async function all<T>(query:(from:number,to:number)=>PromiseLike<{data:unknown;error:unknown}>):Promise<T[]>{
 const rows:T[]=[];for(let start=0;start<200000;start+=500){const result=await query(start,start+499);if(result.error)throw new Error('AXCELのデータを取得できませんでした。',{cause:result.error});const page=(result.data??[]) as T[];rows.push(...page);if(page.length<500)return rows;}throw new Error('データ件数が多いため、期間を絞ってください。');
}
export async function getSettings(user:AuthContext):Promise<Settings>{const {data,error}=await user.db.from('axcel_settings').select('warning_days,alert_days,fiscal_start_month,manager_money,money_employee_ids,internal_cidrs,business_days,special_holidays,manager_user_ids').eq('organization_id',user.organizationId).maybeSingle();if(error)throw new Error('AXCEL用のDB更新を確認してください。',{cause:error});return data?data as Settings:{...defaultSettings,business_days:{}};}
export async function loadAxcel(user:AuthContext){
 const settings=await getSettings(user),access=await accessFor(user,settings);
 const onlySelf=user.role==='sales_rep';
 const customers=await all<Customer>((from,to)=>{let q=user.db.from('axcel_customers').select('id,organization_id,department_id,employee_id,name,profile,version,updated_at').eq('organization_id',user.organizationId).order('id').range(from,to);if(onlySelf)q=q.eq('employee_id',user.employeeId);else if(user.role!=='organization_admin')q=q.in('department_id',user.departmentIds);return q;});
 const permitted=new Set(customers.map(c=>c.id));
 const history=(await all<Action>((from,to)=>{let q=user.db.from('axcel_actions').select('id,organization_id,department_id,employee_id,customer_id,visit_at,values:fields,version,updated_at,customer_scope:axcel_customers!inner(employee_id,department_id)').eq('organization_id',user.organizationId).is('deleted_at',null).order('id').range(from,to);if(onlySelf)q=q.eq('customer_scope.employee_id',user.employeeId);else if(user.role!=='organization_admin')q=q.in('customer_scope.department_id',user.departmentIds);return q;})).filter(a=>permitted.has(a.customer_id));
 const rawMembers=await all<{employee_id:string;employees:{name:string}|{name:string}[];app_user_departments:{department_id:string}[]}>((from,to)=>{let q=user.db.from('app_users').select('employee_id,employees(name),app_user_departments(department_id)').eq('organization_id',user.organizationId).eq('status','active').in('role',['sales_rep','department_admin_sales_rep']).order('id').range(from,to);if(onlySelf)q=q.eq('employee_id',user.employeeId);return q;});
 const members:Member[]=rawMembers.map(m=>({id:m.employee_id,name:(Array.isArray(m.employees)?m.employees[0]:m.employees)?.name??'—',departmentId:m.app_user_departments.find(d=>user.role==='organization_admin'||user.departmentIds.includes(d.department_id))?.department_id??''})).filter(m=>m.departmentId);
 const contracts=access.money?(await all<Contract>((from,to)=>user.db.from('axcel_contracts').select('customer_id,details').eq('organization_id',user.organizationId).order('customer_id').range(from,to))).filter(c=>permitted.has(c.customer_id)):[];
 const actions=onlySelf?history.filter(a=>a.employee_id===user.employeeId):history;
 return {customers,actions,history,members,contracts,settings,access};
}
export type AxcelData=Awaited<ReturnType<typeof loadAxcel>>;
export function visibleCustomer(customer:Customer,actions:Action[],full:boolean){
 const history=actions.filter(a=>a.customer_id===customer.id),auto=rollup(history);
 if(full)return {...customer,derived:auto};
 // Explicit allowlist: no contracts, labels, relationship levels or previous full reports in serialized props.
 return {id:customer.id,name:customer.name,address:text(customer.profile.c8)+text(customer.profile.c10),contact:text(customer.profile.c12),previousActivity:auto.previousActivity,previousHomework:auto.previousHomework};
}
