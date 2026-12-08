import { notFound } from "next/navigation";

export default function ManualsPage() {
  notFound();
}

/* AI分析用マニュアルは一時非表示。再開時に以下を復元する。
import { NavigationLink as Link } from '@/components/layout/navigation-link';
import { redirect } from 'next/navigation';
import { requireAuth } from '@/lib/auth/require-auth';
import { AppShell } from '@/components/layout/app-shell';
import { ManualForm } from '@/components/manuals/manual-form';
export default async function ManualsPage(){const c=await requireAuth();if(c.role==='sales_rep')redirect('/analysis');let deps=c.db.from('departments').select('id,name').eq('organization_id',c.organizationId).not("name", "ilike", "%axcel%").order('name');let manuals=c.db.from('sales_manuals').select('id,title,content,department_id,active').eq('organization_id',c.organizationId).order('updated_at',{ascending:false});if(c.role!=='organization_admin'){deps=deps.in('id',c.departmentIds);manuals=c.departmentIds.length?manuals.or(`department_id.is.null,department_id.in.(${c.departmentIds.join(',')})`):manuals.is('department_id',null);}const [d,m]=await Promise.all([deps,manuals]);if(d.error||m.error)throw new Error('マニュアルを取得できませんでした。');return <AppShell active="/manuals" displayName={c.displayName} department={c.departmentName}><main className="mx-auto max-w-[1200px] space-y-5 p-4 pb-28 md:p-8"><Link href="/analysis" className="text-sm text-slate-500">日報・データ分析へ</Link><h1 className="text-2xl font-bold">AI分析用 営業マニュアル</h1><p className="text-sm text-slate-500">全社共通と、活動の所属部署に適用する有効なマニュアルを、次回の商談分析・再分析から参照します。登録済みの分析結果は自動で書き換えません。</p><section className="rounded-2xl border bg-white p-5"><h2 className="mb-4 text-lg font-bold">マニュアルを追加</h2><ManualForm departments={d.data??[]} allowGlobal={c.role==='organization_admin'}/></section>{m.data?.map(manual=><details key={manual.id} className="rounded-2xl border bg-white p-5"><summary className="cursor-pointer text-sm font-bold">{manual.title} ／ {manual.active?'使用中':'無効'}</summary><div className="mt-4"><ManualForm departments={d.data??[]} allowGlobal={c.role==='organization_admin'||manual.department_id===null} manual={manual} canEdit={c.role==='organization_admin'||Boolean(manual.department_id&&c.departmentIds.includes(manual.department_id))}/></div></details>)}</main></AppShell>;}

*/
