import type { SupabaseClient } from "@supabase/supabase-js";

type Input = {
  organizationId: string;
  sourceActivityId: string;
  departmentId: string;
  customerId: string | null;
  employeeId: string;
  nextVisitDate: string;
  title: string;
  opportunityId?: string;
  opportunityName?: string;
  salesType?: string;
  salesProcess?: string;
  progressStep?: string;
  notes?: string;
  product?: string;
  customerType?: string;
  area?: string;
};

export async function syncNextVisitFromReport(db: SupabaseClient, input: Input) {
  const marker = { autoCreatedFromReport: true, sourceReportActivityId: input.sourceActivityId };
  const { data: existing, error: lookupError } = await db
    .from("activities")
    .select("id,status,starts_at,ends_at,schedule_details")
    .eq("organization_id", input.organizationId)
    .contains("schedule_details", marker)
    .eq("employee_id", input.employeeId)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (lookupError) throw lookupError;
  // A previously generated appointment may already have been completed or
  // cancelled. Editing its source report must not recreate or overwrite it.
  if (existing && existing.status !== "scheduled") return;

  if (!input.nextVisitDate) {
    if (existing) {
      const { error } = await db.from("activities").delete().eq("id", existing.id).eq("organization_id", input.organizationId).eq("status", "scheduled");
      if (error) throw error;
    }
    return;
  }

  const timeUndecided = !existing || existing.schedule_details?.timeUndecided !== false;
  const clock = (value: string) => new Date(value).toLocaleTimeString("en-GB", { timeZone: "Asia/Tokyo", hour: "2-digit", minute: "2-digit" });
  const startsAt = new Date(`${input.nextVisitDate}T${timeUndecided ? "00:00" : clock(existing.starts_at)}:00+09:00`).toISOString();
  const endsAt = new Date(`${input.nextVisitDate}T${timeUndecided ? "00:30" : clock(existing.ends_at)}:00+09:00`).toISOString();
  const scheduleDetails = {
    ...marker,
    timeUndecided,
    schemaVersion: "2",
    category: "sales",
    product: input.product ?? "",
    customerType: input.customerType ?? "",
    area: input.area ?? "",
    opportunityId: input.opportunityId?.trim() ?? "",
    opportunityName: input.opportunityName?.trim() ?? "",
    salesType: input.salesType?.trim() ?? "",
    salesProcess: input.salesProcess?.trim() ?? "",
    progressStep: input.progressStep?.trim() ?? "",
    notes: input.notes?.trim() ?? "",
  };
  const values = {
    department_id: input.departmentId,
    customer_id: input.customerId,
    employee_id: input.employeeId,
    title: "訪問",
    activity_type: "visit",
    starts_at: startsAt,
    ends_at: endsAt,
    status: "scheduled",
    result: null,
    schedule_details: scheduleDetails,
    updated_at: new Date().toISOString(),
  };

  const result = existing
    ? await db.from("activities").update(values).eq("id", existing.id).eq("organization_id", input.organizationId).eq("status", "scheduled")
    : await db.from("activities").insert({ ...values, organization_id: input.organizationId });
  if (result.error) throw result.error;
}
