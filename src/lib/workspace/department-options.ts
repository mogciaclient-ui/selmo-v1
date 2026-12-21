import type {AuthContext} from '../auth/types.ts';
// Preserve the existing Sales department picker while AXCEL uses its own workspace.
export function departmentOptions(context:Pick<AuthContext,'db'|'workspace'|'organizationId'>){
 let query=context.db.from('departments').select('id,name').eq('organization_id',context.organizationId);
 if(context.workspace==='sales')query=query.not('name','ilike','%axcel%');
 return query.order('name');
}
