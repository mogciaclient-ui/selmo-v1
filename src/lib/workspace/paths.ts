export const workspaces = ["sales", "axcel"] as const;
export type Workspace = typeof workspaces[number];
export const businessRoots = ["action-plan", "customers", "opportunities", "targets", "results", "analysis", "dashboard", "reports", "products", "checksheets", "manuals", "roleplay", "users", "activities"];
export function isBusinessPath(path: string) {
  return path === "/" || businessRoots.some(root => path === `/${root}` || path.startsWith(`/${root}/`));
}
export function workspacePath(workspace: Workspace, path: string) {
  const [pathname] = path.split(/[?#]/);
  return isBusinessPath(pathname) ? `/${workspace}${path === "/" ? "" : path}` : path;
}

export function resolveWorkspace(home: Workspace, role: string, requested?: string | null): Workspace | null {
  const workspace = requested === "sales" || requested === "axcel" ? requested : home;
  return workspace === home || role === "organization_admin" ? workspace : null;
}
