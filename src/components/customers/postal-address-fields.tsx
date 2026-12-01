"use client";

import { useEffect, useRef, useState } from 'react';
import { formatPostalCode, postalDigits } from '@/domain/customers/postal-code';

type Address = { prefecture: string; address: string };
const input = 'mt-1.5 h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm font-normal outline-none focus:border-amber-500';

export function PostalAddressFields({ addressName = 'address', prefectures }: { addressName?: string; prefectures?: string[] }) {
  const [postalCode, setPostalCode] = useState('');
  const [prefecture, setPrefecture] = useState('');
  const [address, setAddress] = useState('');
  const [choices, setChoices] = useState<Address[]>([]);
  const [message, setMessage] = useState('');
  const [retry, setRetry] = useState(0);
  const edits = useRef(0);
  const code = postalDigits(postalCode);
  useEffect(() => {
    if (code.length !== 7) return;
    const controller = new AbortController();
    const revision = edits.current;
    const timer = setTimeout(async () => {
      try {
        const response = await fetch(`/api/postal-code?code=${code}`, { signal: controller.signal });
        const body = await response.json();
        if (!response.ok) throw new Error(body.message || '住所を取得できませんでした。');
        if (controller.signal.aborted) return;
        const results: Address[] = body.addresses;
        if (!results.length) { setMessage('該当する住所がありません。郵便番号を確認するか、住所を直接入力してください。'); return; }
        if (edits.current !== revision) { setMessage('住所を編集中のため自動入力を見送りました。再検索で反映できます。'); return; }
        if (results.length === 1) {
          setPrefecture(results[0].prefecture); setAddress(results[0].address);
          setMessage('住所を自動入力しました。番地・建物名を追記してください。');
        } else { setChoices(results); setMessage('該当する住所を選択してください。'); }
      } catch (error) {
        if (!controller.signal.aborted) setMessage(error instanceof Error ? error.message : '住所を取得できませんでした。住所は直接入力できます。');
      }
    }, 350);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [code, retry]);
  return <>
    <div><label className="text-xs font-bold text-slate-600">郵便番号<input name="postalCode" autoComplete="postal-code" inputMode="numeric" placeholder="123-4567" pattern="[0-9]{3}-[0-9]{4}" maxLength={8} value={postalCode} onChange={event => { setPostalCode(formatPostalCode(event.target.value)); setChoices([]); setMessage(''); }} className={input}/></label><button type="button" disabled={code.length !== 7} onClick={() => { setChoices([]); setMessage('住所を検索しています…'); setRetry(value => value + 1); }} className="mt-1 text-xs font-semibold text-amber-800 disabled:opacity-40">住所を再検索</button></div>
    <label className="text-xs font-bold text-slate-600">都道府県{prefectures ? <select name="prefecture" value={prefecture} onChange={event => { edits.current++; setPrefecture(event.target.value); }} className={input}><option value="">選択してください</option>{prefectures.map(name => <option key={name}>{name}</option>)}</select> : <input name="prefecture" value={prefecture} onChange={event => { edits.current++; setPrefecture(event.target.value); }} className={input}/>}</label>
    <label className="text-xs font-bold text-slate-600">{addressName === 'address1' ? '住所1［市区町村・番地等］' : '住所'}<input name={addressName} value={address} onChange={event => { edits.current++; setAddress(event.target.value); }} className={input}/></label>
    {message && <p role="status" className="text-xs text-slate-600 sm:col-span-2 lg:col-span-3">{message}</p>}
    {choices.length > 1 && <label className="text-xs font-bold text-slate-600 sm:col-span-2 lg:col-span-3">住所候補<select defaultValue="" className={input} onChange={event => { const selected = choices[Number(event.target.value)]; if (!selected) return; edits.current++; setPrefecture(selected.prefecture); setAddress(selected.address); setChoices([]); setMessage('住所を入力しました。番地・建物名を追記してください。'); }}><option value="" disabled>住所を選択してください</option>{choices.map((item, index) => <option key={index} value={index}>{item.prefecture}{item.address}</option>)}</select></label>}
  </>;
}
