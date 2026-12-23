import { isSeqmoAllowed, protectDatabase } from "@/lib/seqmo/server";
import { canSwitchDevelopmentRole, DEVELOPMENT_ROLE_COOKIE, resolveDevelopmentRole } from "@/lib/auth/development-role";
import { HYBRID_MANAGER_VIEW_COOKIE, LEGACY_UI_COOKIE, resolveViewMode } from "./view-mode";
import { isDepartmentAdmin, getRoleLabels } from "@/lib/auth/roles";
import "server-only";

import { cookies, headers } from "next/headers";
import { redirect, notFound } from "next/navigation";
import { workspacePath, resolveWorkspace, type Workspace } from "@/lib/workspace/paths";
import { workspaceMemberships, canSwitchWorkspaces, type DepartmentMembership } from "@/lib/workspace/membership";
import { scopeDatabase } from "@/lib/workspace/database";
import { cache } from "react";
import { FIREBASE_SESSION_COOKIE, verifyFirebaseSession } from "@/lib/firebase/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import type { AuthContext, AuthRole } from "@/lib/auth/types";

type AppUserRow = {
  id: string; firebase_uid: string; organization_id: string; employee_id: string; email: string;
  workspace: Workspace; role: AuthRole; status: "active" | "inactive";
  employees: { name: string } | { name: string }[] | null;
  app_user_departments: DepartmentMembership[];
};

export const getCurrentUser = cache(async (): Promise<AuthContext | null> => {
  const cookieStore = await cookies();
  const session = cookieStore.get(FIREBASE_SESSION_COOKIE)?.value;
  if (!session) return null;
  let token;
  try { token = await verifyFirebaseSession(session); } catch { return null; }
  const db = createAdminClient();
  const { data, error } = await db.from("app_users").select("id,firebase_uid,organization_id,employee_id,email,workspace,role,status,employees(name),app_user_departments(department_id,is_primary,departments(name,workspace))").eq("firebase_uid", token.uid).maybeSingle();
  if (error || !data) return null;
  const row = data as unknown as AppUserRow;
  if (row.status !== "active") return null;
  const incoming = await headers();
  const requestedWorkspace = incoming.get("x-selmo-workspace");
  const homeWorkspace = row.workspace;
  if (homeWorkspace !== "sales" && homeWorkspace !== "axcel") return null;
  // Use the stored role, never a development role override, for boundary access.
  // AXCEL-only manager assignment preserves this user's stored Sales role and memberships.
  let axcelManagerGrant=false;
  if(homeWorkspace==='sales'&&row.role!=='organization_admin'){
    const {data:grant,error:grantError}=await db.from('axcel_settings').select('organization_id').eq('organization_id',row.organization_id).eq('workspace','axcel').contains('manager_user_ids',[row.id]).maybeSingle();
    if(grantError&&requestedWorkspace==='axcel')notFound();
    axcelManagerGrant=!grantError&&Boolean(grant);
  }
  const axcelManager=requestedWorkspace==='axcel'&&axcelManagerGrant;
  const workspace = axcelManager?'axcel':resolveWorkspace(homeWorkspace, row.role, requestedWorkspace);
  if (!workspace) notFound();
  const legacyPath = incoming.get("x-selmo-legacy-path");
  if (legacyPath && !incoming.has("next-action") && !incoming.has("x-nextjs-action")) redirect(workspacePath(workspace, legacyPath));
  const employee = Array.isArray(row.employees) ? row.employees[0] : row.employees;
  const memberships = workspaceMemberships(row.app_user_departments, workspace);
  if(axcelManager){
    const {data:departments,error:departmentError}=await db.from('departments').select('id,name,workspace').eq('organization_id',row.organization_id).eq('workspace','axcel');
    if(departmentError)notFound();
    for(const department of departments??[])memberships.push({department_id:department.id,is_primary:memberships.length===0,departments:{name:department.name,workspace:'axcel'}});
  }
  const primary = memberships.toSorted((a, b) => Number(b.is_primary) - Number(a.is_primary))[0];
  const departmentRelation = primary?.departments;
  const department = Array.isArray(departmentRelation) ? departmentRelation[0] : departmentRelation;
  const canSwitchRole = canSwitchDevelopmentRole(row.firebase_uid, row.role);
  const role = axcelManager?'department_admin':resolveDevelopmentRole(row.firebase_uid, row.role, cookieStore.get(DEVELOPMENT_ROLE_COOKIE)?.value);
  const departmentIds = canSwitchRole && role !== "organization_admin"
    ? primary ? [primary.department_id] : []
    : memberships.map((item) => item.department_id);
  const roleLabel = workspace === "axcel" && role !== "organization_admin"
    ? getRoleLabels(workspace)[role]
    : role === "organization_admin"
    ? "本部"
    : isDepartmentAdmin(role)
      ? `${department?.name ?? "部門"}管理${role === "department_admin_sales_rep" ? "・営業兼務" : ""}`
      : department?.name ?? "営業";
  const viewMode = role === "department_admin_sales_rep"
    ? cookieStore.get(HYBRID_MANAGER_VIEW_COOKIE)?.value === row.firebase_uid ? "manager" : "sales"
    : resolveViewMode(canSwitchRole, row.firebase_uid, cookieStore.get(LEGACY_UI_COOKIE)?.value);
  const context: AuthContext = { workspace, homeWorkspace, viewMode, userId: row.id, firebaseUid: row.firebase_uid, organizationId: row.organization_id, employeeId: row.employee_id, email: row.email, displayName: employee?.name ?? row.email, role, canSwitchRole, canSwitchWorkspace:canSwitchWorkspaces(homeWorkspace,role,axcelManagerGrant), status: row.status, departmentIds, departmentName: roleLabel, db: scopeDatabase(createAdminClient(workspace), workspace) };
  if (!await isSeqmoAllowed(context)) return null;
  return { ...context, db: protectDatabase(context) };
});
