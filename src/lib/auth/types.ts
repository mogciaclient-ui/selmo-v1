import type { SupabaseClient } from "@supabase/supabase-js";

export type AuthRole = "sales_rep" | "department_admin" | "department_admin_sales_rep" | "organization_admin";
export type AuthContext = {
  workspace: "sales" | "axcel";
  homeWorkspace: "sales" | "axcel";
  userId: string;
  firebaseUid: string;
  organizationId: string;
  employeeId: string;
  email: string;
  displayName: string;
  role: AuthRole;
  canSwitchRole?: boolean;
  canSwitchWorkspace?: boolean;
  viewMode?: "sales" | "manager";
  status: "active" | "inactive";
  departmentIds: string[];
  departmentName?: string;
  db: SupabaseClient;
};
