import { isSeqmoAllowed, protectDatabase } from "@/lib/seqmo/server";
import { canSwitchDevelopmentRole, DEVELOPMENT_ROLE_COOKIE, resolveDevelopmentRole } from "@/lib/auth/development-role";
import { HYBRID_MANAGER_VIEW_COOKIE, LEGACY_UI_COOKIE, resolveViewMode } from "./view-mode";
import { isDepartmentAdmin } from "@/lib/auth/roles";
import "server-only";

import { cookies } from "next/headers";
import { cache } from "react";
import { FIREBASE_SESSION_COOKIE, verifyFirebaseSession } from "@/lib/firebase/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import type { AuthContext, AuthRole } from "@/lib/auth/types";

type AppUserRow = {
  id: string; firebase_uid: string; organization_id: string; employee_id: string; email: string;
  role: AuthRole; status: "active" | "inactive";
  employees: { name: string } | { name: string }[] | null;
  app_user_departments: { department_id: string; is_primary: boolean; departments: { name: string } | { name: string }[] | null }[];
};

export const getCurrentUser = cache(async (): Promise<AuthContext | null> => {
  const cookieStore = await cookies();
  const session = cookieStore.get(FIREBASE_SESSION_COOKIE)?.value;
  if (!session) return null;
  let token;
  try { token = await verifyFirebaseSession(session); } catch { return null; }
  const db = createAdminClient();
  const { data, error } = await db.from("app_users").select("id,firebase_uid,organization_id,employee_id,email,role,status,employees(name),app_user_departments(department_id,is_primary,departments(name))").eq("firebase_uid", token.uid).maybeSingle();
  if (error || !data) return null;
  const row = data as unknown as AppUserRow;
  if (row.status !== "active") return null;
  const employee = Array.isArray(row.employees) ? row.employees[0] : row.employees;
  const primary = row.app_user_departments.toSorted((a, b) => Number(b.is_primary) - Number(a.is_primary))[0];
  const departmentRelation = primary?.departments;
  const department = Array.isArray(departmentRelation) ? departmentRelation[0] : departmentRelation;
  const canSwitchRole = canSwitchDevelopmentRole(row.firebase_uid, row.role);
  const role = resolveDevelopmentRole(row.firebase_uid, row.role, cookieStore.get(DEVELOPMENT_ROLE_COOKIE)?.value);
  const departmentIds = canSwitchRole && role !== "organization_admin"
    ? primary ? [primary.department_id] : []
    : row.app_user_departments.map((item) => item.department_id);
  const roleLabel = role === "organization_admin"
    ? "本部"
    : isDepartmentAdmin(role)
      ? `${department?.name ?? "部門"}管理${role === "department_admin_sales_rep" ? "・営業兼務" : ""}`
      : department?.name ?? "営業";
  const viewMode = role === "department_admin_sales_rep"
    ? cookieStore.get(HYBRID_MANAGER_VIEW_COOKIE)?.value === row.firebase_uid ? "manager" : "sales"
    : resolveViewMode(canSwitchRole, row.firebase_uid, cookieStore.get(LEGACY_UI_COOKIE)?.value);
  const context: AuthContext = { viewMode, userId: row.id, firebaseUid: row.firebase_uid, organizationId: row.organization_id, employeeId: row.employee_id, email: row.email, displayName: employee?.name ?? row.email, role, canSwitchRole, status: row.status, departmentIds, departmentName: roleLabel, db };
  if (!await isSeqmoAllowed(context)) return null;
  return { ...context, db: protectDatabase(context) };
});
