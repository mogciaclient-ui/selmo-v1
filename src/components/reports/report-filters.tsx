"use client";
import Form from "@/components/workspace-form";
import { useState } from 'react';
import { Filter } from 'lucide-react';

export function ReportFilters({ mode, year, month, currentYear }: { mode: string; year: string; month: string; currentYear: number }) {
  const [selectedMode, setSelectedMode] = useState(mode);
  const years = Array.from(new Set([Number(year), ...Array.from({ length: currentYear - 2000 + 1 }, (_, index) => currentYear + 1 - index)])).sort((a, b) => b - a);
  const field = 'h-11 rounded-xl border border-slate-200 bg-white px-3 text-sm font-semibold text-slate-700';
  return <Form prefetch={false} action="/reports" className="flex flex-wrap items-end gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
    <label className="grid gap-1.5 text-xs font-bold text-slate-500">表示単位<select name="mode" value={selectedMode} onChange={event => setSelectedMode(event.target.value)} className={field}><option value="month">月別</option><option value="year">年別</option></select></label>
    <label className="grid gap-1.5 text-xs font-bold text-slate-500">年<select name="year" defaultValue={year} className={field}>{years.map(value => <option key={value} value={value}>{value}年</option>)}</select></label>
    {selectedMode === 'month' && <label className="grid gap-1.5 text-xs font-bold text-slate-500">締め月<select name="month" defaultValue={month} className={field}>{Array.from({ length: 12 }, (_, index) => { const value = String(index + 1).padStart(2, '0'); return <option key={value} value={value}>{index + 1}月</option>; })}</select></label>}
    <button type="submit" className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-[#f2c94c] px-5 text-sm font-bold text-slate-900"><Filter size={16}/>表示する</button>
    <p className="w-full text-xs leading-5 text-slate-500">各締め月は前月21日〜当月20日。年別は1月度〜12月度をまとめます。</p>
  </Form>;
}
