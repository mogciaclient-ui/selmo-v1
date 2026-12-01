import type { SupabaseClient } from '@supabase/supabase-js';
import { reportDraftValues } from '../../domain/activities/report-draft.ts';

// Callers authorize ownership first. Never cache drafts between requests/users.
export async function loadReportDraft(db: SupabaseClient, organizationId: string, employeeId: string, activityId: string, base: string) {
  const { data, error } = await db.from('activity_report_drafts').select('payload,revision,updated_at')
    .eq('activity_id', activityId).eq('organization_id', organizationId).eq('employee_id', employeeId).maybeSingle();
  if (error || (data && !reportDraftValues.safeParse(data.payload).success)) {
    throw new Error('下書きを読み込めませんでした。データベースの更新状況を確認してください。');
  }
  return { base, draft: data ? { values: data.payload as Record<string, string>, revision: data.revision as number, updated_at: data.updated_at as string } : null };
}
