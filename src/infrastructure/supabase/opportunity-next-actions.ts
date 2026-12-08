import type {SupabaseClient} from '@supabase/supabase-js';
import {opportunityNextActionDates,type NextActionOpportunity,type NextActionActivity} from '../../domain/opportunities/next-action.ts';
export async function getOpportunityNextActions(db:SupabaseClient,organizationId:string,opportunities:NextActionOpportunity[]):Promise<Map<string,string>> {
  if(!opportunities.length)return new Map();
  const activities:NextActionActivity[]=[];
  for(let offset=0;offset<opportunities.length;offset+=100) {
    const batch=opportunities.slice(offset,offset+100);
    const ids=batch.map(row=>row.id);
    const sourceIds=batch.map(row=>row.source_activity_id).filter((id):id is string=>Boolean(id));
    const filter=[`schedule_details->>opportunityId.in.(${ids.join(',')})`,...(sourceIds.length?[`id.in.(${sourceIds.join(',')})`]:[])].join(',');
    for(let start=0;;start+=1000){
      const {data,error}=await db.from('activities').select('id,employee_id,starts_at,updated_at,status,common_report,schedule_details')
        .eq('organization_id',organizationId).not('common_report','is',null).or(filter)
        .order('starts_at',{ascending:false}).order('updated_at',{ascending:false}).order('id').range(start,start+999);
      if(error)throw new Error('次回アクション日を取得できませんでした。');
      activities.push(...(data??[]) as NextActionActivity[]);
      if(!data||data.length<1000)break;
    }
  }
  return opportunityNextActionDates(opportunities,activities);
}
