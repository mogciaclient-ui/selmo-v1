import test from 'node:test';
import assert from 'node:assert/strict';
import { loadReportDraft } from '../src/lib/activities/load-report-draft.ts';
function fake(data, error=null) {
 const filters=[];
 const query={select(){return query},eq(key,value){filters.push([key,value]);return query},async maybeSingle(){return {data,error}}};
 return {db:{from(table){assert.equal(table,'activity_report_drafts');return query}},filters};
}
test('server-rendered draft preserves revision, base and user/org/activity scope',async()=>{
 const fixture=fake({payload:{details:'saved',__editedFields:'["details"]'},revision:7,updated_at:'now'});
 assert.deepEqual(await loadReportDraft(fixture.db,'org','employee','activity','base'),{base:'base',draft:{values:{details:'saved',__editedFields:'["details"]'},revision:7,updated_at:'now'}});
 assert.deepEqual(fixture.filters,[['activity_id','activity'],['organization_id','org'],['employee_id','employee']]);
});
test('no draft is a valid initial state; failures never become a blank editable form',async()=>{
 assert.deepEqual(await loadReportDraft(fake(null).db,'o','e','a','base'),{base:'base',draft:null});
 for(const fixture of [fake(null,{message:'unavailable'}),fake({payload:{salesType:'invalid'},revision:1})]){
  await assert.rejects(()=>loadReportDraft(fixture.db,'o','e','a','base'),/下書きを読み込めません/);
 }
});
