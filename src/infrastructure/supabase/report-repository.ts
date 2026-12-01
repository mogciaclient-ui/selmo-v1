import type { AuthContext } from '@/lib/auth/types';
import type { ReportActivity } from '@/domain/reports/summary';

export async function findReportActivities(context: AuthContext, start: string, endExclusive: string): Promise<ReportActivity[]> {
  const rows: ReportActivity[] = [];
  for (let offset = 0; ; offset += 1000) {
    let query = context.db.from('activities').select('id,employee_id,starts_at,activity_type,status,common_report,schedule_details,employees(name)')
      .eq('organization_id', context.organizationId).eq('status', 'completed').in('activity_type', ['visit', 'online'])
      .gte('starts_at', `${start}T00:00:00+09:00`).lt('starts_at', `${endExclusive}T00:00:00+09:00`);
    if (context.role !== 'organization_admin') query = query.in('department_id', context.departmentIds);
    if (context.role === 'sales_rep') query = query.eq('employee_id', context.employeeId);
    const { data, error } = await query.order('starts_at').order('id').range(offset, offset + 999);
    if (error) throw new Error('レポートの活動データを取得できませんでした。', { cause: error });
    rows.push(...(data ?? []) as unknown as ReportActivity[]);
    if ((data?.length ?? 0) < 1000) return rows;
  }
}
