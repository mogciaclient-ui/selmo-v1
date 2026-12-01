import test from 'node:test';
import assert from 'node:assert/strict';
import { timeOptions } from '../src/domain/schedules/time-options.ts';

test('訪問実績は15分単位、アポ予定は30分単位で1日分を選択できる', () => {
  const actual = timeOptions(15), planned = timeOptions(30);
  assert.equal(actual.length, 96);
  assert.equal(planned.length, 48);
  assert.deepEqual(actual.slice(36, 40), ['09:00', '09:15', '09:30', '09:45']);
  assert.deepEqual(planned.slice(18, 20), ['09:00', '09:30']);
  assert.equal(actual.at(-1), '23:45');
  assert.equal(planned.at(-1), '23:30');
});
test('登録済みの端数時刻を丸めず保持し、通常の時刻は重複しない', () => {
  assert(timeOptions(30, '09:17').includes('09:17'));
  assert.equal(timeOptions(30, '09:30').length, 48);
  assert.equal(timeOptions(30, '24:00').length, 48);
});
