import {axcelUser} from '@/lib/axcel/access';
import {loadAxcel,visibleCustomer} from '@/lib/axcel/repository';
import {customerFields,actionFields,financeNumbers} from '@/domain/axcel/fields';
import {closingMonth,tokyoDay,period,rollup,finance} from '@/domain/axcel/rules';
import {customerMatches,filterPeriod,actionQueryMatches,summary,summaryStatus,matchesCustomerScope} from '@/domain/axcel/summary';
import {summaryExportRows} from '@/domain/axcel/summary-tables';
function cell(value:unknown){const raw=Array.isArray(value)?value.join('、'):value===null||value===undefined?'':String(value);const safe=/^[\s\t]*[=+\-@]/.test(raw)?"'"+raw:raw;return '"'+safe.replaceAll('"','""')+'"';}
export async function GET(request:Request){
 const user=await axcelUser(),data=await loadAxcel(user),q=Object.fromEntries(new URL(request.url).searchParams),kind=q.kind??'actions',today=tokyoDay(new Date());let rows:unknown[][]=[];
 if(kind==='customers'){
  const customers=data.customers.filter(c=>customerMatches(c,data.history,data.access.full?{...q,finance:data.access.money?q.finance:''}:{q:q.q??''},data.settings,today,data.contracts.find(f=>f.customer_id===c.id)?.details??{}));
  if(!data.access.full){rows=[['顧客名','住所','訪問相手','前回の活動内容','前回の宿題'],...customers.map(c=>{const v=visibleCustomer(c,data.history,false) as {name:string;address:string;contact:string;previousActivity:string;previousHomework:string};return [v.name,v.address,v.contact,v.previousActivity,v.previousHomework];})];}
  else{const fields=customerFields.filter(f=>data.access.money||!financeNumbers.includes(f.no));rows=[fields.map(f=>f.label),...customers.map(c=>{const f=data.access.money?data.contracts.find(x=>x.customer_id===c.id)?.details??{}:{};const values={...c.profile,...rollup(data.history.filter(a=>a.customer_id===c.id)),...(data.access.money?{...f,...finance(f)}:{}),c1:c.name,c6:data.members.find(m=>m.id===c.employee_id)?.name};return fields.map(field=>values[field.key as keyof typeof values]??'');})];}
 }else if(kind==='actions'){
  const month=/^20\d{2}-(0[1-9]|1[0-2])$/.test(q.month??'')?q.month:closingMonth(today),range=period(month,q.mode,data.settings.fiscal_start_month);
  const filtered=filterPeriod(data.actions,range.from,range.to).filter(a=>(!data.access.full||data.customers.some(c=>c.id===a.customer_id&&matchesCustomerScope(c,{status:q.status,location:q.location})))&&actionQueryMatches(a,{...q,location:data.access.full?q.location:undefined},data.history,data.customers.find(c=>c.id===a.customer_id)?.profile.c7 as string|undefined));
  rows=[['担当者',...actionFields.map(f=>f.label)],...filtered.map(a=>[data.members.find(m=>m.id===a.employee_id)?.name??'',...actionFields.map(f=>f.no===1?data.customers.find(c=>c.id===a.customer_id)?.name:a.values[f.key]??'')])];
 }else if(kind==='summary'){
  const month=/^20\d{2}-(0[1-9]|1[0-2])$/.test(q.month??'')?q.month:closingMonth(today),status=data.access.full?summaryStatus(q.status):'all',location=data.access.full?q.location??'':'';
  const s=summary(data,month,q.mode==='year'?'year':'month',q.employeeId??'',today,{status,location});
  rows=summaryExportRows(s,data.access,{status,location},today);
 }else return Response.json({error:'出力対象が正しくありません。'},{status:400});
 const csv='\uFEFF'+rows.map(row=>row.map(cell).join(',')).join('\r\n');return new Response(csv,{headers:{'Content-Type':'text/csv; charset=utf-8','Content-Disposition':`attachment; filename="axcel-${kind}-${today}.csv"`,'Cache-Control':'private, no-store'}});
}
