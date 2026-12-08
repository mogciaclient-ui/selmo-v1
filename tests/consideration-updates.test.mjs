import test from 'node:test';
import assert from 'node:assert/strict';
import {customerMunicipality} from '../src/domain/customers/municipality.ts';
import {opportunityNextActionDates,nextActionOverdue} from '../src/domain/opportunities/next-action.ts';
import {getOpportunityNextActions} from '../src/infrastructure/supabase/opportunity-next-actions.ts';
test('顧客住所は市町村まで表示し、番地や建物は含めない',()=>{
  for(const [address,expected] of [['佐賀県西松浦郡有田町戸矢乙990-1','西松浦郡有田町'],['福岡県福岡市博多区博多駅前1-1','福岡市'],['〒840-0001 佐賀県佐賀市巨勢町1-1','佐賀市'],['東京都新宿区西新宿2-1','新宿区'],['三重県四日市市諏訪町1-1','四日市市'],['千葉県市川市八幡1-1','市川市'],['大分市大字1-1','大分市'],['番地だけ123',''],['',''],[null,'']])assert.equal(customerMunicipality(address),expected,address);
});
const opportunity={id:'case',employee_id:'owner',source_activity_id:'source'};
const activity=(id,date,report,extra={})=>({id,employee_id:'owner',starts_at:date+'T01:00:00Z',updated_at:date+'T02:00:00Z',status:'completed',common_report:{registrationType:'actual',activityStatus:'提案中',...report},schedule_details:{opportunityId:'case'},...extra});
test('次回日付は受注予定日ではなく最新の紐づく活動報告から取得し、カレンダー表示チェックとは独立する',()=>{
  const dates=opportunityNextActionDates([opportunity],[activity('old','2026-12-01',{nextVisitDate:'2026-12-03'}),activity('new','2026-12-09',{nextVisitDate:'2026-12-15',showNextActionOnCalendar:false}),activity('other','2026-12-10',{nextVisitDate:'2099-01-01'},{employee_id:'someone'})]);
  assert.equal(dates.get('case'),'2026-12-15');
});
test('最新報告で日付がなくなったら、古い日付を復活させない',()=>{
  assert.equal(opportunityNextActionDates([opportunity],[activity('old','2026-12-01',{nextVisitDate:'2026-12-03'}),activity('new','2026-12-09',{nextVisitDate:''})]).has('case'),false);
  assert.equal(opportunityNextActionDates([opportunity],[activity('source','2026-12-09',{nextVisitDate:'2026-12-15'},{schedule_details:null})]).get('case'),'2026-12-15');
});
test('当日は期限超過にせず前日以前だけを警告する',()=>{
  assert.equal(nextActionOverdue('2026-12-08','2026-12-09'),true);
  assert.equal(nextActionOverdue('2026-12-09','2026-12-09'),false);
  assert.equal(nextActionOverdue(undefined,'2026-12-09'),false);
});
test('次回アクションの読み込みは組織と対象案件に限定する',async()=>{
  const calls=[];const query={select(){return query},eq(...a){calls.push(['eq',...a]);return query},not(){return query},or(...a){calls.push(['or',...a]);return query},order(){return query},async range(){return {data:[activity('source','2026-12-09',{nextVisitDate:'2026-12-15'})],error:null}}};
  const dates=await getOpportunityNextActions({from(){return query}},'org',[opportunity]);
  assert.equal(dates.get('case'),'2026-12-15');
  assert.deepEqual(calls[0],['eq','organization_id','org']);
  assert(calls[1][1].includes('opportunityId.in.(case)'));assert(calls[1][1].includes('id.in.(source)'));
});

test('同行活動の次回アクション日も紐づく検討案件へ反映する',()=>{
  const dates=opportunityNextActionDates([opportunity],[activity('escort','2026-12-09',{salesType:'IT同行活動',nextVisitDate:'2026-12-18',showNextActionOnCalendar:false})]);
  assert.equal(dates.get('case'),'2026-12-18');
});
