import test from 'node:test';
import assert from 'node:assert/strict';
import { hasDuplicateSchedule } from '../src/infrastructure/supabase/duplicate-schedule.ts';
import { scheduleDuplicateKey } from '../src/domain/schedules/duplicate.ts';
function database(rows, error = null) {
  const filters = {};
  const db = { from(table) {
    assert.equal(table, 'activities');
    const query = { select(){return query;}, eq(key,value){filters[key]=value;return query;}, async limit(count){assert.equal(count,1); return {data:rows,error};} };
    return query;
  }};
  return {db,filters};
}
test('顧客・担当者・開始終了時刻が同じ予定を組織内に限定して検出する', async () => {
  const {db,filters}=database([{id:'existing'}]);
  assert(await hasDuplicateSchedule(db,'org','employee','customer','start','end'));
  assert.deepEqual(filters,{organization_id:'org',employee_id:'employee',customer_id:'customer',starts_at:'start',ends_at:'end'});
});
test('重複なし・顧客未選択は警告せず、照会失敗は登録を進めない', async () => {
  assert.equal(await hasDuplicateSchedule(database([]).db,'o','e','c','s','t'),false);
  assert.equal(await hasDuplicateSchedule(null,'o','e','','s','t'),false);
  await assert.rejects(()=>hasDuplicateSchedule(database(null,{message:'failed'}).db,'o','e','c','s','t'),/既存の予定を確認できません/);
});
test('重複の確認はその顧客と時間にだけ有効', () => {
  const key=scheduleDuplicateKey('c','s','t');
  assert.equal(key,scheduleDuplicateKey('c','s','t'));
  for (const args of [['other','s','t'],['c','other','t'],['c','s','other']]) assert.notEqual(key,scheduleDuplicateKey(...args));
});
