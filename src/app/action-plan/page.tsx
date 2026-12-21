import { workspacePath } from "@/lib/workspace/paths";
import {redirect} from 'next/navigation';
import {AppShell} from '@/components/layout/app-shell';
import {requireAuth} from '@/lib/auth/require-auth';
import {tokyoDate} from '@/domain/schedules/rules';
import {getActionPlan} from '@/infrastructure/supabase/action-plan-repository';
import {ActionPlanTable} from '@/components/action-plan/action-plan-table';
export default async function ActionPlanPage({searchParams}:{searchParams:Promise<Record<string,string|string[]|undefined>>}) {
  const query=await searchParams;
  const context=await requireAuth();
  if(Object.hasOwn(query,'date')) redirect(workspacePath(context.workspace, '/action-plan'));
  const date=tokyoDate(new Date());
  const result=await getActionPlan(context,date).then(rows=>({rows,error:''})).catch(()=>({rows:[],error:'行動予定表を取得できませんでした。再読み込みしてください。'}));

  return <AppShell active="/action-plan" displayName={context.displayName} department={context.departmentName}>
    <header className="border-b border-slate-200 bg-white px-5 py-6 md:px-8"><div className="flex flex-wrap items-center justify-between gap-4"><div><p className="text-xs font-bold tracking-widest text-amber-800">DAILY SCHEDULE</p><h1 className="mt-1 text-2xl font-bold">行動予定表</h1><p className="mt-2 text-sm text-slate-500">全員の予定と結果を一覧で確認・編集できます。</p></div><a href={`/api/action-plan/export?date=${date}`} className="rounded-lg border border-amber-300 bg-amber-50 px-4 py-2 text-sm font-bold">CSV書き出し</a></div></header>
    <div className="space-y-4 p-4 pb-24 md:p-6">
    {result.error?<p role="alert" className="rounded-lg bg-red-50 p-4 text-sm text-red-700">{result.error}</p>:<ActionPlanTable key={date} rows={result.rows}/>}
    </div>
  </AppShell>;
}
