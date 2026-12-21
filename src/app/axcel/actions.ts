'use server';
import {withBusinessDayOverride} from '@/domain/axcel/business-calendar';
import {isIP} from 'node:net';
import {redirect} from 'next/navigation';
import {revalidatePath} from 'next/cache';
import {axcelUser,isDeveloper,isManager} from '@/lib/axcel/access';
import {loadAxcel,getSettings} from '@/lib/axcel/repository';
import {accessFor} from '@/lib/axcel/access';
import {actionFields,customerFields,editableFinance} from '@/domain/axcel/fields';
import {cleanValues,text} from '@/domain/axcel/rules';
export type SaveState={error?:string;success?:boolean;id?:string};
function input(form:FormData,kind:'action'|'customer'){return Object.fromEntries((kind==='action'?actionFields:customerFields).map(f=>[f.key,f.method==='複数選択'?form.getAll(f.key):form.get(f.key)]));}
function uuid(value:unknown,optional=false){if(optional&&!value)return null;if(typeof value!=='string'||!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value))throw new Error('対象が正しくありません。');return value;}
function version(form:FormData){const n=Number(form.get('version')||0);if(!Number.isSafeInteger(n)||n<0)throw new Error('更新情報が正しくありません。');return n;}
function refresh(){for(const p of ['/axcel','/axcel/actions','/axcel/customers','/axcel/summary'])revalidatePath(p);}
export async function saveCustomer(_:SaveState,form:FormData):Promise<SaveState>{
 const user=await axcelUser();let savedId='';try{
  const data=await loadAxcel(user);if(!data.access.full)throw new Error('顧客情報の登録・変更は社内ネットワークのPCから行ってください。');
  const id=uuid(form.get('id'),true);if(id&&!data.customers.some(c=>c.id===id))throw new Error('この顧客を変更する権限がありません。');
  const employee=uuid(form.get('employeeId'));if(!data.members.some(m=>m.id===employee))throw new Error('AXCEL担当者を選んでください。');
  const name=text(form.get('c1')).trim();if(!name||name.length>200)throw new Error('顧客名を入力してください。');
  if(!data.access.moneyEdit&&editableFinance.some(no=>form.has('c'+no)))throw new Error('金額を変更できるのは管理者です。');
  const raw=input(form,'customer'),profile=cleanValues(raw,'customer');profile.c2=profile.c2||'契約中';
  const financial=data.access.moneyEdit?cleanValues(raw,'finance'):null;
  const {data:saved,error}=await user.db.rpc('save_axcel_customer',{p_org:user.organizationId,p_actor:user.userId,p_id:id,p_version:version(form),p_employee:employee,p_name:name,p_profile:profile,p_finance:financial});
  if(error)throw new Error(error.message);refresh();savedId=String(saved);
 }catch(e){return {error:e instanceof Error?e.message:'保存できませんでした。'};}
 redirect('/axcel/customers/'+savedId);
}
export async function saveAction(_:SaveState,form:FormData):Promise<SaveState>{
 const user=await axcelUser();try{
  if(!['sales_rep','department_admin_sales_rep'].includes(user.role))throw new Error('行動を入力できるのはAXCEL担当本人です。');
  const data=await loadAxcel(user),id=uuid(form.get('id'),true),deleting=form.get('delete')==='1';
  const existing=id?data.actions.find(a=>a.id===id&&a.employee_id===user.employeeId):undefined;
  if(id&&!existing)throw new Error('他の担当者の行動は変更できません。');
  if(deleting&&!existing)throw new Error('削除する行動がありません。');
  const customerId=deleting?existing!.customer_id:uuid(form.get('customerId'));
  if(!data.customers.some(c=>c.id===customerId))throw new Error('この顧客へ登録する権限がありません。');
  if(!deleting&&form.getAll('a14').length>1)throw new Error('取得予定は診断を1つだけ選んでください。');
  const values=deleting?existing!.values:cleanValues(input(form,'action'),'action');
  const {error}=await user.db.rpc('save_axcel_action',{p_org:user.organizationId,p_actor:user.userId,p_id:id,p_version:version(form),p_customer:customerId,p_visit:deleting?existing!.visit_at:values.a4,p_values:values,p_delete:deleting});
  if(error)throw new Error(error.message);refresh();
 }catch(e){return {error:e instanceof Error?e.message:'保存できませんでした。'};}
 redirect('/axcel/actions?saved=1');
}
export async function saveSettings(_:SaveState,form:FormData):Promise<SaveState>{
 const user=await axcelUser();try{
  if(!isDeveloper(user))throw new Error('設定を変更できるのは開発者です。');
  const settings=await getSettings(user),access=await accessFor(user,settings);if(!access.full)throw new Error('設定は社内ネットワークのPCから変更してください。');
  const warning=Number(form.get('warning_days')),alert=Number(form.get('alert_days')),fiscal=Number(form.get('fiscal_start_month'));
  if(!Number.isInteger(warning)||!Number.isInteger(alert)||warning<1||alert<=warning||alert>3650||!Number.isInteger(fiscal)||fiscal<1||fiscal>12)throw new Error('経過日数・年度開始月を確認してください。');
  const business=withBusinessDayOverride(settings.business_days,text(form.get('month')),text(form.get('days')),form.get('clear_days')==='on');
  const cidrs=text(form.get('internal_cidrs')).split(/[\s,]+/).filter(Boolean);
  for(const cidr of cidrs){const parts=cidr.split('/');const[ip,prefix]=parts,family=isIP(ip);if(parts.length>2||!family||(prefix!==undefined&&(!/^\d+$/.test(prefix)||Number(prefix)<1||Number(prefix)>(family===6?128:32))))throw new Error('社内IP・CIDRの形式を確認してください。');}
  const {error}=await user.db.from('axcel_settings').upsert({organization_id:user.organizationId,warning_days:warning,alert_days:alert,fiscal_start_month:fiscal,internal_cidrs:cidrs,business_days:business,updated_at:new Date().toISOString()},{onConflict:'organization_id'});
  if(error)throw new Error(error.message);refresh();revalidatePath('/axcel/settings');return {success:true};
 }catch(e){return {error:e instanceof Error?e.message:'保存できませんでした。'};}
}

export async function saveHoliday(_:SaveState,form:FormData):Promise<SaveState>{
 const user=await axcelUser();try{
  if(!isManager(user)&&!isDeveloper(user))throw new Error('休日を変更できるのは管理者です。');
  const settings=await getSettings(user),access=await accessFor(user,settings);if(!access.full)throw new Error('休日は社内ネットワークのPCから変更してください。');
  const day=text(form.get('holiday_date')),name=text(form.get('holiday_name')).trim();
  if(!/^20\d{2}-(0[1-9]|1[0-2])-\d{2}$/.test(day)||!Number.isFinite(Date.parse(day))||new Date(day+'T00:00:00Z').toISOString().slice(0,10)!==day)throw new Error('休日の日付を確認してください。');
  const remove=form.get('remove')==='1';if(!remove&&(!name||name.length>100))throw new Error('休日名を100文字以内で入力してください。');
  const {error}=await user.db.rpc('save_axcel_holiday',{p_org:user.organizationId,p_actor:user.userId,p_date:day,p_name:name,p_remove:remove});
  if(error)throw new Error(error.message);refresh();revalidatePath('/axcel/settings');return {success:true};
 }catch(e){return {error:e instanceof Error?e.message:'保存できませんでした。'};}
}
