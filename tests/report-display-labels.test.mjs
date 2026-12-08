import test from 'node:test';
import assert from 'node:assert/strict';
import {reportRowsFor,commonLabels,individualLabels} from '../src/domain/activities/report-display.ts';
test('活動詳細の項目名と内部の選択値を日本語で表示する',()=>{
  const rows=reportRowsFor({registrationType:'actual',endTime:'18:00',showNextActionOnCalendar:true,nextActionDate:'2026-12-12',activityStatus:'completed'},commonLabels);
  assert.deepEqual(rows,[['登録区分','活動実績'],['終了時間','18:00'],['次回アクションをカレンダーに表示','表示する'],['次回アクション日','2026-12-12'],['ステータス','実施済み']]);
  assert.deepEqual(reportRowsFor({dealStage:'proposal'},individualLabels),[['商談ステージ','提案']]);
});
test('内部ID・下書きメタデータ・未定義の英語キーを画面へ漏らさない',()=>{
  const rows=reportRowsFor({activityOwnerId:'uuid',__editedFields:'[]',schemaVersion:'2',unknownInternalField:'value',endTime:'18:00',備考:'日本語の追加項目'},commonLabels);
  assert.deepEqual(rows,[['終了時間','18:00'],['備考','日本語の追加項目']]);
  assert.deepEqual(reportRowsFor({showNextActionOnCalendar:false},commonLabels),[['次回アクションをカレンダーに表示','表示しない']]);
});
