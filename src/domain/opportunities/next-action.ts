import {z} from 'zod';
export type NextActionOpportunity={id:string;employee_id:string;source_activity_id?:string|null};
export type NextActionActivity={id:string;employee_id:string;starts_at:string;updated_at:string;status:string;common_report:Record<string,unknown>|null;schedule_details:Record<string,unknown>|null};
export function opportunityNextActionDates(opportunities:NextActionOpportunity[],activities:NextActionActivity[]):Map<string,string> {
  const dates=new Map<string,string>();
  const sorted=[...activities].sort((a,b)=>b.starts_at.localeCompare(a.starts_at)||b.updated_at.localeCompare(a.updated_at)||b.id.localeCompare(a.id));
  for(const opportunity of opportunities) {
    const latest=sorted.find(activity=>activity.employee_id===opportunity.employee_id&&activity.common_report
      &&(activity.common_report.registrationType==='actual'||activity.status==='completed')
      &&(activity.id===opportunity.source_activity_id||activity.schedule_details?.opportunityId===opportunity.id));
    if(!latest)continue;
    const report=latest.common_report!;
    if(!['提案中','提案'].includes(String(report.activityStatus??'')))continue;
    const date=report.nextActionDate??report.nextVisitDate??'';
    if(z.iso.date().safeParse(date).success)dates.set(opportunity.id,String(date));
  }
  return dates;
}
export function nextActionOverdue(date:string|undefined,today:string){return Boolean(date&&date<today);}
