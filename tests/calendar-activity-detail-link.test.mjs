import test from 'node:test';
import assert from 'node:assert/strict';
import { calendarActivityDetailHref } from '../src/domain/calendar/activity-detail-link.ts';

const activity = { id: 'visit-1', customerId: 'customer-uuid', customerExternalId: 'C0001', scheduleDetails: { opportunityId: 'opportunity-1' } };
test('他の人の予定は案件ではなく該当顧客へ進む', () => {
  assert.equal(calendarActivityDetailHref(activity, false), '/customers/C0001');
  assert.equal(calendarActivityDetailHref({ ...activity, customerExternalId: null }, false), '/customers/customer-uuid');
});
test('自分の予定は案件・活動詳細へのリンクを維持する', () => {
  assert.equal(calendarActivityDetailHref(activity, true), '/opportunities/opportunity-1?activityId=visit-1#activity-detail');
  assert.equal(calendarActivityDetailHref({ ...activity, scheduleDetails: {} }, true), '/customers/C0001?section=activities&activityId=visit-1#activities');
});
test('顧客未設定の他人の予定にアクセスできない案件リンクを表示しない', () => {
  assert.equal(calendarActivityDetailHref({ ...activity, customerId: null, customerExternalId: null }, false), null);
});
