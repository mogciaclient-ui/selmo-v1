import type { summarizeReport } from '@/domain/reports/summary';
type Summary = ReturnType<typeof summarizeReport>;

export function ActivityTrendChart({ rows }: { rows: Summary['trend'] }) {
  const max = Math.max(5, ...rows.map(row => row.visits + row.online), ...rows.map(row => row.won));
  const ceiling = Math.ceil(max / 5) * 5;
  const width = 820, height = 260, left = 42, top = 26, plotHeight = 170, plotWidth = 750;
  const step = plotWidth / rows.length;
  const barWidth = Math.min(18, step / 3);
  return <>
    <div className="mb-4 flex flex-wrap gap-5 text-xs text-slate-600"><span className="flex items-center gap-2"><span className="size-2.5 rounded-sm bg-slate-700"/>訪問・オンライン</span><span className="flex items-center gap-2"><span className="size-2.5 rounded-sm bg-amber-400"/>受注報告</span></div>
    <div className="overflow-x-auto" dir="rtl"><svg direction="ltr" viewBox={`0 0 ${width} ${height}`} role="img" aria-label="締め月別の訪問・オンライン実績と受注報告数の棒グラフ" className="w-full min-w-[600px]">
      <title>締め月別の活動実績と受注報告</title>
      {[0, 1, 2, 3, 4, 5].map(index => { const y = top + plotHeight - index * plotHeight / 5; return <g key={index}><line x1={left} x2={left + plotWidth} y1={y} y2={y} stroke="#e2e8f0" strokeDasharray="3 4"/><text x={left - 10} y={y + 4} textAnchor="end" fontSize={11} fill="#64748b">{ceiling * index / 5}</text></g>; })}
      {rows.map((row, index) => { const total = row.visits + row.online, x = left + step * index + step / 2; return <g key={row.month}>
        <rect x={x - barWidth - 1} y={top + plotHeight - total / ceiling * plotHeight} width={barWidth} height={total / ceiling * plotHeight} rx={3} fill="#334155"><title>{`${row.month} 活動実績 ${total}件`}</title></rect>
        <rect x={x + 1} y={top + plotHeight - row.won / ceiling * plotHeight} width={barWidth} height={row.won / ceiling * plotHeight} rx={3} fill="#fbbf24"><title>{`${row.month} 受注報告 ${row.won}件`}</title></rect>
        <text x={x} y={top + plotHeight + 22} textAnchor="middle" fontSize={11} fill="#64748b">{row.month.slice(2).replace('-', '/')}</text>
        <text x={x - barWidth / 2 - 1} y={top + plotHeight - total / ceiling * plotHeight - 7} textAnchor="middle" fontSize={10} fill="#334155">{total || ''}</text>
      </g>; })}
      <text x={left} y={height - 9} fontSize={11} fill="#94a3b8">単位：件 ／ 各月20日締め</text>
    </svg></div>
    <p className="mt-1 text-[11px] text-slate-400 sm:hidden">横にスクロールすると、過去の月を確認できます。</p>
  </>;
}

export function HorizontalBars({ rows, color = 'bg-slate-700', empty = 'この期間の登録データはありません。' }: { rows: Array<[string, number]>; color?: string; empty?: string }) {
  const max = Math.max(1, ...rows.map(([, value]) => value));
  if (!rows.length) return <div className="flex min-h-36 items-center justify-center rounded-xl border border-dashed border-slate-200 px-5 text-center text-sm text-slate-400">{empty}</div>;
  return <ul className="space-y-5">{rows.map(([label, value]) => <li key={label}><div className="mb-2 flex items-start justify-between gap-4 text-sm"><span className="min-w-0 text-slate-600">{label}</span><span className="shrink-0 font-bold tabular-nums text-slate-900">{value.toLocaleString('ja-JP')}<span className="ml-1 text-xs font-normal text-slate-400">件</span></span></div><div className="h-2.5 overflow-hidden rounded-full bg-slate-100"><div className={`h-full rounded-full ${color}`} style={{ width: `${value / max * 100}%` }}/></div></li>)}</ul>;
}
