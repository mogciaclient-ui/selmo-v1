'use client';
import Link from 'next/link';
import {useWorkspace} from './workspace-provider';
export function WorkspaceSwitcher({canSwitch,showTabs=false}:{canSwitch:boolean;showTabs?:boolean}){
 const workspace=useWorkspace();
 if(!canSwitch)return null;
 if(showTabs)return <nav aria-label="部門切り替え" className="inline-flex shrink-0 rounded-lg border border-slate-200 bg-slate-50 p-0.5 text-[10px] font-semibold">{(['sales','axcel'] as const).map(scope=><Link key={scope} prefetch={false} href={'/'+scope} aria-current={workspace===scope?'page':undefined} className={`inline-flex min-h-9 items-center rounded-md px-2 ${workspace===scope?'bg-[#f2c94c] text-slate-900 shadow-sm':'text-slate-500 hover:bg-white hover:text-slate-900'}`}>{scope.toUpperCase()}</Link>)}</nav>;
 return <details className="relative shrink-0 text-xs"><summary className="cursor-pointer rounded-lg px-2 py-2 font-semibold text-slate-500 hover:bg-slate-100">部門切り替え</summary><nav aria-label="部門切り替え" className="absolute left-0 top-full z-50 mt-2 grid min-w-36 gap-1 rounded-xl border border-slate-200 bg-white p-2 shadow-lg">{(['sales','axcel'] as const).map(scope=><Link key={scope} prefetch={false} href={'/'+scope} aria-current={workspace===scope?'page':undefined} className={`inline-flex min-h-10 items-center rounded-lg px-3 font-semibold ${workspace===scope?'bg-amber-50 text-amber-900':'text-slate-600 hover:bg-slate-50'}`}>{scope.toUpperCase()}</Link>)}</nav></details>;
}
