import test from 'node:test';
import assert from 'node:assert/strict';
import { reportDraftValues } from '../src/domain/activities/report-draft.ts';
import { reportFormValues, sameReportValues, editedReportFields } from '../src/domain/activities/report-form-values.ts';

test('下書きは未完成のフォーム・長文の貼り付け・該当なしを保持できる', () => {
  const values = { negotiator: '', currentLeaseFee: '-', details: '活動詳細', aiTranscript: '文字起こし\n'.repeat(5000), showNextActionOnCalendar: '', __productRows: JSON.stringify([{ id: 1, name: '', amount: '', quantity: '' }]) };
  assert.deepEqual(reportDraftValues.parse(values), values);
});
test('壊れた商材・無効な画面切替値・過大な下書きを保存しない', () => {
  for (const values of [{ __productRows: '{' }, { __productRows: '[]' }, { salesType: 'unknown' }, { activityStatus: 'unknown' }, { registrationType: 'unknown' }, { details: 'x'.repeat(100001) }]) assert.equal(reportDraftValues.safeParse(values).success, false);
});
test('登録済みの個別項目と複数商材・主商材・チェックを編集時に復元する', () => {
  const values = reportFormValues({ activityStatus: '受注', products: [{ name: '商材A', amount: '100', quantity: '1' }, { name: '商材B', amount: '200', quantity: '2', main: true }], showNextActionOnCalendar: true }, { negotiator: '田中', currentLeaseFee: '-', stayMinutes: 30 });
  assert.equal(values.negotiator, '田中'); assert.equal(values.currentLeaseFee, '-'); assert.equal(values.stayMinutes, '30');
  assert.equal(values.__mainId, '2'); assert.equal(values.__perProduct, '1'); assert.equal(values.showNextActionOnCalendar, '1');
  assert.equal(JSON.parse(values.__productRows)[1].name, '商材B');
});
test('AXCEL受注理由と失注内容を編集・下書き復元時に保持する', () => {
  const values = reportFormValues({ axcelOrderReason: 'AXCEL受注無し', axcelLossDetail: '商談相手が決裁者でない' }, {});
  assert.equal(values.axcelOrderReason, 'AXCEL受注無し');
  assert.equal(values.axcelLossDetail, '商談相手が決裁者でない');
  assert.deepEqual(reportDraftValues.parse(values), values);
});

test('保存完了の再確認はJSONのキー順に左右されず空欄と未保存を区別する', () => {
  assert(sameReportValues({ details: '本文', vendor: '' }, { vendor: '', details: '本文' }));
  assert(!sameReportValues({ details: '変更後' }, { details: '変更前' }));
  assert(!sameReportValues({ details: '' }, {}));
});

test('予定の未入力項目は再訪問時に引き継ぎ、利用者が空にした項目は維持する', () => {
  assert(!editedReportFields({ model: '', product: '複合機' }).includes('model'));
  assert(editedReportFields({ model: '', product: '複合機' }).includes('product'));
  const draft = { model: '', vendor: '', __editedFields: JSON.stringify(['model']) };
  const edited = editedReportFields(draft, draft);
  assert(edited.includes('model')); assert(!edited.includes('vendor'));
  assert(editedReportFields({ model: '' }, { model: '' }).includes('model'));
});
