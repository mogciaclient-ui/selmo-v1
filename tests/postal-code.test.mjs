import test from 'node:test';
import assert from 'node:assert/strict';
import { formatPostalCode, postalDigits, validPostalCode } from '../src/domain/customers/postal-code.ts';

test('郵便番号は半角・ハイフン付きに統一し先頭の0を維持する', () => {
  for (const value of ['0790177', '079-0177', '０７９－０１７７']) {
    assert.equal(formatPostalCode(value), '079-0177');
    assert.equal(postalDigits(value), '0790177');
  }
});
test('空欄は許容し、不完全な番号・桁数超過は保存しない', () => {
  assert.equal(validPostalCode(formatPostalCode('')), true);
  for (const value of ['123', '123456', '12345678']) assert.equal(validPostalCode(formatPostalCode(value)), false);
  assert.equal(formatPostalCode('1234'), '123-4');
});
