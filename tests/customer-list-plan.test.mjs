import test from 'node:test';
import assert from 'node:assert/strict';
import { customerListPlan, literalContains } from '../src/domain/customers/list-plan.ts';

test('通常の顧客一覧と会社名検索はDBで20件ずつ取得する', () => {
  assert.deepEqual(customerListPlan({}), { databasePaging: true, page: 1, pageSize: 20, offset: 0 });
  assert.equal(customerListPlan({ page: '2', customerName: '会社' }).offset, 20);
  assert.equal(customerListPlan({ page: '-1' }).page, 1);
  assert.equal(customerListPlan({ page: '1.5' }).page, 1);
});
test('案件数・活動期間・商材などの関連条件は絞り込み後にページ分割する', () => {
  for (const query of [{ activityCount: '0' }, { activityFrom: '2026-11-01' }, { statuses: ['won'] }, { customerTypes: ['individual'] }, { product: '複合機' }, { customerName: '会社*' }]) assert.equal(customerListPlan(query).databasePaging, false);
  assert.equal(customerListPlan({ product: '', statuses: [], activityFrom: '' }).databasePaging, true);
});
test('会社名の%と_を検索用ワイルドカードとして扱わない', () => {
  assert.equal(literalContains('  100%_商事  '), '%100\\%\\_商事%');
  assert.equal(literalContains('A\\B'), '%A\\\\B%');
});
