import { AxcelShell } from "@/components/axcel/shell";
import { getSettings } from "@/lib/axcel/repository";
import { accessFor } from "@/lib/axcel/access";
import { WorkspaceProvider } from "@/components/workspace-provider";
import { WorkspaceHeader } from "./workspace-header";
import { DevelopmentRoleForm } from "./development-role-form";
import { HybridViewSwitch } from "./hybrid-view-switch";
import { getCurrentUser } from "@/lib/auth/get-current-user";
import { authRoles, getRoleLabels } from "@/lib/auth/roles";
import { Boxes, BriefcaseBusiness, Building2, ClipboardList, Home, Target, ChartNoAxesCombined } from "lucide-react";
import { getViewMode } from "@/lib/auth/get-view-mode";
import { LEGACY_UI_LABEL, LEGACY_UI_OPTION } from "@/lib/auth/view-mode";
import { ManagerShell } from "./manager-shell";

const baseItems = [
  { href: "/", label: "TOP", icon: Home },
  { href: "/action-plan", label: "行動予定表", icon: ClipboardList },
  { href: "/customers", label: "顧客リスト", icon: Building2 },
  { href: "/opportunities", label: "検討リスト", icon: BriefcaseBusiness },
  { href: "/products", label: "商材リスト", icon: Boxes },
  { href: "/results", label: "打ち漏れ", icon: ClipboardList },
  { href: "/analysis", label: "日報・分析", icon: ChartNoAxesCombined },
  // { href: "/roleplay", label: "ロープレ", icon: MessagesSquare },
];

export async function AppShell({ active, displayName, department, children }: { active: string; displayName: string; department?: string; children: React.ReactNode }) {
  const context = await getCurrentUser();
  if (context?.workspace === "axcel") return <AxcelShell user={context} access={await accessFor(context, await getSettings(context))} active={active.startsWith('/axcel')?active:'/axcel'+active}>{children}</AxcelShell>;
  const roleLabels = getRoleLabels(context?.workspace);
  const frame = (content: React.ReactNode) => <WorkspaceProvider workspace={context?.workspace ?? "sales"}>{content}</WorkspaceProvider>;
  if (context && await getViewMode(context) === "manager") return frame(<ManagerShell context={context} active={active} displayName={displayName} department={department}>{children}</ManagerShell>);
  const salesActive = ["/manuals", "/checksheets"].includes(active) ? "/analysis" : active;
  const items = baseItems.flatMap(item => item.href === "/products"
    ? context?.role === "sales_rep"
      ? [{ href: "/targets", label: "ターゲットリスト", icon: Target }]
      : [item, { href: "/targets", label: "ターゲットリスト", icon: Target }]
    : [item]);
  return frame(<div className="min-h-screen bg-[#f4f6f8] text-[#18212f]">
    <WorkspaceHeader workspace={context?.workspace??'sales'} active={salesActive} items={items} displayName={displayName} description={department??'所属未設定'} canSwitch={context?.canSwitchWorkspace??(context?.role==='organization_admin')} workspaceTabs={context?.canSwitchWorkspace===true&&context.role!=='organization_admin'}/>
    {context?.role === "department_admin_sales_rep" && <HybridViewSwitch mode="sales" workspace={context.workspace} />}
    {context?.canSwitchRole && <DevelopmentRoleForm buttonClassName="rounded bg-slate-900 px-3 py-1.5 font-semibold text-white disabled:cursor-wait disabled:opacity-60" className="flex flex-wrap items-center gap-2 border-b border-amber-200 bg-amber-50 px-4 py-2 text-xs">
      <label htmlFor="development-role" className="font-semibold">開発用ロール切り替え</label>
      <select key={context.role} id="development-role" name="role" defaultValue={context.role} className="rounded border border-amber-300 bg-white px-2 py-1">
        {authRoles.map((role) => <option key={role} value={role}>{roleLabels[role]}</option>)}<option value={LEGACY_UI_OPTION}>{LEGACY_UI_LABEL}</option>
      </select>
      <span>現在：{roleLabels[context.role]}</span>
    </DevelopmentRoleForm>}
    <main className="min-w-0">{children}</main>

  </div>);
}
