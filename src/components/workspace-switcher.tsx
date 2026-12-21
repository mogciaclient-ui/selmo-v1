'use client';
import Link from 'next/link';
import {useWorkspace} from './workspace-provider';
export function WorkspaceSwitcher({canSwitch}:{canSwitch:boolean}){
 const workspace=useWorkspace();
 if(!canSwitch)return <span className="inline-flex shrink-0 items-center rounded-md border border-amber-200 bg-amber-50 px-2 py-1 text-[10px] font-semibold tracking-wide text-amber-900">{workspace==='axcel'?'AXCEL':'SALES'}</span>;
 return <nav aria-label="部門切り替え" className="inline-flex shrink-0 rounded-lg border border-slate-200 bg-slate-50 p-0.5 text-[10px] font-semibold">{(['sales','axcel'] as const).map(scope=><Link key={scope} prefetch={false} href={'/'+scope} aria-current={workspace===scope?'page':undefined} className={`inline-flex min-h-9 items-center rounded-md px-2 ${workspace===scope?'bg-[#f2c94c] text-slate-900 shadow-sm':'text-slate-500 hover:bg-white hover:text-slate-900'}`}>{scope.toUpperCase()}</Link>)}</nav>;
}
