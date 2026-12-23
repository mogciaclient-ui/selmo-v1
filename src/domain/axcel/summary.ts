import {calendarBusinessDays} from './business-calendar.ts';
import type { ScopeData, Member, Action, Customer, Settings, Values } from './types.ts';
import { diagnosisNames,labelOptions,stepOptions } from './fields.ts';
import { amount,text,contactOrigin,rollup,tokyoDay,period,contactBand,finance } from './rules.ts';
export function ratio(a:number,b:number){return b?a/b:null;}
export function filterPeriod(actions:Action[],from:string,to:string){return actions.filter(a=>{const date=tokyoDay(a.visit_at);return date>=from&&date<=to;});}
export function actionMatches(a:Action,metric:string,history:Action[]=[]){const v=a.values,visited=v.a3==='訪問済み';switch(metric){case'visited':return visited;case'top':return visited&&labelAt(history,a).startsWith('プラチナ');case'decision':return visited&&v.a7==='決裁者';case'homework':return visited&&v.a8==='獲得';case'next':return Boolean(v.a10);case'remote':return visited&&v.a6==='リモート';case'diagnosis':return v.a15==='実施';case'toss':return v.a19==='トスアップ';case'upper':return v.a17==='獲得';case'subscription':return v.a21==='獲得';case'effect':return visited&&Boolean(v.a13)&&v.a13!=='なし';default:return true;}}
export function isPlanned(a:Action,key:string){const value=a.values[key];return key==='a14'?(Array.isArray(value)?value.some(v=>v!=='予定なし'):Boolean(value)&&value!=='予定なし'):Boolean(text(value))&&value!=='なし';}
export function actionQueryMatches(a:Action,q:Record<string,string|undefined>,history:Action[],customerLocation?:string){
 return (!q.employeeId||a.employee_id===q.employeeId)&&(!q.customerId||a.customer_id===q.customerId)&&actionMatches(a,q.metric??'',history)&&(!q.plan||a.values.a5===q.plan)&&(!q.appointment||a.values.a2===q.appointment)&&(!q.location||q.location===customerLocation)&&(!q.outcome||!['a15','a17','a19','a21'].includes(q.outcomeField??'')||a.values[q.outcomeField!]===q.outcome)&&(!q.outcomes||!['a15','a17','a19','a21'].includes(q.outcomeField??'')||q.outcomes.split(',').includes(text(a.values[q.outcomeField!])))&&(!q.plannedField||!['a14','a16','a18','a20'].includes(q.plannedField)||isPlanned(a,q.plannedField));
}
function labelAt(actions:Action[],a:Action){return text(actions.filter(x=>x.customer_id===a.customer_id&&x.visit_at<=a.visit_at&&x.values.a3==='訪問済み'&&x.values.a26).toSorted((x,y)=>y.visit_at.localeCompare(x.visit_at)||y.updated_at.localeCompare(x.updated_at)||y.id.localeCompare(x.id))[0]?.values.a26);}
export function operational(actions:Action[],history:Action[],days:number|null){
 const visited=actions.filter(a=>a.values.a3==='訪問済み');const count=(metric:string)=>actions.filter(a=>actionMatches(a,metric,history)).length;
 const travel=actions.reduce((s,a)=>s+amount(a.values.a22),0),stay=visited.reduce((s,a)=>s+amount(a.values.a24),0);
 return {planned:actions.length,visited:visited.length,companies:new Set(visited.map(a=>a.customer_id)).size,top:visited.filter(a=>labelAt(history,a).startsWith('プラチナ')).length,remote:count('remote'),decision:count('decision'),homework:count('homework'),next:count('next'),effect:count('effect'),diagnosis:count('diagnosis'),toss:count('toss'),upper:count('upper'),subscription:count('subscription'),travel,stay,travelAverage:ratio(travel,actions.length),stayAverage:ratio(stay,visited.length),visitRate:ratio(visited.length,actions.length),decisionRate:ratio(count('decision'),visited.length),homeworkRate:ratio(count('homework'),visited.length),nextRate:ratio(count('next'),visited.length),plannedPerDay:days?actions.length/days:null,visitedPerDay:days?visited.length/days:null,companiesPerDay:days?new Set(visited.map(a=>a.customer_id)).size/days:null,travelPerDay:days?travel/days:null};
}
export const businessDays=calendarBusinessDays;
export type SummaryFilters={status?:string;location?:string};
export function summaryStatus(value:string|undefined){return value==='all'||value==='解約済み'?value:'契約中';}
export function matchesCustomerScope(customer:Customer,filters:SummaryFilters){return (!filters.status||filters.status==='all'||customer.profile.c2===filters.status)&&(!filters.location||customer.profile.c7===filters.location);}
export const financeMetrics=[['stockSales','ストック売上','c43'],['stockGross','ストック粗利','c44'],['baseSales','基本プラン売上','c21'],['baseGross','基本プラン粗利','c22'],['upperSales','上位売上','c33'],['upperGross','上位粗利','c34'],['subscriptionSales','サブスク売上','c41'],['subscriptionGross','サブスク粗利','c42']] as const;
export type FinanceMetric=typeof financeMetrics[number][0];
export function financeMetric(value:string|undefined){return financeMetrics.find(([key])=>key===value);}
export function financialValue(details:Values,metric:FinanceMetric){const field=financeMetrics.find(([key])=>key===metric)![2];return finance(details)[field];}
export function summary(data:ScopeData,month:string,mode:string,employeeId:string,today:string,filters:SummaryFilters={}){
 const range=period(month,mode,data.settings.fiscal_start_month),days=businessDays(range.from,range.to,data.settings);
 const members=data.members.filter(m=>!employeeId||m.id===employeeId);const memberIds=new Set(members.map(m=>m.id));
 const scopedCustomers=data.customers.filter(c=>matchesCustomerScope(c,filters)),ids=new Set(scopedCustomers.map(c=>c.id));
 const history=data.history??data.actions,actions=filterPeriod(data.actions.filter(a=>memberIds.has(a.employee_id)&&ids.has(a.customer_id)),range.from,range.to);
 const make=(member:Member|null)=>{const rows=member?actions.filter(a=>a.employee_id===member.id):actions;return {id:member?.id??'',name:member?.name??'合計',...operational(rows,history,days.days)};};
 const rows=members.map(make),total=make(null);
 const customerRows=scopedCustomers.filter(c=>memberIds.has(c.employee_id)&&matchesCustomerScope(c,{status:filters.status??'契約中'})).map(c=>({...c,auto:rollup(history.filter(a=>a.customer_id===c.id))}));
 const customerMetrics=(member:Member)=>{const customers=customerRows.filter(c=>c.employee_id===member.id);const labels=Object.fromEntries([...labelOptions,'未設定'].map(label=>[label,customers.filter(c=>(c.auto.c45||'未設定')===label).length]));const steps=Object.fromEntries([...stepOptions,'未設定'].map(step=>[step,customers.filter(c=>(c.auto.c46||'未設定')===step).length]));
 const bands=Object.fromEntries(['normal','warning','alert','never'].map(b=>[b,customers.filter(c=>contactBand(contactOrigin(c,c.auto),today,data.settings)===b).length]));
 const diagnosis=diagnosisNames.map((_,i)=>customers.filter(c=>c.auto[`c${47+i}` as keyof typeof c.auto]==='実施').length);return {member,customers:customers.length,labels,steps,bands,diagnosis,diagnosisRate:ratio(diagnosis.reduce((s,v)=>s+v,0),customers.length*5)};};
 const financeRows=members.map(member=>{const customers=customerRows.filter(c=>c.employee_id===member.id);const values=customers.map(c=>finance(data.contracts.find(f=>f.customer_id===c.id)?.details??{}));const sum=(key:keyof ReturnType<typeof finance>)=>values.reduce((s,v)=>s+v[key],0);return {member,baseSales:sum('c21'),baseGross:sum('c22'),upperSales:sum('c33'),upperGross:sum('c34'),subscriptionSales:sum('c41'),subscriptionGross:sum('c42'),stockSales:sum('c43'),stockGross:sum('c44')};});
 const customerMetricsRows=members.map(customerMetrics);
 const mergeCounts=(key:'labels'|'steps'|'bands')=>Object.fromEntries((key==='labels'?[...labelOptions,'未設定']:key==='steps'?[...stepOptions,'未設定']:['normal','warning','alert','never']).map(k=>[k,customerMetricsRows.reduce((sum,row)=>sum+row[key][k],0)]));
 const allCustomers=customerMetricsRows.reduce((sum,row)=>sum+row.customers,0),diagnosis=diagnosisNames.map((_,i)=>customerMetricsRows.reduce((sum,row)=>sum+row.diagnosis[i],0));
 const customerTotal={member:{id:'',name:'合計',departmentId:''},customers:allCustomers,labels:mergeCounts('labels'),steps:mergeCounts('steps'),bands:mergeCounts('bands'),diagnosis,diagnosisRate:ratio(diagnosis.reduce((sum,v)=>sum+v,0),allCustomers*5)};
 return {range,days,members,rows,total,actions,customerRows,customerMetrics:customerMetricsRows,customerMetricsWithTotal:[...customerMetricsRows,customerTotal],financeRows};
}
export function customerMatches(customer:Customer,actions:Action[],query:Record<string,string|undefined>,settings:Settings,today:string,contract:Values={}){
 const auto=rollup(actions.filter(a=>a.customer_id===customer.id));
 if(query.employeeId&&customer.employee_id!==query.employeeId)return false;
 if(query.status&&query.status!=='all'&&customer.profile.c2!==query.status)return false;
 const metric=financeMetric(query.finance);if(metric&&financialValue(contract,metric[0])<=0)return false;
 if(query.location&&customer.profile.c7!==query.location)return false;
 if(query.q&&!`${customer.name} ${text(customer.profile.c10)} ${text(customer.profile.c12)}`.toLowerCase().includes(query.q.toLowerCase()))return false;
 if(query.label&&(auto.c45||'未設定')!==query.label)return false;
 if(query.step&&(auto.c46||'未設定')!==query.step)return false;
 if(query.band&&contactBand(contactOrigin(customer,auto),today,settings)!==query.band)return false;
 if(query.diagnosis){const index=diagnosisNames.indexOf(query.diagnosis);if(index<0||auto[`c${47+index}` as keyof typeof auto]!=='実施')return false;}
 return true;
}
