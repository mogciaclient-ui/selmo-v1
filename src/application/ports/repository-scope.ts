import type { AuthRole } from "@/lib/auth/types";

export type RepositoryScope = {
  workspace?: "sales" | "axcel";
  homeWorkspace?: "sales" | "axcel";
  organizationId: string;
  employeeId: string;
  role: AuthRole;
  departmentIds: string[];
};
