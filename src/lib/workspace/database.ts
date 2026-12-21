import type { SupabaseClient } from "@supabase/supabase-js";
import type { Workspace } from "./paths.ts";

export const scopedTables = ["axcel_customers", "axcel_actions", "axcel_contracts", "axcel_settings", "departments", "employees", "app_users", "app_user_departments", "customers", "activities", "opportunities", "products", "activity_ai_analyses", "activity_individual_reports", "activity_report_drafts", "employee_voice_references", "monthly_customer_pickups", "target_note_history", "personal_todos", "processing_tasks", "personal_daily_reports", "monthly_sales_goals", "visit_check_sheets", "sales_manuals", "roleplay_scenarios", "roleplay_sessions"] as const;
const scoped = new Set<string>(scopedTables);

// Apply scope at the query boundary, including updates/deletes by a supplied UUID.
export function scopeDatabase(client: SupabaseClient, workspace: Workspace): SupabaseClient {
  return new Proxy(client, { get(target, property) {
    if (property === "from") return (table: string) => {
      if (!scoped.has(table)) throw new Error(`Unscoped table: ${table}`);
      const builder = target.from(table);
      return new Proxy(builder, { get(query, method) {
        const value = Reflect.get(query, method);
        if (typeof value !== "function") return value;
        return (...args: unknown[]) => {
          if (method === "insert" || method === "upsert") {
            const stamp = (row: Record<string, unknown>) => {
              if (row.workspace && row.workspace !== workspace) throw new Error("Workspace mismatch");
              return { ...row, workspace };
            };
            args[0] = Array.isArray(args[0]) ? args[0].map(stamp) : stamp(args[0] as Record<string, unknown>);
          }
          if (method === "update" && (args[0] as Record<string, unknown>).workspace !== undefined) throw new Error("Workspace cannot be changed");
          const result = Reflect.apply(value, query, args);
          return ["select", "update", "delete"].includes(String(method)) ? (result as ReturnType<typeof builder.select>).eq("workspace", workspace) : result;
        };
      } });
    };
    if (property === "rpc") return (name: string, args: Record<string, unknown>) => {
      // Stay lazy so outer protection checks run before any RPC side effects.
      const execute = async () => {
        if (workspace === "axcel" && ["save_axcel_customer", "save_axcel_action", "save_axcel_holiday"].includes(name)) return target.rpc(name, args);
        const payload = args.payload as Record<string, unknown> | undefined;
        const id = name === "sync_report_case" ? payload?.activityId : args.p_activity;
        if (!["sync_report_case", "save_activity_report_draft", "commit_activity_report_draft"].includes(name) || typeof id !== "string") {
          return { data: null, error: { message: "Unsupported workspace RPC" } };
        }
        const { data, error } = await target.from("activities").select("id").eq("id", id).eq("workspace", workspace).maybeSingle();
        if (error || !data) return { data: null, error: { message: "Activity workspace mismatch" } };
        return target.rpc(name, args);
      };
      return { then: <T, U>(fulfilled?: (value: Awaited<ReturnType<typeof execute>>) => T | PromiseLike<T>, rejected?: (reason: unknown) => U | PromiseLike<U>) => execute().then(fulfilled, rejected) };
    };
    const value = Reflect.get(target, property);
    return typeof value === "function" ? value.bind(target) : value;
  } });
}
