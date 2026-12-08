import { withSeqmoRoute } from '@/lib/seqmo/route';
import { CONSIDERATION_STATUS } from '@/domain/tasks/rules';
import { isDepartmentAdmin } from '@/lib/auth/roles';
import { getCurrentUser } from '@/lib/auth/get-current-user';
import { customerMunicipality } from '@/domain/customers/municipality';
import { getOpportunityNextActions } from '@/infrastructure/supabase/opportunity-next-actions';
import { encodeCsv } from '@/lib/csv/encode';
type Row={id:string;employee_id:string;source_activity_id:string|null;name:string;product_name:string|null;stage:string;status:string;confidence:string;order_amount:number;expected_close_date:string|null;customers:{name:string;address:string|null}|{name:string;address:string|null}[]|null;employees:{name:string}|{name:string}[]|null};
async function GETHandler(){
  const context=await getCurrentUser();
  if(!context)return Response.json({message:'ログインし直してください。'},{status:401});
  let query=context.db.from('opportunities').select('id,name,product_name,stage,status,confidence,order_amount,expected_close_date,source_activity_id,employee_id,department_id,customers(name,address),employees(name)')
    .is('merged_into_id',null).eq('organization_id',context.organizationId).eq('status',CONSIDERATION_STATUS).order('updated_at',{ascending:false}).limit(5000);
  if(context.role==='sales_rep')query=query.eq('employee_id',context.employeeId);
  if(isDepartmentAdmin(context.role))query=query.in('department_id',context.departmentIds);
  const {data,error}=await query;
  if(error)return Response.json({message:'案件を取得できませんでした。'},{status:500});
  const rows=(data??[]) as unknown as Row[];
  try {
    const dates=await getOpportunityNextActions(context.db,context.organizationId,rows);
    const csv=encodeCsv([['顧客名','エリア','案件名','商材','営業担当','商談ステージ','ステータス','確度','次回アクション日','受注額','受注予定日'],
      ...rows.map(row=>[rel(row.customers)?.name??'',customerMunicipality(rel(row.customers)?.address),row.name,row.product_name??'',rel(row.employees)?.name??'',row.stage,row.status,row.confidence,dates.get(row.id)??'',row.order_amount,row.expected_close_date??''])]);
    return new Response(csv,{headers:{'Content-Type':'text/csv; charset=utf-8','Content-Disposition':'attachment; filename="considerations.csv"'}});
  }catch{return Response.json({message:'次回アクション日を取得できませんでした。'},{status:503});}
}
function rel<T>(value:T|T[]|null){return Array.isArray(value)?value[0]:value;}
export const GET=withSeqmoRoute(GETHandler,'/api/opportunities/export','export',false);
