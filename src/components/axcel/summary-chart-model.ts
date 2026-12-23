import {actionFields,labelOptions,stepOptions,diagnosisNames} from '../../domain/axcel/fields.ts';
import {isPlanned} from '../../domain/axcel/summary.ts';
import {proposalGroups,type SummaryResult} from '../../domain/axcel/summary-tables.ts';
export type ChartPoint={label:string;value:number;href:string;color:string};
export type SummaryChart={id:string;title:string;description?:string;stacked?:boolean;percent?:boolean;rows:{label:string;points:ChartPoint[]}[]};
const colors=['bg-amber-500','bg-sky-500','bg-violet-500','bg-emerald-600','bg-orange-500','bg-slate-500','bg-rose-500','bg-cyan-600','bg-lime-600'];
export function summaryCharts(s:SummaryResult,filters:Record<string,string>,full:boolean,thresholds:{warning_days:number;alert_days:number}):SummaryChart[]{
 const action=(id:string,q:Record<string,string>)=>'/axcel/actions?'+new URLSearchParams({...filters,employeeId:id||filters.employeeId||'',...q});
 const customer=(id:string,q:Record<string,string>)=>'/axcel/customers?'+new URLSearchParams({status:filters.status??'契約中',...(filters.location?{location:filters.location}:{}),employeeId:id||filters.employeeId||'',...q});
 const charts:SummaryChart[]=[{id:'visits',title:'訪問予定・訪問数グラフ',rows:s.rows.map(r=>({label:r.name,points:[{label:'訪問予定',value:r.planned,href:action(r.id,{}),color:colors[0]},{label:'訪問数',value:r.visited,href:action(r.id,{metric:'visited'}),color:colors[1]}]}))}];
 const plans=actionFields.find(f=>f.key==='a5')!.options;
 charts.push({id:'plans',title:'活動計画別グラフ',stacked:true,rows:s.members.map(m=>({label:m.name,points:plans.map((plan,i)=>({label:plan,value:s.actions.filter(a=>a.employee_id===m.id&&a.values.a5===plan).length,href:action(m.id,{plan}),color:colors[i%colors.length]}))}))});
 charts.push({id:'proposals',title:'提案の予定・実施・成果グラフ',description:'提案・実施は、診断では実施＋途中まで実施、その他では提案なしを除く結果の件数です。成果は診断の実施・トスアップ・上位／サブスクの獲得です。',rows:proposalGroups.map(([name,planned,outcome,choices])=>{const proposed=choices.filter(c=>c!=='提案なし'&&c!=='未取得'),won=choices[0];return {label:name,points:[{label:'予定',value:s.actions.filter(a=>isPlanned(a,planned)).length,href:action('',{plannedField:planned}),color:colors[0]},{label:'提案・実施',value:s.actions.filter(a=>proposed.some(choice=>a.values[outcome]===choice)).length,href:action('',{outcomeField:outcome,outcomes:proposed.join(',')}),color:colors[1]},{label:'成果',value:s.actions.filter(a=>a.values[outcome]===won).length,href:action('',{outcomeField:outcome,outcome:won}),color:colors[3]}]};})});
 if(!full)return charts;
 for(const[id,title,options,key,query]of [['labels','顧客ラベル比率グラフ',[...labelOptions,'未設定'],'labels','label'],['steps','STEP進捗比率グラフ',[...stepOptions,'未設定'],'steps','step']] as const)charts.push({id,title,stacked:true,percent:true,rows:s.customerMetrics.map(r=>({label:r.member.name,points:options.map((label,i)=>({label,value:r[key][label],href:customer(r.member.id,{[query]:label}),color:label==='未設定'?'bg-slate-400':colors[i%colors.length]}))}))});
 const bands=[['normal',`正常（${thresholds.warning_days}日未満）`,'bg-sky-500'],['warning',`危険（${thresholds.warning_days}〜${thresholds.alert_days-1}日）`,'bg-amber-500'],['alert',`アラート（${thresholds.alert_days}日以上）`,'bg-red-500'],['never','訪問・後確日なし','bg-slate-300']] as const;
 charts.push({id:'contact',title:'未接触状況グラフ',stacked:true,percent:true,rows:s.customerMetrics.map(r=>({label:r.member.name,points:bands.map(([band,label,color])=>({label,value:r.bands[band],href:customer(r.member.id,{band}),color}))}))});
 charts.push({id:'diagnosis',title:'診断別実施数グラフ',rows:s.customerMetrics.map(r=>({label:r.member.name,points:diagnosisNames.map((name,i)=>({label:name,value:r.diagnosis[i],href:customer(r.member.id,{diagnosis:name}),color:colors[i]}))}))});
 return charts;
}
