'use client';
import {Fragment,useCallback,useEffect,useState} from 'react';
import {createActionPlanAutosave,type AutosaveStatus} from '@/domain/action-plan/autosave';
import {saveActionPlanRow} from '@/app/action-plan/actions';
import {boardFields,scheduleDisplayFields,boardValues,boardValueLabel,resultOptions,collaborationOptions,sortActionPlanRows,type ActionPlanRow} from '@/domain/action-plan/fields';
export function ActionPlanTable({rows}:{rows:ActionPlanRow[]}) {
  const [savedResults,setSavedResults]=useState<Record<string,{result:string;updatedAt:string}>>({});
  const onSaved=useCallback((id:string,result:string,updatedAt:string)=>setSavedResults(current=>({...current,[id]:{result,updatedAt}})),[]);
  const orderedRows=sortActionPlanRows(rows.map(row=>{
    const saved=savedResults[row.id];
    return saved&&new Date(saved.updatedAt).getTime()>=new Date(row.updatedAt).getTime()
      ? {...row,details:{...row.details,boardResult:saved.result}} : row;
  }));
  return <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm"><div className="flex flex-wrap items-center justify-between gap-3 border-b px-4 py-4"><div><h2 className="font-bold">当日の行動予定 <span className="ml-2 rounded bg-yellow-300 px-2 py-1 text-sm text-black">{rows.length}件</span></h2><p className="mt-2 text-xs text-slate-500">変更は自動保存されます。結果が保存された予定は下へ移動します。</p></div></div>
    <div className="max-h-[72vh] overflow-auto"><table className="w-full min-w-[1560px] table-fixed border-separate border-spacing-0 text-left text-xs"><colgroup><col style={{width:80}}/>{boardFields.map(([key])=><Fragment key={key}>{key==='customerContact'&&<col style={{width:128}}/>}<col style={{width:columnWidths[key]??72}}/></Fragment>)}</colgroup><thead className="sticky top-0 z-20"><tr><th rowSpan={2} className="sticky left-0 z-30 border-b border-r border-slate-200 bg-slate-100 px-1.5 py-2">担当者</th><th colSpan={13} className="border-b border-r border-slate-200 bg-slate-100 px-3 py-2 text-slate-700">行動予定</th><th colSpan={6} className="border-b border-r border-amber-200 bg-amber-100 px-3 py-2 text-amber-950">結果</th></tr><tr>{boardFields.map(([key,label],index)=><ColumnHeader key={key} label={label} result={index>=12} customerBefore={key==='customerContact'}/>)}</tr></thead><tbody>{orderedRows.map(row=><EditableRow key={row.id} row={row} onSaved={onSaved}/>)}{!rows.length&&<tr><td colSpan={20} className="bg-white px-4 py-16 text-center text-sm text-slate-400">この日の予定はありません。カレンダーから予定を登録してください。</td></tr>}</tbody></table></div>
  </section>;
}
function ColumnHeader({label,result,customerBefore}:{label:string;result:boolean;customerBefore:boolean}) {
  const style=`border-b border-r border-slate-200 px-1.5 py-2 font-bold whitespace-nowrap ${result?'bg-amber-50':'bg-slate-50'}`;
  return <>{customerBefore&&<th className={`${style}`}>客先名</th>}<th className={style}>{label}</th></>;
}
const columnWidths:Record<string,number>={vehicle:80,startTime:88,returnTime:96,area:88,customerContact:80,category:84,visitType:56,boardResult:64,axcelResult:64,hikariResult:64,electricityResult:64,faxResult:80,profit:88};
const cell='min-w-0 border-b border-r border-slate-100 px-1.5 py-1.5 align-top';
const input='h-8 w-full min-w-0 rounded border border-slate-200 bg-white px-1 text-xs outline-none focus:border-amber-500 focus:ring-1 focus:ring-amber-500 disabled:bg-slate-50';
function EditableRow({row,onSaved}:{row:ActionPlanRow;onSaved:(id:string,result:string,updatedAt:string)=>void}) {
  const [values,setValues]=useState(()=>boardValues(row));
  const [status,setStatus]=useState<AutosaveStatus>({kind:'idle',message:'保存済み'});
  const [autosave]=useState(()=>createActionPlanAutosave({
    version:row.updatedAt,result:String(row.details.boardResult??''),
    save:(version,patch)=>saveActionPlanRow(row.id,version,patch),
    onStatus:setStatus,onSaved:(result,version)=>onSaved(row.id,result,version),
  }));
  useEffect(()=>{
    const beforeUnload=(event:BeforeUnloadEvent)=>{
      if(autosave.hasPending()){event.preventDefault();event.returnValue='';void autosave.flush();}
    };
    window.addEventListener('beforeunload',beforeUnload);
    return ()=>{window.removeEventListener('beforeunload',beforeUnload);void autosave.flush();};
  },[autosave]);
  const scheduleValues=boardValues(row);
  const dirty=status.kind==='pending'||status.kind==='saving'||status.kind==='error';
  const set=(key:string,value:string)=>{setValues(current=>({...current,[key]:value}));autosave.edit(key,value);};
  return <><tr className={dirty?'bg-amber-50/50':'bg-white'}><th scope="row" className="sticky left-0 z-10 border-b border-r border-slate-200 bg-slate-50 px-1.5 py-2 align-top text-xs font-bold">{row.ownerName}</th>{boardFields.map(([key,label,kind])=>{
    const readOnly=scheduleDisplayFields.includes(key);
    const value=(readOnly?scheduleValues[key]:values[key])??'';
    let options:[string,string][]|null=null;
    if(kind==='result'||kind==='collaboration'||kind==='fax') options=(kind==='result'?resultOptions:kind==='fax'?['','◯','ｴﾙｶﾞﾅ']:collaborationOptions).map(v=>[v,v||'—']);
    if(options&&!options.some(([v])=>v===value)) options=[[value,boardValueLabel(key,value)||'選択してください'],...options];
    return <CellFragment key={key} customer={key==='customerContact'?row:null}><td className={cell}>
      {readOnly?<span className="block break-words py-1.5 text-xs" title={boardValueLabel(key,value)||"スケジュールに未登録"}>{boardValueLabel(key,value)||"—"}</span>:options?<select aria-label={`${row.ownerName}・${row.customerName}の${label}`} value={value} onChange={event=>set(key,event.target.value)} onBlur={()=>void autosave.flush()} className={input}>{options.map(([v,text])=><option key={v} value={v}>{text}</option>)}</select>:<input aria-label={`${row.ownerName}・${row.customerName}の${label}`} type={kind==='time'?'time':kind==='number'?'number':'text'} step={kind==='number'?'0.01':undefined} maxLength={kind==='text'?200:undefined} value={value} onInput={kind==='time'?event=>set(key,event.currentTarget.value):undefined} onChange={event=>set(key,event.target.value)} onBlur={()=>void autosave.flush()} className={input}/>}
    </td></CellFragment>;
  })}</tr>{status.kind==='error'&&<tr><td colSpan={20} className="border-b border-red-200 bg-red-50 px-3 py-2"><div role="alert" className="sticky left-3 flex w-fit max-w-full flex-wrap items-center gap-3 text-xs text-red-700"><span>{row.ownerName}・{row.customerName}：{status.message}</span><button type="button" onClick={()=>void autosave.flush()} className="rounded border border-red-300 bg-white px-3 py-1 font-bold">再試行</button></div></td></tr>}</>;
}

function CellFragment({customer,children}:{customer:ActionPlanRow|null;children:React.ReactNode}) {
  return <>{customer&&<td className="border-b border-r border-slate-100 px-1.5 py-2 align-top font-bold">{customer.customerId?<a href={`/customers/${customer.customerId}`} title={customer.customerName} className="block break-words text-amber-900 underline decoration-amber-200 underline-offset-4">{customer.customerName}</a>:customer.customerName}</td>}{children}</>;
}
