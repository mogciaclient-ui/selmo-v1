import { loadReportDraft } from '@/lib/activities/load-report-draft';
import { z } from 'zod';
import { reportDraftValues } from '@/domain/activities/report-draft';
import { getCurrentUser } from '@/lib/auth/get-current-user';
import { canActAsSalesRep } from '@/lib/auth/roles';

const payload = z.object({ revision: z.number().int().min(0), base: z.string(), values: reportDraftValues });
async function access(id: string) {
  const context = await getCurrentUser();
  if (!context || !canActAsSalesRep(context.role)) return null;
  const { data, error } = await context.db.from('activities').select('id,updated_at,common_report').eq('id', id).eq('organization_id', context.organizationId).eq('employee_id', context.employeeId).maybeSingle();
  return !error && data ? { context, activity: data } : null;
}
export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) return Response.json({ message: '対象が正しくありません。' }, { status: 400 });
  const scoped = await access(id);
  if (!scoped) return Response.json({ message: 'この活動の下書きを開けません。' }, { status: 403 });
  const { context, activity } = scoped;
  try {
    return Response.json(await loadReportDraft(context.db, context.organizationId, context.employeeId, id, activity.updated_at), { headers: { 'Cache-Control': 'no-store' } });
  } catch {
    return Response.json({ message: '下書きを読み込めませんでした。データベースの更新状況を確認してください。' }, { status: 503 });
  }
}
export async function PUT(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) return Response.json({ message: '対象が正しくありません。' }, { status: 400 });
  const parsed = payload.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return Response.json({ message: '下書きの内容を確認してください。' }, { status: 400 });
  const scoped = await access(id);
  if (!scoped) return Response.json({ message: 'この活動の下書きを保存できません。' }, { status: 403 });
  const { context } = scoped;
  const { data, error } = await context.db.rpc('save_activity_report_draft', { p_activity: id, p_org: context.organizationId, p_employee: context.employeeId, p_revision: parsed.data.revision, p_base: parsed.data.base, p_values: parsed.data.values });
  if (error) return Response.json({ message: error.message.includes('draft_conflict') ? '保存済みの内容と入力中の内容が競合しています。入力内容は画面に保持しています。' : '下書きの保存に失敗しました。再試行してください。' }, { status: error.message.includes('draft_conflict') ? 409 : 503 });
  return Response.json({ revision: data[0].revision, updatedAt: data[0].updated_at });
}
