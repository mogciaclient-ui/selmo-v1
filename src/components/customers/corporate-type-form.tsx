"use client";

import { useActionState, useId } from 'react';
import { corporateTypes } from '@/domain/customers/corporate-types';
import { updateCorporateType, type CorporateTypeState } from '@/app/customers/corporate-type-action';

export function CorporateTypeForm({ customerId, currentValue }: { customerId: string; currentValue: string }) {
  const id = useId();
  const [state, action, pending] = useActionState(updateCorporateType, {} as CorporateTypeState);
  return <form action={action} className="space-y-2">
    <input type="hidden" name="customerId" value={customerId}/>
    <div className="flex flex-wrap items-center gap-3">
      <label htmlFor={id} className="text-sm font-semibold text-slate-500">法人区分</label>
      <select key={currentValue} id={id} name="corporateType" defaultValue={currentValue} disabled={pending} className="h-10 max-w-full rounded-lg border border-slate-200 bg-white px-3 text-sm">
        <option value="">未登録</option>
        {corporateTypes.map(value => <option key={value}>{value}</option>)}
      </select>
      <button type="submit" disabled={pending} className="rounded-lg bg-[#f2c94c] px-4 py-2 text-sm font-bold disabled:opacity-50">{pending ? '保存中…' : '保存'}</button>
    </div>
    {state.message && <p role={state.success ? 'status' : 'alert'} className={`text-xs ${state.success ? 'text-emerald-700' : 'text-red-700'}`}>{state.message}</p>}
  </form>;
}
