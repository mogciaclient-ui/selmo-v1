import 'server-only';
import type {AuthContext} from '@/lib/auth/types';
import {createAdminClient} from '@/lib/supabase/admin';
import {isSeqmoAllowed} from '@/lib/seqmo/server';
import {axcelUserRows,type UserListSource} from '@/domain/axcel/user-list';
import {getSettings} from './repository';
const columns='id,organization_id,workspace,firebase_uid,email,role,status,employees(name),app_user_departments(is_primary,departments(name,workspace))';
export async function loadAxcelUsers(user:AuthContext){
 if(user.workspace!=='axcel'||user.role!=='organization_admin')throw new Error('ユーザー管理の権限がありません。');
 if(!await isSeqmoAllowed(user,{operation:'users.manage',write:false}))throw new Error('ユーザー情報の閲覧が制限されています。');
 const settings=await getSettings(user);
 const native=await user.db.from('app_users').select(columns).eq('organization_id',user.organizationId).order('created_at');
 if(native.error)throw new Error('ユーザーを取得できませんでした。',{cause:native.error});
 // Read only the explicitly granted managers in this organization. Never mutate their Sales records.
 const guests=settings.manager_user_ids.length?await createAdminClient('sales').from('app_users').select(columns).eq('organization_id',user.organizationId).eq('workspace','sales').in('id',settings.manager_user_ids).order('created_at'):{data:[],error:null};
 if(guests.error)throw new Error('兼任管理者を取得できませんでした。',{cause:guests.error});
 return {settings,rows:axcelUserRows(native.data as unknown as UserListSource[],guests.data as unknown as UserListSource[],user.organizationId,settings.manager_user_ids)};
}
