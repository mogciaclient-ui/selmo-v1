import {NavigationLink as Link} from '@/components/layout/navigation-link';
import { signOut } from '@/app/auth/actions';
import { getRoleLabels } from '@/lib/auth/roles';
import type { AuthContext } from '@/lib/auth/types';
import type { AxcelAccess } from '@/lib/axcel/access';
import { WorkspaceProvider } from '@/components/workspace-provider';
import { WorkspaceBanner } from '@/components/workspace-banner';
import { DevelopmentRoleForm } from '@/components/layout/development-role-form';
import {authRoles} from '@/lib/auth/roles';
export function AxcelShell({user,access,active,children}:{user:AuthContext;access:AxcelAccess;active:string;children:React.ReactNode}){
 const links=[['/axcel/actions','行動管理'],['/axcel/customers','顧客管理'],['/axcel/summary','集計']];
 return <WorkspaceProvider workspace="axcel"><div className="min-h-screen bg-slate-50 text-slate-900"><WorkspaceBanner canSwitch={user.role==='organization_admin'}/><header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur"><div className="mx-auto flex max-w-[1600px] flex-wrap items-center justify-between gap-3 px-4 py-4 md:px-8"><Link href="/axcel" className="text-xl font-black tracking-widest text-teal-800">AXCEL<span className="ml-2 text-[10px] font-semibold tracking-normal text-slate-400">顧客と活動をつなぐ</span></Link><div className="flex items-center gap-4 text-xs"><div><p className="font-bold">{user.displayName}</p><p className="mt-1 text-slate-500">{getRoleLabels('axcel')[user.role]}</p></div>{user.role==='organization_admin'&&<Link href="/axcel/users" className="text-slate-500">ユーザー管理</Link>}{access.calendar&&<Link href="/axcel/settings" className="text-slate-500">設定</Link>}<form action={signOut}><button className="text-slate-500">ログアウト</button></form></div><nav className="flex w-full gap-1">{links.map(([href,label])=><Link key={href} href={href} aria-current={active===href?'page':undefined} className={`rounded-xl px-5 py-2.5 text-sm font-bold ${active===href?'bg-teal-800 text-white':'text-slate-500 hover:bg-slate-100'}`}>{label}</Link>)}</nav></div></header>
 {user.canSwitchRole&&<DevelopmentRoleForm className="flex flex-wrap items-center gap-2 border-b border-amber-200 bg-amber-50 px-5 py-2 text-xs" buttonClassName="rounded bg-slate-900 px-3 py-1.5 text-white"><label htmlFor="development-role">開発用ロール</label><select id="development-role" name="role" defaultValue={user.role}>{authRoles.map(role=><option key={role} value={role}>{getRoleLabels('axcel')[role]}</option>)}</select></DevelopmentRoleForm>}
 {access.demo&&<div className="border-b border-teal-200 bg-teal-50 px-5 py-3 text-xs leading-6 text-teal-900">納品前のデモ運用中です。登録済みのAXCELアカウントは、社外のPCからも詳細画面・入力・集計を利用できます。入力した内容は保存されます。スマートフォンは訪問用の表示です。</div>}
 {!access.full&&<div className="border-b border-amber-200 bg-amber-50 px-5 py-3 text-xs leading-6 text-amber-900">訪問用の表示です。顧客名・住所・訪問相手・前回の活動内容と宿題を確認できます。契約・金額などの詳細は社内ネットワークのPCで確認してください。{!access.configured&&!access.demo&&' 社内ネットワークの接続設定は確認中です。'}</div>}
 <main className="mx-auto max-w-[1600px] space-y-6 p-4 pb-20 md:p-8">{children}</main></div></WorkspaceProvider>;
}
export function PageTitle({eyebrow,title,description,children}:{eyebrow:string;title:string;description:string;children?:React.ReactNode}){return <div className="flex flex-wrap items-end justify-between gap-4"><div><p className="text-[10px] font-bold uppercase tracking-[0.2em] text-teal-700">{eyebrow}</p><h1 className="mt-2 text-2xl font-black tracking-tight md:text-3xl">{title}</h1><p className="mt-2 text-sm leading-6 text-slate-500">{description}</p></div>{children}</div>;}
export const card='rounded-2xl border border-slate-200 bg-white p-5 shadow-sm md:p-6';
export const control='mt-1.5 min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-normal text-slate-900 outline-none focus:border-teal-700 focus:ring-2 focus:ring-teal-100';
