import type {AuthRole} from '../../lib/auth/types.ts';
export type UserListSource={id:string;organization_id:string;workspace:string;firebase_uid:string|null;email:string;role:AuthRole;status:'active'|'inactive';employees:{name:string}|{name:string}[]|null;app_user_departments:{is_primary:boolean;departments:{name:string;workspace:string}|{name:string;workspace:string}[]|null}[]};
export function axcelUserRows(native:UserListSource[],guests:UserListSource[],organizationId:string,managerIds:string[]){
 const allowed=new Set(managerIds),rows=new Map<string,UserListSource>();
 for(const user of native)if(user.organization_id===organizationId&&user.workspace==='axcel')rows.set(user.id,user);
 for(const user of guests)if(user.organization_id===organizationId&&user.workspace==='sales'&&allowed.has(user.id))rows.set(user.id,user);
 return [...rows.values()].map(user=>{
  const guest=user.workspace==='sales',employee=Array.isArray(user.employees)?user.employees[0]:user.employees;
  const departments=user.app_user_departments.toSorted((a,b)=>Number(b.is_primary)-Number(a.is_primary)).flatMap(m=>Array.isArray(m.departments)?m.departments:m.departments?[m.departments]:[]).filter(d=>d.workspace===user.workspace);
  const department=departments[0]?.name??'所属未設定';
  return {id:user.id,firebaseUid:user.firebase_uid,name:employee?.name??'—',email:user.email,status:user.status,role:guest?'department_admin' as const:user.role,department:guest?`Sales：${department}（AXCEL管理を兼任）`:department,guest,canChangeStatus:!guest&&Boolean(user.firebase_uid)};
 });
}
