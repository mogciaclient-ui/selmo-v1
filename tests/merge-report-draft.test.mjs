import test from 'node:test';
import assert from 'node:assert/strict';
import { mergeReportDraft } from '../src/domain/activities/merge-report-draft.ts';

test('古い版で開き直しても、重ならない変更は両方保持して保存できる', () => {
  const merged = mergeReportDraft({details:'元',vendor:'元'}, {details:'元',vendor:'入力'}, {details:'保存済',vendor:'元'});
  assert.deepEqual(merged, {values:{details:'保存済',vendor:'入力'},conflicts:[]});
});
test('同じ保存の応答が失われた場合は競合にしない', () => {
  assert.deepEqual(mergeReportDraft({details:'元'}, {details:'入力'}, {details:'入力'}), {values:{details:'入力'},conflicts:[]});
});
test('新設フィールドと古い下書きは独立して扱う', () => {
  const merged = mergeReportDraft({startTime:'10:00'}, {startTime:'10:00',salesProcess:'新規'}, {startTime:'11:00'});
  assert.deepEqual(merged, {values:{startTime:'11:00',salesProcess:'新規'},conflicts:[]});
});
test('同じ項目への異なる編集は自動上書きしない', () => {
  const merged = mergeReportDraft({details:'元'}, {details:'手元'}, {details:'サーバー'});
  assert.deepEqual(merged.conflicts,['details']);
  assert.equal(merged.values.details,'手元');
});
test('保存を待つ間の追加入力も保持する', () => {
  const sent={details:'送信時',vendor:'元'};
  const merged=mergeReportDraft(sent,{details:'追加入力',vendor:'元'},{details:'送信時',vendor:'保存済'});
  assert.deepEqual(merged,{values:{details:'追加入力',vendor:'保存済'},conflicts:[]});
});
test('空欄への変更と編集済みのメタデータを保持する', () => {
  const merged=mergeReportDraft({details:'元'},{details:'',__editedFields:'["details"]'},{details:'元',__editedFields:'["vendor"]'});
  assert.equal(merged.values.details,'');
  assert.deepEqual(JSON.parse(merged.values.__editedFields),['details','vendor']);
});
