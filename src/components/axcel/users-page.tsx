import {departmentOptions} from '@/lib/workspace/department-options';
import {getRoleLabels} from '@/lib/auth/roles';
import type {AuthContext} from '@/lib/auth/types';
import {loadAxcelUsers} from '@/lib/axcel/user-list';
import {accessFor} from '@/lib/axcel/access';
import {UserDialog} from '@/components/users/user-dialog';
import {UserStatusButton} from '@/components/users/user-status-button';
import {AxcelShell,PageTitle,card} from './shell';
export async function AxcelUsersPage({user}:{user:AuthContext}){
 const [{settings,rows},departments]=await Promise.all([loadAxcelUsers(user),departmentOptions(user)]);
 if(departments.error)throw new Error('部門を取得できませんでした。',{cause:departments.error});
 const access=await accessFor(user,settings),labels=getRoleLabels('axcel');
 return <AxcelShell user={user} access={access} active="/axcel/users"><PageTitle eyebrow="USERS" title="ユーザー管理" description="AXCEL所属の利用者と、AXCEL管理を兼任する利用者を確認できます。"><UserDialog departments={departments.data??[]}/></PageTitle><section className={card}><p className="text-sm leading-7 text-slate-600">兼任管理者は本来の所属を表示しています。兼任者の利用停止・再有効化は、AXCELの画面からは行えません。</p></section><section className="overflow-hidden rounded-2xl border border-slate-200 bg-white"><div role="region" aria-label="AXCELユーザー一覧" tabIndex={0} className="overflow-x-auto"><table className="w-full min-w-[960px] text-left text-sm"><thead className="bg-slate-100 text-xs text-slate-500"><tr>{['氏名','メールアドレス','本来の所属・兼任','AXCELの権限','利用状態','操作'].map(label=><th key={label} scope="col" className="whitespace-nowrap px-4 py-3 font-semibold">{label}</th>)}</tr></thead><tbody>{rows.map(row=><tr key={row.id} data-user-id={row.id} data-guest={row.guest?'true':'false'} className="border-t border-slate-100"><th scope="row" className="whitespace-nowrap p-4 font-semibold">{row.name}</th><td className="p-4 text-slate-500">{row.email}</td><td className="min-w-[240px] p-4 leading-6 text-slate-600">{row.department}</td><td className="whitespace-nowrap p-4 text-slate-600">{labels[row.role]}</td><td className="p-4"><span className={`whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-semibold ${row.status==='active'?'bg-emerald-50 text-emerald-700':'bg-slate-100 text-slate-500'}`}>{row.status==='active'?'利用中':'停止中'}</span></td><td className="p-4">{row.guest?<span className="block min-w-40 text-xs leading-6 text-slate-500">兼任者はAXCEL画面から利用停止できません</span>:row.canChangeStatus?<UserStatusButton id={row.id} status={row.status}/>:<span className="text-xs text-amber-700">初回ログイン待ち</span>}</td></tr>)}</tbody></table></div>{!rows.length&&<p className="p-8 text-center text-slate-500">表示するユーザーはいません。</p>}</section></AxcelShell>;
}
