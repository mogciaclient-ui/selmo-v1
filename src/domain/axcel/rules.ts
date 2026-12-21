import { actionFields, customerFields, computedCustomer, editableFinance, financeNumbers, diagnosisNames } from './fields.ts';
import type { Values, Action, Settings } from './types.ts';
export function text(v:unknown){return typeof v==='string'?v:typeof v==='number'?String(v):'';}
export function amount(v:unknown){return typeof v==='number'?v:Number(v||0);}
export function tokyoDay(value: string | Date){return new Date(value).toLocaleDateString('sv-SE',{timeZone:'Asia/Tokyo'});}
export function closingMonth(day:string){const [y,m,d]=day.split('-').map(Number);return new Date(Date.UTC(y,m-1+(d>20?1:0),1)).toISOString().slice(0,7);}
export function period(month:string,mode='month',fiscalStart=4){
 if(!/^20\d{2}-(0[1-9]|1[0-2])$/.test(month))throw new Error('集計月が正しくありません。');
 let [y,m]=month.split('-').map(Number);let endY=y,endM=m;
 if(mode==='year'){y=m<fiscalStart?y-1:y;m=fiscalStart;endY=y+Math.floor((m+10)/12);endM=((m+10)%12)+1;}
 const from=new Date(Date.UTC(y,m-2,21)).toISOString().slice(0,10),to=new Date(Date.UTC(endY,endM-1,20)).toISOString().slice(0,10);
 return {from,to};
}
export function finance(details:Values){
 const price:Record<string,number>={'Lプラン':8800,'Mプラン':7300,'Sプラン':5800,'なし':0};
 const base=price[text(details.c20)]??0,gross=base?5800:0;
 const upper=[24,26,28,30,32].reduce((s,n)=>s+amount(details[`c${n}`]),0);
 const sub=[35,36,37,38,39,40].reduce((s,n)=>s+amount(details[`c${n}`]),0);
 return {c21:base,c22:gross,c33:upper,c34:upper,c41:sub,c42:sub,c43:base+upper+sub,c44:gross+upper+sub};
}
export function rollup(actions:Action[]){
 const completed=actions.filter(a=>a.values.a3==='訪問済み').toSorted((a,b)=>b.visit_at.localeCompare(a.visit_at)||b.updated_at.localeCompare(a.updated_at)||b.id.localeCompare(a.id));
 const latest=completed[0];const label=completed.find(a=>text(a.values.a26)),step=completed.find(a=>text(a.values.a27));
 const done=diagnosisNames.map(n=>actions.some(a=>a.values.a15==='実施'&&(Array.isArray(a.values.a14)?a.values.a14.includes(n):a.values.a14===n)));
 return {c3:latest?.visit_at??'',c4:text(latest?.values.a10),c45:text(label?.values.a26),c46:text(step?.values.a27),...Object.fromEntries(done.map((v,i)=>[`c${47+i}`,v?'実施':'未実施'])),c52:done.filter(Boolean).length,previousActivity:text(latest?.values.a25),previousHomework:text(latest?.values.a9)};
}
export function contactOrigin(customer:{profile:Values},auto:{c3:string}){return auto.c3||text(customer.profile.c16);}
export function elapsed(last:string,today:string){return last?Math.floor((Date.parse(today+'T00:00:00Z')-Date.parse(tokyoDay(last)+'T00:00:00Z'))/86400000):null;}
export function contactBand(last:string,today:string,settings:Settings){const days=elapsed(last,today);return days===null?'never':days>=settings.alert_days?'alert':days>=settings.warning_days?'warning':'normal';}
export function cleanValues(input:unknown,kind:'action'|'customer'|'finance'):Values{
 if(!input||typeof input!=='object'||Array.isArray(input))throw new Error('入力内容が正しくありません。');
 const source=input as Record<string,unknown>,fields=kind==='action'?actionFields:customerFields;
 const output:Values={};
 for(const f of fields){
  if(kind==='customer'&&(financeNumbers.includes(f.no)||computedCustomer.includes(f.no)||[1,6].includes(f.no)))continue;
  if(kind==='finance'&&!editableFinance.includes(f.no))continue;
  const raw=source[f.key];if(raw===undefined||raw===null||raw==='')continue;
  if(f.method==='複数選択'){
   if(!Array.isArray(raw)||raw.some(v=>typeof v!=='string'||!f.options.includes(v)))throw new Error(`${f.label}を確認してください。`);
   output[f.key]=[...new Set(raw)];continue;
  }
  if(kind==='action'&&f.key==='a14'&&Array.isArray(raw))throw new Error('取得予定は診断を1つだけ選んでください。');
  const value=text(raw).trim();if(!value)continue;
  if(value.length>(f.method.includes('長文')?10000:2000))throw new Error(`${f.label}が長すぎます。`);
  if(f.options.length&&!f.options.includes(value))throw new Error(`${f.label}の選択肢が正しくありません。`);
  if(f.method.startsWith('数値')){const n=Number(value);if(!Number.isFinite(n)||n<0||n>1e12||(f.method!=='数値（金額）'&&!Number.isInteger(n)))throw new Error(`${f.label}は0以上の数値で入力してください。`);output[f.key]=n;}
  else if(f.method.includes('日付')){if(new Date(value.slice(0,10)+'T00:00:00Z').toString()==='Invalid Date'||new Date(value.slice(0,10)+'T00:00:00Z').toISOString().slice(0,10)!==value.slice(0,10))throw new Error(`${f.label}の日付が正しくありません。`);if(!/^20\d{2}-\d{2}-\d{2}(T\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:\d{2})?)?$/.test(value)||!Number.isFinite(Date.parse(value)))throw new Error(`${f.label}を確認してください。`);output[f.key]=value.includes('T')?new Date(value.endsWith('Z')||/[+-]\d{2}:\d{2}$/.test(value)?value:value+'+09:00').toISOString():value;}
  else output[f.key]=value;
 }
 if(kind==='action'){
  if(!output.a4||!output.a5)throw new Error('訪問日時・活動計画を入力してください。');
  if(output.a15&&output.a15!=='提案なし'&&(!output.a14||output.a14==='予定なし'))throw new Error('診断結果に対応する取得予定を選んでください。');
  if(output.a3==='訪問済み'){
   if(!output.a25)throw new Error('今回活動内容を入力してください。');
   if(output.a8==='獲得'&&!output.a9)throw new Error('宿題内容を入力してください。');
   if(!output.a10&&(!output.a11||!output.a12))throw new Error('次回アポがない場合は未アポ要因・理由を入力してください。');
  }
 }
 return output;
}
