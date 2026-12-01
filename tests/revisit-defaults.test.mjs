import test from 'node:test';
import assert from 'node:assert/strict';
import { revisitDefaults } from '../src/domain/activities/revisit-defaults.ts';

test('再訪問は商談情報を引き継ぎ、今回の実績・日付・AI情報を複製しない', () => {
  const values = revisitDefaults({
    product: '複合機', proposedProducts: ['複合機', '回線'], dealChange: '△=>○',
    activityDate: '2026-11-01', nextVisitDate: '2026-11-15', activityStatus: '受注',
    orderAmount: '100000', orderGrossProfit: '20000', nextActionDetails: '前回の予定',
  }, {
    negotiator: '田中', currentLeaseFee: 12000, appointmentOwnerId: 'special:ntt',
    details: '前回の活動詳細', aiTranscript: '前回の文字起こし', visitCount: '初回訪問',
    startTime: '09:00', endTime: '10:00',
  });
  assert.deepEqual(values, {
    product: '複合機', dealChange: '△→○',
    negotiator: '田中', currentLeaseFee: '12000', appointmentOwnerId: 'special:ntt',
  });
});

test('未入力の過去項目は引き継ぎ対象にしない', () => {
  assert.deepEqual(revisitDefaults({ proposedProducts: [null], confidence: null }, {}), {});
});
