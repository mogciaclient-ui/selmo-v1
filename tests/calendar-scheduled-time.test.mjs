import test from 'node:test';
import assert from 'node:assert/strict';
import {hasCalendarStartTime} from '../src/domain/calendar/scheduled-time.ts';
test('開始時刻未定の予定はカレンダーの表示対象から外す',()=>{
  assert.equal(hasCalendarStartTime({scheduleDetails:{timeUndecided:true}}),false);
  assert.equal(hasCalendarStartTime({scheduleDetails:{timeUndecided:false}}),true);
});
test('終了時刻だけ未定の予定と従来の時刻あり予定は表示する',()=>{
  assert.equal(hasCalendarStartTime({scheduleDetails:{endTimeUndecided:true}}),true);
  assert.equal(hasCalendarStartTime({}),true);
});
