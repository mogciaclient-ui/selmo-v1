import Form from 'next/form';
import {axcelUser,accessFor} from '@/lib/axcel/access';
import {getSettings} from '@/lib/axcel/repository';
import {notFound} from 'next/navigation';
import {AxcelShell,PageTitle,card,control} from '@/components/axcel/shell';
import {SettingsForm,HolidayForm} from '@/components/axcel/forms';
import {calendarMonth,holidayCoverage} from '@/domain/axcel/business-calendar';
import {closingMonth,tokyoDay} from '@/domain/axcel/rules';
export default async function SettingsPage({searchParams}:{searchParams:Promise<{month?:string}>}){
 const user=await axcelUser(),settings=await getSettings(user),access=await accessFor(user,settings),q=await searchParams;if(!access.calendar)notFound();
 const month=/^20\d{2}-(0[1-9]|1[0-2])$/.test(q.month??'')?q.month!:closingMonth(tokyoDay(new Date())),calendar=calendarMonth(month,settings);
 return <AxcelShell user={user} access={access} active="/axcel/settings"><PageTitle eyebrow="SETTINGS" title="AXCELの運用設定" description="営業日は土日祝と特別休暇から自動計算します。Sales側には影響しません。"/>
 {access.full?<><section className={card}><h2 className="mb-4 text-lg font-bold">特別休暇の登録・修正</h2><HolidayForm holidays={settings.special_holidays}/></section><section className={card}><h2 className="text-lg font-bold">月度別の営業日カレンダー</h2><Form key={month} prefetch={false} action="/axcel/settings" className="my-4 flex items-end gap-3"><label className="text-xs font-bold">月度<input type="month" name="month" defaultValue={month} className={control}/></label><button className="rounded-lg bg-[#f2c94c] px-4 py-3 text-sm font-semibold text-slate-900 hover:bg-[#e9be3d]">表示</button></Form><p className="text-sm font-bold">{calendar.from} 〜 {calendar.to}：{calendar.days??'未設定'}営業日（{calendar.source==='manual'?'手動上書き':'自動計算'}）</p><p className="mt-2 text-xs text-slate-500">祝日データは{holidayCoverage.to}年まで確認済みです。以降は祝日データの更新または月度別の手入力が必要です。</p><ul className="mt-4 grid gap-2 text-xs sm:grid-cols-2 lg:grid-cols-3">{calendar.dates.filter(d=>!d.business).map(d=><li key={d.date}>{d.date}：{d.name}</li>)}</ul></section>{access.settings&&<section className={card}><h2 className="mb-4 text-lg font-bold">開発者用の接続・集計設定</h2><SettingsForm settings={settings} demo={access.demo}/></section>}</>:<p className={card}>設定の変更は社内ネットワークのPCから行ってください。</p>}
 {access.settings&&<section className={card}><h2 className="text-lg font-bold">社内ネットワークの判定</h2><p className="mt-3 text-sm leading-7 text-slate-500">{access.demo?'現在はデモ運用のため、社外のPCからも顧客詳細と金額を確認できます。納品時にデモ運用を終了し、固定IP・VPN出口IPによる制限へ切り替えます。':'固定IP・VPN出口IPは納品・導入時に設定します。設定されるまでは顧客詳細と金額を社外へ返しません。'}</p><p className="mt-3 text-sm font-bold">接続設定：{access.configured?'登録あり':'導入時に設定'}</p></section>}</AxcelShell>;
}
