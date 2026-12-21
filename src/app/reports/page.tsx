import { workspacePath } from "@/lib/workspace/paths";
import type { ReactNode } from 'react';
import { redirect } from 'next/navigation';
import { ArrowDownRight, ArrowUpRight, BarChart3, CalendarRange, CircleDashed, FileChartColumn, Layers3, UsersRound } from 'lucide-react';
import { AppShell } from '@/components/layout/app-shell';
import { ReportFilters } from '@/components/reports/report-filters';
import { ActivityTrendChart, HorizontalBars } from '@/components/reports/report-charts';
import { requireAuth } from '@/lib/auth/require-auth';
import { getViewMode } from '@/lib/auth/get-view-mode';
import { reportPeriod, summarizeReport, type ReportQuery } from '@/domain/reports/summary';
import { findReportActivities } from '@/infrastructure/supabase/report-repository';

export default async function ReportsPage({ searchParams }: { searchParams: Promise<ReportQuery> }) {
  const [context, query] = await Promise.all([requireAuth(), searchParams]);
  if (await getViewMode(context) !== 'manager') redirect(workspacePath(context.workspace, '/'));
  const today = new Date().toLocaleDateString('sv-SE', { timeZone: 'Asia/Tokyo' });
  const period = reportPeriod(query, today);
  const activities = await findReportActivities(context, period.trendStart, period.endExclusive);
  const summary = summarizeReport(activities, period);
  const total = summary.total.visits + summary.total.online;
  return <AppShell active="/reports" displayName={context.displayName} department={context.departmentName}>
    <main className="mx-auto max-w-[1480px] space-y-6 p-4 pb-16 md:p-6 lg:p-8">
      <header className="relative overflow-hidden rounded-[24px] bg-slate-900 p-6 text-white md:p-8">
        <div className="absolute -right-14 -top-20 size-72 rounded-full border-[40px] border-white/[0.03]" aria-hidden="true"/>
        <div className="relative flex flex-wrap items-start justify-between gap-6"><div><p className="text-[10px] font-bold tracking-[0.3em] text-amber-300">SALES ACTIVITY REPORT</p><h1 className="mt-3 text-2xl font-bold tracking-tight md:text-3xl">{period.label}</h1><p className="mt-3 text-sm leading-6 text-slate-300">活動の記録から、チームの動きと成果を振り返る。</p></div><div className="rounded-2xl border border-white/10 bg-white/5 px-4 py-3"><p className="text-[10px] font-bold tracking-widest text-slate-400">集計対象期間</p><p className="mt-2 flex items-center gap-2 text-sm font-semibold"><CalendarRange size={16} className="text-amber-300"/>{period.start.replaceAll('-', '/')} 〜 {period.end.replaceAll('-', '/')}</p><p className="mt-2 text-xs text-slate-400">{context.role === 'organization_admin' ? '全社の活動実績' : '所属部門の活動実績'}</p></div></div>
      </header>
      <ReportFilters key={`${period.mode}-${period.year}-${period.month}`} mode={period.mode} year={period.year} month={period.month} currentYear={Number(today.slice(0, 4))}/>
      <div className="flex flex-wrap gap-x-5 gap-y-2 border-b border-slate-200 pb-3 text-xs font-bold text-slate-500">{[['summary', 'サマリー'], ['trend', '月別推移'], ['members', '担当者別'], ['attributes', '顧客属性'], ['axcel', 'AXCEL分析'], ['points', 'ポイント']].map(([id, label]) => <a key={id} href={`#report-${id}`} className="py-1 hover:text-amber-700">{label}</a>)}</div>
      <section id="report-summary" className="scroll-mt-24"><div className="mb-4 flex items-center justify-between gap-3"><h2 className="text-lg font-bold text-slate-900">活動サマリー</h2><span className="rounded-full bg-white px-3 py-1 text-[11px] font-semibold text-slate-500 ring-1 ring-slate-200">登録済みの実績</span></div>
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">{[
          { label: '訪問実績', value: summary.total.visits, icon: UsersRound, detail: '訪問として登録された実績' },
          { label: 'オンライン実績', value: summary.total.online, icon: FileChartColumn, detail: 'オンラインでの活動実績' },
          { label: '受注報告', value: summary.total.won, icon: ArrowUpRight, detail: 'ステータスが「受注」の報告' },
          { label: '失注報告', value: summary.total.lost, icon: ArrowDownRight, detail: 'ステータスが「失注」の報告' },
        ].map(({ label, value, icon: Icon, detail }) => <article key={label} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"><div className="flex items-center justify-between"><h3 className="text-xs font-bold text-slate-500">{label}</h3><Icon size={17} className="text-slate-400"/></div><p className="mt-5 text-3xl font-bold tabular-nums tracking-tight text-slate-900">{value.toLocaleString('ja-JP')}<span className="ml-1.5 text-xs font-medium text-slate-400">件</span></p><p className="mt-3 text-[11px] leading-5 text-slate-400">{detail}</p></article>)}
          <article className="rounded-2xl border border-dashed border-amber-300 bg-amber-50 p-5"><div className="flex items-center justify-between"><h3 className="text-xs font-bold text-amber-900">活動ポイント</h3><CircleDashed size={17} className="text-amber-600"/></div><p className="mt-5 text-2xl font-bold text-amber-900">算定待ち</p><p className="mt-3 text-[11px] leading-5 text-amber-800/75">ポイント式の確定後に反映します。</p></article>
        </div>
        <p className="mt-3 text-xs leading-6 text-slate-500">集計は訪問・オンラインの完了実績のみ。予定・下書き・中止は含みません。受注／失注は活動報告の件数で、同じ案件の複数報告は別々に数えます。</p>
        {!total && <p className="mt-4 rounded-xl border border-slate-200 bg-white p-4 text-sm text-slate-500">この期間の訪問・オンライン実績はまだ登録されていません。期間を変更すると、別の月・年の記録を確認できます。</p>}
      </section>
      <Panel id="trend" title={period.mode === 'month' ? '活動実績の13か月推移' : '活動実績の月別推移'} subtitle="活動量と受注報告を、締め月ごとに比較します。" icon={<BarChart3 size={18}/>}><ActivityTrendChart rows={summary.trend}/><details className="mt-2 text-xs text-slate-500"><summary className="cursor-pointer font-semibold">グラフの数値を表で確認</summary><div className="mt-3 overflow-x-auto"><table className="w-full min-w-[480px] text-left"><thead><tr>{['締め月', '訪問', 'オンライン', '受注報告', '失注報告'].map(label => <th key={label} className="border-b p-2 font-semibold">{label}</th>)}</tr></thead><tbody>{summary.trend.map(row => <tr key={row.month}>{[row.month, row.visits, row.online, row.won, row.lost].map((value, index) => <td key={index} className="border-b border-slate-100 p-2 tabular-nums">{value}</td>)}</tr>)}</tbody></table></div></details></Panel>
      <div className="grid gap-6 xl:grid-cols-[1.2fr_1fr]">
        <Panel id="members" title="担当者別サマリー" subtitle="活動件数の多い順に表示。ポイントの順位付けは行いません。" icon={<UsersRound size={18}/>}><div className="overflow-x-auto"><table className="w-full min-w-[520px] text-left text-sm"><thead><tr className="text-[11px] text-slate-400">{['担当者', '訪問', 'オンライン', '受注', '失注', 'ポイント'].map(label => <th key={label} className="border-b border-slate-200 px-2 py-3 font-semibold">{label}</th>)}</tr></thead><tbody>{summary.members.map(member => <tr key={member.id} className="border-b border-slate-100 last:border-0"><td className="px-2 py-4 font-semibold text-slate-700">{member.name}</td>{[member.visits, member.online, member.won, member.lost].map((value, index) => <td key={index} className="px-2 py-4 tabular-nums text-slate-600">{value}</td>)}<td className="px-2 py-4 text-xs text-slate-400">未算定</td></tr>)}{!summary.members.length && <tr><td colSpan={6} className="py-12 text-center text-sm text-slate-400">対象期間の活動実績はありません。</td></tr>}</tbody></table></div></Panel>
        <Panel id="attributes" title="顧客属性別の活動内訳" subtitle="訪問・オンラインの合計。属性が未入力の記録は「未分類」です。" icon={<Layers3 size={18}/>}><HorizontalBars rows={summary.attributes.map(row => [row.name, row.visits + row.online])}/></Panel>
      </div>
      <Panel id="axcel" title="AXCEL分析" subtitle="活動詳細に保存された理由の内訳です。AXCELの成約件数や提案率を示すものではありません。" icon={<FileChartColumn size={18}/>}><div className="grid gap-8 lg:grid-cols-2"><div><h3 className="mb-5 text-sm font-bold text-slate-700">AXCEL受注理由の登録内訳</h3><HorizontalBars rows={summary.orderReasons} color="bg-amber-400" empty="AXCEL受注理由の登録はまだありません。"/></div><div><h3 className="mb-5 text-sm font-bold text-slate-700">AXCEL失注内容の登録内訳</h3><HorizontalBars rows={summary.lossReasons} empty="AXCEL失注内容の登録はまだありません。"/></div></div><div className="mt-6 rounded-xl bg-slate-50 px-4 py-3 text-xs leading-6 text-slate-500">商談数・AXCEL提案数・成約率・商材別の同時提案率は、対象データと集計条件の確定後に追加します。</div></Panel>
      <section id="report-points" className="scroll-mt-24 rounded-2xl border border-dashed border-amber-300 bg-amber-50/70 p-6"><p className="text-[10px] font-bold tracking-[0.2em] text-amber-700">COMING NEXT</p><h2 className="mt-2 text-lg font-bold text-amber-950">ポイント集計は、算定ルール確定後に。</h2><p className="mt-3 max-w-3xl text-sm leading-7 text-amber-900/75">活動ごとの配点、対象となる活動、集計期間の扱いが決まり次第、合計ポイント・担当者別ポイント・月別推移を追加できる構成です。現段階では仮の配点や評価を表示していません。</p></section>
      <footer className="text-[11px] leading-6 text-slate-400">本画面は定例会レポートの土台です。資料内の過去数値は取り込まず、システムに登録された活動を表示しています。資料と同じ集計結果を得るには、商談・受注の定義、AXCEL提案判定、稼働日などの条件確認が必要です。</footer>
    </main>
  </AppShell>;
}
function Panel({ id, title, subtitle, icon, children }: { id: string; title: string; subtitle: string; icon: ReactNode; children: ReactNode }) {
  return <section id={`report-${id}`} className="min-w-0 scroll-mt-24 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm md:p-6"><div className="mb-6"><h2 className="flex items-center gap-2 text-base font-bold text-slate-900"><span className="text-amber-700">{icon}</span>{title}</h2><p className="mt-2 text-xs leading-6 text-slate-500">{subtitle}</p></div>{children}</section>;
}
