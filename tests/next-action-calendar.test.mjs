import test from 'node:test';
import assert from 'node:assert/strict';
import { requiredReportFields } from '../src/domain/schedules/report-requirements.ts';
import { syncNextVisitFromReport } from '../src/lib/activities/sync-next-visit-from-report.ts';

function database(existing = null) {
  const calls = [];
  const query = new Proxy({}, { get(_, method) {
    if (method === 'then') return (resolve) => resolve({ error: null });
    if (method === 'maybeSingle') return async () => ({ data: existing ? { status: "scheduled", ...existing } : null, error: null });
    return (...args) => { calls.push([method, ...args]); return query; };
  }});
  return { db: { from: () => query }, calls };
}
const input = { organizationId: 'org', sourceActivityId: 'source', departmentId: 'dept', customerId: 'customer', employeeId: 'employee', nextVisitDate: '2026-12-01', title: '再提案' };

test('受注・失注では次回アクションと次回訪問日が不要', () => {
  for (const status of ['受注', '失注']) {
    const fields = requiredReportFields('IT営業活動', status);
    for (const field of ['nextActionDetails', 'nextVisitDate', 'followUpVisitDate']) assert(!fields.includes(field));
  }
});
test('次回アクションの予定は時間未定で作り、完了実績には触れない', async () => {
  const { db, calls } = database();
  await syncNextVisitFromReport(db, input);
  const values = calls.find(call => call[0] === 'insert')[1];
  assert.equal(values.schedule_details.timeUndecided, true);
  assert.equal(values.status, 'scheduled');
  assert(calls.some(call => call[0] === 'eq' && call[1] === 'employee_id' && call[2] === 'employee'));
});
test('表示チェックを外した場合は自動作成した未完了予定だけ削除する', async () => {
  const { db, calls } = database({ id: 'next' });
  await syncNextVisitFromReport(db, { ...input, nextVisitDate: '' });
  assert(calls.some(call => call[0] === 'delete'));
  assert(!calls.some(call => call[0] === 'insert'));
});
test('予定編集で指定した時刻を活動報告の再保存で未定に戻さない', async () => {
  const { db, calls } = database({ id: 'next', starts_at: '2026-12-01T04:00:00Z', ends_at: '2026-12-01T05:00:00Z', schedule_details: { timeUndecided: false } });
  await syncNextVisitFromReport(db, input);
  const values = calls.find(call => call[0] === 'update')[1];
  assert.equal(values.schedule_details.timeUndecided, false);
  assert.equal(values.starts_at, '2026-12-01T04:00:00.000Z');
});

test('完了・中止になった次回訪問は元の報告を保存し直しても再作成しない', async () => {
  for (const status of ['completed', 'cancelled']) {
    for (const nextVisitDate of ['', '2026-12-01']) {
      const { db, calls } = database({ id: 'done', status });
      await syncNextVisitFromReport(db, { ...input, nextVisitDate });
      assert(!calls.some(call => ['insert', 'update', 'delete'].includes(call[0])));
    }
  }
});
