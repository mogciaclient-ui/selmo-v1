import test from 'node:test';
import assert from 'node:assert/strict';
import { replayAvailable } from '../src/lib/seqmo/replay-availability.ts';
test('monitoring capability checks are deduplicated and expire without sharing across projects',async t=>{
 let calls=0,now=1000;
 t.mock.method(Date,'now',()=>now);
 t.mock.method(globalThis,'fetch',async()=>{calls++;return Response.json({enabled:true})});
 const settings={endpoint:'https://monitor.example',projectId:'a',ingestKey:'test-a'};
 assert.deepEqual(await Promise.all([replayAvailable(settings),replayAvailable(settings)]),[true,true]);assert.equal(calls,1);
 await replayAvailable({...settings,projectId:'b'});assert.equal(calls,2);
 now+=30001;await replayAvailable(settings);assert.equal(calls,3);
});
test('monitoring errors fail closed for replay and do not escape into business operations',async t=>{
 t.mock.method(globalThis,'fetch',async()=>{throw Error('offline')});
 assert.equal(await replayAvailable({endpoint:'https://offline.example',projectId:'c',ingestKey:'test-c'}),false);
});
