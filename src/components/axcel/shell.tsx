import { getRoleLabels } from '@/lib/auth/roles';
import type { AuthContext } from '@/lib/auth/types';
import type { AxcelAccess } from '@/lib/axcel/access';
import { WorkspaceProvider } from '@/components/workspace-provider';
import {WorkspaceHeader} from '@/components/layout/workspace-header';
import {ClipboardList,Building2,ChartNoAxesCombined,Settings,Users} from 'lucide-react';
import { DevelopmentRoleForm } from '@/components/layout/development-role-form';
import {authRoles} from '@/lib/auth/roles';
export function AxcelShell({user,access,active,children}:{user:AuthContext;access:AxcelAccess;active:string;children:React.ReactNode}){
 const links=[{href:'/axcel/actions',label:'行動管理',icon:ClipboardList},{href:'/axcel/customers',label:'顧客管理',icon:Building2},{href:'/axcel/summary',label:'集計',icon:ChartNoAxesCombined},...(access.calendar?[{href:'/axcel/settings',label:'設定',icon:Settings}]:[]),...(user.role==='organization_admin'?[{href:'/axcel/users',label:'ユーザー管理',icon:Users}]:[])];
 return <WorkspaceProvider workspace="axcel"><div className="min-h-screen bg-[#f4f6f8] text-[#18212f]"><WorkspaceHeader workspace="axcel" active={active} items={links} displayName={user.displayName} description={getRoleLabels('axcel')[user.role]} canSwitch={user.canSwitchWorkspace??(user.role==='organization_admin')} workspaceTabs={user.canSwitchWorkspace===true&&user.role!=='organization_admin'}/>
 {user.canSwitchRole&&<DevelopmentRoleForm className="flex flex-wrap items-center gap-2 border-b border-amber-200 bg-amber-50 px-5 py-2 text-xs" buttonClassName="rounded bg-slate-900 px-3 py-1.5 text-white"><label htmlFor="development-role">開発用ロール</label><select id="development-role" name="role" defaultValue={user.role}>{authRoles.map(role=><option key={role} value={role}>{getRoleLabels('axcel')[role]}</option>)}</select></DevelopmentRoleForm>}
 <main className="mx-auto max-w-[1600px] space-y-6 px-4 pt-6 pb-24 md:px-6 md:pt-8 lg:px-8">
 {(access.demo||!access.full)&&<details className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs leading-6 text-amber-900"><summary className="cursor-pointer font-semibold">{access.demo&&'納品前のデモ運用中です。入力した内容は保存されます。'}{!access.full&&'訪問用の表示です。'}</summary>{access.demo&&<p className="mt-2">登録済みのAXCELアカウントは、社外のPCからも詳細画面・入力・集計を利用できます。スマートフォンは訪問用の表示です。</p>}{!access.full&&<p className="mt-2">顧客名・住所・訪問相手・前回の活動内容と宿題を確認できます。契約・金額などの詳細は{access.demo?'PC':'社内ネットワークのPC'}で確認してください。{!access.configured&&!access.demo&&' 社内ネットワークの接続設定は確認中です。'}</p>}</details>}
 {children}</main></div></WorkspaceProvider>;
}
export function PageTitle({eyebrow,title,description,children}:{eyebrow:string;title:string;description:string;children?:React.ReactNode}){return <div data-page-title className="flex flex-wrap items-end justify-between gap-4"><div><p className="text-xs font-semibold text-amber-800">{eyebrow}</p><h1 className="mt-1 text-xl font-semibold tracking-tight sm:text-2xl">{title}</h1><p className="mt-2 text-sm leading-6 text-slate-500">{description}</p></div>{children}</div>;}
export const card='rounded-2xl border border-slate-200 bg-white p-5 shadow-[0_1px_3px_rgba(15,23,42,0.04)] md:p-6';
export const control='mt-1.5 min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-normal text-slate-900 outline-none focus:border-amber-500 focus:ring-2 focus:ring-amber-100';
