import test from 'node:test';
import assert from 'node:assert/strict';
import {boardPatchSchema,boardValues,boardValueLabel} from '../src/domain/action-plan/fields.ts';
import {getActionPlan} from '../src/infrastructure/supabase/action-plan-repository.ts';
test('行動予定表は予定項目と結果を受け付け、SFA完了や担当者の付け替えは受け付けない',()=>{
  const value={fieldOwner:'現場',companionOwner:'NTT現場',vehicle:'車両',startTime:'09:30',returnTime:'18:15',category:'gup',visitType:'revisit',boardResult:'△',axcelResult:'◯',hikariResult:'済',electricityResult:'―',faxResult:'ｴﾙｶﾞﾅ',profit:'12000'};
  assert.deepEqual(boardPatchSchema.parse(value),value);
  for(const patch of [{status:'completed'},{result:'完了'},{employee_id:'someone'},{customer_id:'someone'},{profit:'NaN'},{returnTime:'25:00'},{boardResult:'不明'},{category:'sales'}]) assert.equal(boardPatchSchema.safeParse(patch).success,false);
});
test('スケジュールの入力内容を予定表の同じ項目に反映する',()=>{
  const values=boardValues({id:'id',updatedAt:'now',startsAt:'2026-12-09T00:30:00Z',endsAt:'2026-12-09T00:31:00Z',ownerName:'担当',customerName:'顧客',customerId:'customer',details:{fieldOwner:'現場',companionOwner:'同行',appointmentOwner:'アポ',splitOwner:'折半',informationOwner:'情報',vehicle:'車両',area:'佐賀市',customerContact:'客先担当',category:'gup',visitType:'revisit',boardResult:'△'}});
  assert.equal(values.startTime,'09:30');assert.equal(values.vehicle,'車両');assert.equal(values.customerContact,'客先担当');assert.equal(values.boardResult,'△');assert.equal(boardValueLabel('category',values.category),'GUP');assert.equal(boardValueLabel('visitType',values.visitType),'再訪');
});
test('全員の予定取得も組織と日本時間の日付に限定する',async()=>{
  const filters=[];const query={select(){return query},eq(...args){filters.push(['eq',...args]);return query},gte(...args){filters.push(['gte',...args]);return query},lt(...args){filters.push(['lt',...args]);return query},not(){return query},order(){return query},async range(){return {data:[],error:null}}};
  assert.deepEqual(await getActionPlan({organizationId:'org',db:{from(table){assert.equal(table,'activities');return query}}},'2026-12-09'),[]);
  assert.deepEqual(filters,[['eq','organization_id','org'],['gte','starts_at','2026-12-08T15:00:00.000Z'],['lt','starts_at','2026-12-09T15:00:00.000Z']]);
});

test('未入力を上にし、結果を保存した予定は下に並ぶ。更新時刻で並べ替えない',async()=>{
  const {sortActionPlanRows}=await import('../src/domain/action-plan/fields.ts');
  const row=(id,ownerName,boardResult)=>({id,ownerName,startsAt:'2026-12-09T01:00:00Z',updatedAt:'2026-12-09T00:00:00Z',endsAt:'2026-12-09T02:00:00Z',customerName:'顧客',customerId:null,details:{boardResult}});
  const a=row('a','A',''),b=row('b','B',''),c=row('c','C','◯');
  const rows=[a,b,c];
  assert.deepEqual(sortActionPlanRows(rows).map(r=>r.id),['a','b','c']);
  assert.deepEqual(sortActionPlanRows([{...a,details:{boardResult:'△'},updatedAt:'2099-01-01T00:00:00Z'},b,c]).map(r=>r.id),['b','a','c']);
  assert.deepEqual(sortActionPlanRows([{...a,details:{boardResult:'△'}},b,{...c,details:{boardResult:''}}]).map(r=>r.id),['b','c','a']);
  assert.equal(rows[0],a);
});
test('目的・訪問・エリアはスケジュールからの表示項目',async()=>{
  const {scheduleDisplayFields}=await import('../src/domain/action-plan/fields.ts');
  for(const key of ['category','visitType','area'])assert(scheduleDisplayFields.includes(key));
  for(const key of ['boardResult','returnTime','profit'])assert(!scheduleDisplayFields.includes(key));
});
