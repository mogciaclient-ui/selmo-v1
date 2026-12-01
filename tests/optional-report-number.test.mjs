import test from 'node:test';
import assert from 'node:assert/strict';
import { optionalNumberPattern } from '../src/domain/activities/number-fields.ts';
import { optionalReportNumber } from '../src/domain/activities/optional-number.ts';

test('該当なしの横棒を0へ変換せず保存できる', () => {
  assert.equal(optionalReportNumber.parse('-'), '-');
  assert.equal(optionalReportNumber.parse('0'), 0);
  assert.equal(optionalReportNumber.parse('12000'), 12000);
  assert.equal(optionalReportNumber.parse(''), '');
});
test('負数・小数・数値でない文字は受け付けない', () => {
  for (const value of ['-1', '1.5', 'abc', '--']) assert.equal(optionalReportNumber.safeParse(value).success, false);
});

test('ブラウザーの数値欄のpatternはUnicode vモードでも有効', () => {
  const pattern = new RegExp(`^(?:${optionalNumberPattern})$`, 'v');
  for (const value of ['-', '0', '12000']) assert(pattern.test(value));
  for (const value of ['-1', '1.5', 'abc']) assert(!pattern.test(value));
});
