import type { Workspace } from "./paths.ts";
export type DepartmentMembership = {
  department_id: string;
  is_primary: boolean;
  departments: { name: string; workspace: Workspace } | { name: string; workspace: Workspace }[] | null;
};
export function workspaceMemberships(memberships: DepartmentMembership[], workspace: Workspace) {
  return memberships.filter(item => {
    const department = Array.isArray(item.departments) ? item.departments[0] : item.departments;
    return department?.workspace === workspace;
  });
}

// Navigation reflects an existing grant; it never creates cross-workspace access.
export function canSwitchWorkspaces(home:Workspace,role:string,axcelManagerGrant:boolean){
  return role==='organization_admin'||(home==='sales'&&axcelManagerGrant);
}
