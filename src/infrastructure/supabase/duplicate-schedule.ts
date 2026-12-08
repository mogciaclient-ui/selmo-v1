import type { SupabaseClient } from '@supabase/supabase-js';

export async function hasDuplicateSchedule(db: SupabaseClient, organizationId: string, employeeId: string, customerId: string, startsAt: string, endsAt?: string) {
  if (!customerId) return false;
  let query = db.from('activities').select('id')
    .eq('organization_id', organizationId).eq('employee_id', employeeId)
    .eq('customer_id', customerId).eq('starts_at', startsAt);
  if (endsAt) query = query.eq('ends_at', endsAt);
  const { data, error } = await query.limit(1);
  if (error) throw new Error('既存の予定を確認できませんでした。再試行してください。');
  return Boolean(data?.length);
}
