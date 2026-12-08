import test from 'node:test';
import assert from 'node:assert/strict';
import {createActionPlanAutosave} from '../src/domain/action-plan/autosave.ts';
const deferred=()=>{let resolve;const promise=new Promise(r=>{resolve=r});return {promise,resolve};};
test('結果の入力時には移動通知せず、サーバー保存に成功してから移動通知する',async()=>{
  const request=deferred();const moved=[];const statuses=[];
  const saver=createActionPlanAutosave({version:'v1',result:'',save:()=>request.promise,onStatus:s=>statuses.push(s.kind),onSaved:(...args)=>moved.push(args),delay:60000});
  saver.edit('boardResult','△');assert.deepEqual(moved,[]);
  const saving=saver.flush();assert.deepEqual(moved,[]);assert.equal(statuses.at(-1),'saving');
  request.resolve({success:true,updatedAt:'v2'});await saving;
  assert.deepEqual(moved,[['△','v2']]);assert.equal(saver.hasPending(),false);assert.equal(statuses.at(-1),'saved');saver.dispose();
});
test('保存中の追加入力を失わず、同じ行の要求を直列化して最新の版で保存する',async()=>{
  const request=deferred();const calls=[];const moved=[];
  const saver=createActionPlanAutosave({version:'v1',result:'',delay:60000,onStatus:()=>{},onSaved:(...args)=>moved.push(args),save:(version,patch)=>{calls.push([version,patch]);return calls.length===1?request.promise:Promise.resolve({success:true,updatedAt:'v3'});}});
  saver.edit('boardResult','◯');const saving=saver.flush();
  saver.edit('boardResult','△');saver.edit('profit','12000');
  assert.equal(calls.length,1);
  request.resolve({success:true,updatedAt:'v2'});await saving;
  assert.deepEqual(calls,[['v1',{boardResult:'◯'}],['v2',{boardResult:'△',profit:'12000'}]]);
  assert.deepEqual(moved,[['◯','v2'],['△','v3']]);assert.equal(saver.hasPending(),false);saver.dispose();
});
test('保存失敗時は入力と位置を維持し、再試行で保存できる',async()=>{
  let failed=true;const moved=[];const statuses=[];const calls=[];
  const saver=createActionPlanAutosave({version:'v1',result:'',delay:60000,onStatus:s=>statuses.push(s),onSaved:(...args)=>moved.push(args),save:async(version,patch)=>{calls.push([version,patch]);return failed?{message:'通信エラー'}:{success:true,updatedAt:'v2'};}});
  saver.edit('boardResult','済');await saver.flush();
  assert(saver.hasPending());assert.deepEqual(moved,[]);assert.equal(statuses.at(-1).kind,'error');
  failed=false;await saver.flush();assert.deepEqual(calls,[['v1',{boardResult:'済'}],['v1',{boardResult:'済'}]]);assert.deepEqual(moved,[['済','v2']]);saver.dispose();
});
test('短時間の入力はまとめて自動保存する',async()=>{
  const saved=deferred();const calls=[];
  const saver=createActionPlanAutosave({version:'v1',result:'',delay:5,onStatus:()=>{},onSaved:()=>saved.resolve(),save:async(version,patch)=>{calls.push(patch);return {success:true,updatedAt:'v2'};}});
  saver.edit('profit','1');saver.edit('profit','120');saver.edit('returnTime','18:15');
  await saved.promise;assert.deepEqual(calls,[{profit:'120',returnTime:'18:15'}]);saver.dispose();
});
