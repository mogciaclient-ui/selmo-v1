import test from 'node:test';
import assert from 'node:assert/strict';
import { reportPeriod, summarizeReport } from '../src/domain/reports/summary.ts';
import { findReportActivities } from '../src/infrastructure/supabase/report-repository.ts';

test('月別は20日締めと13か月推移、年別は1月度から12月度', () => {
  const month = reportPeriod({ year: '2026', month: '11' }, '2026-11-30');
  assert.equal(month.start, '2026-10-21'); assert.equal(month.end, '2026-11-20');
  assert.equal(month.months[0], '2025-11'); assert.equal(month.months.length, 13);
  const year = reportPeriod({ mode: 'year', year: '2026' }, '2026-11-30');
  assert.equal(year.start, '2025-12-21'); assert.equal(year.endExclusive, '2026-12-21');
  assert.equal(year.months[0], '2026-01'); assert.equal(year.months.at(-1), '2026-12');
  assert.equal(reportPeriod({ year: 'bad', month: '13' }, '2026-11-30').month, '12');
  assert.doesNotThrow(() => reportPeriod({ year: '2000', month: '01' }, '2026-11-30'));
});
const row = (id, starts_at, values = {}) => ({ id, starts_at, employee_id: 'one', employees: { name: '担当A' }, status: 'completed', activity_type: 'visit', common_report: { activityStatus: '受注', customerAttribute: '新規' }, schedule_details: null, ...values });
test('日本時間の期間境界、予定・下書き・中止の除外、未分類、未算定を区別する', () => {
  const period = reportPeriod({ year: '2026', month: '11' }, '2026-11-30');
  const summary = summarizeReport([
    row('before', '2026-10-20T14:59:59Z'),
    row('start', '2026-10-20T15:00:00Z'),
    row('end', '2026-11-20T14:59:59Z', { activity_type: 'online', common_report: { activityStatus: '失注', axcelLossDetail: 'その他' } }),
    row('after', '2026-11-20T15:00:00Z'),
    row('scheduled', '2026-11-01T01:00:00Z', { status: 'scheduled' }),
    row('planned', '2026-11-01T01:00:00Z', { common_report: { registrationType: 'planned' } }),
    row('cancelled', '2026-11-01T01:00:00Z', { status: 'cancelled' }),
    row('other', '2026-11-01T01:00:00Z', { activity_type: 'task' }),
  ], period);
  assert.deepEqual(summary.total, { visits: 1, online: 1, won: 1, lost: 1, open: 0 });
  assert.equal(summary.points, null); assert.equal(summary.attributes.find(row => row.name === '未分類').online, 1);
  assert.deepEqual(summary.lossReasons, [['その他', 1]]);
  assert.equal(summary.trend.at(-1).visits, 1);
});
test('同案件の活動報告は別件として数え、AXCEL理由は該当ステータスのみ', () => {
  const summary = summarizeReport([
    row('a', '2026-11-01T01:00:00Z', { common_report: { activityStatus: '受注', axcelOrderReason: 'AXCEL受注無し', axcelLossDetail: '時期NG' } }),
    row('b', '2026-11-02T01:00:00Z', { common_report: { activityStatus: '失注', axcelOrderReason: '売上拡大', axcelLossDetail: 'コストアップ' } }),
  ], reportPeriod({ year: '2026', month: '11' }, '2026-11-30'));
  assert.deepEqual(summary.orderReasons, [['AXCEL受注無し', 1]]);
  assert.deepEqual(summary.lossReasons, [['コストアップ', 1]]);
  assert.equal(summary.members[0].visits, 2);
});
test('1000件を超えて取得し、組織と部門の権限範囲を適用する', async () => {
  const calls = []; let pages = 0;
  const query = new Proxy({}, { get(_, method) {
    if (method === 'then') return resolve => resolve({ data: pages++ === 0 ? Array.from({ length: 1000 }, (_, i) => ({ id: String(i) })) : [{ id: 'last' }], error: null });
    return (...args) => { calls.push([method, ...args]); return query; };
  }});
  const context = { role: 'department_admin_sales_rep', organizationId: 'org', departmentIds: ['dept'], employeeId: 'me', db: { from: () => query } };
  const rows = await findReportActivities(context, '2026-01-01', '2027-01-01');
  assert.equal(rows.length, 1001);
  assert(calls.some(call => call[0] === 'eq' && call[1] === 'organization_id' && call[2] === 'org'));
  assert(calls.some(call => call[0] === 'in' && call[1] === 'department_id' && call[2][0] === 'dept'));
  assert(calls.some(call => call[0] === 'range' && call[1] === 1000));
});
