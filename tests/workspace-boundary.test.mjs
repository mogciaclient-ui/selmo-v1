import assert from 'node:assert/strict';
import test from 'node:test';
import { workspaceMemberships } from '../src/lib/workspace/membership.ts';
import { workspacePath, resolveWorkspace } from '../src/lib/workspace/paths.ts';
import { guardDatabase } from '../src/lib/seqmo/guard-database.ts';
import { scopeDatabase } from '../src/lib/workspace/database.ts';

function fakeClient() {
  const calls = [];
  const query = new Proxy({}, { get(_, key) {
    if (key === 'then') return resolve => resolve({ data: null, error: null });
    return (...args) => { calls.push([key, ...args]); return query; };
  } });
  const client = { from(table) { calls.push(['from', table]); return query; }, rpc() { throw new Error('RPC must not execute'); } };
  return { calls, client };
}

test('business links preserve workspace while auth and API paths remain shared', () => {
  assert.equal(workspacePath('axcel', '/'), '/axcel');
  assert.equal(workspacePath('sales', '/customers/123?tab=history'), '/sales/customers/123?tab=history');
  assert.equal(workspacePath('axcel', '/api/customers/export'), '/api/customers/export');
  assert.equal(workspacePath('axcel', '/login'), '/login');
  assert.equal(workspacePath('axcel', '/sales/customers'), '/sales/customers');
});

for (const workspace of ['sales', 'axcel']) {
  test(`${workspace}: reads, updates and deletes always add boundary filter`, () => {
    for (const method of ['select', 'update', 'delete']) {
      const { client, calls } = fakeClient();
      scopeDatabase(client, workspace).from('customers')[method](method === 'update' ? { name: 'Changed' } : '*').eq('id', 'other-workspace-id');
      assert.deepEqual(calls[2], ['eq', 'workspace', workspace]);
    }
  });
  test(`${workspace}: inserts and bulk upserts stamp workspace, conflicting scope is rejected`, () => {
    const { client, calls } = fakeClient();
    const db = scopeDatabase(client, workspace);
    db.from('products').insert({ name: 'Test' });
    assert.deepEqual(calls.at(-1), ['insert', { name: 'Test', workspace }]);
    db.from('products').upsert([{ name: 'One' }, { name: 'Two' }]);
    assert(calls.at(-1)[1].every(row => row.workspace === workspace));
    assert.throws(() => db.from('products').insert({ workspace: workspace === 'sales' ? 'axcel' : 'sales' }));
    assert.throws(() => db.from('products').update({ workspace }));
    assert.throws(() => db.from('unreviewed_table').select('*'));
  });
}

test('RPC cannot execute against an activity outside the workspace', async () => {
  const { client, calls } = fakeClient();
  const db = scopeDatabase(client, 'axcel');
  const result = await db.rpc('commit_activity_report_draft', { p_activity: 'sales-activity' });
  assert(result.error);
  assert(calls.some(call => call[0] === 'eq' && call[1] === 'workspace' && call[2] === 'axcel'));
  assert((await db.rpc('unknown_function', {})).error);
});

test('membership is authoritative, managers cannot cross and headquarters can choose an isolated scope', () => {
  for (const role of ['sales_rep', 'department_admin', 'department_admin_sales_rep']) {
    assert.equal(resolveWorkspace('axcel', role, 'sales'), null);
    assert.equal(resolveWorkspace('sales', role, 'axcel'), null);
    assert.equal(resolveWorkspace('axcel', role), 'axcel');
  }
  assert.equal(resolveWorkspace('sales', 'organization_admin', 'axcel'), 'axcel');
});

test('outer protection denial prevents even workspace RPC validation from starting', async () => {
  const {client,calls}=fakeClient();
  const db=guardDatabase(scopeDatabase(client,'axcel'),async()=>false,()=>{});
  const pending=db.rpc('save_activity_report_draft',{p_activity:'activity-id'});
  assert.equal(calls.length,0);
  const result=await pending;
  assert.equal(result.error.code,'SEQMO_PROTECTED');
  assert.equal(calls.length,0);
});

test('allowed workspace RPC validates its activity before executing once', async () => {
  const calls=[];
  const query={select(){return this;},eq(column,value){calls.push([column,value]);return this;},async maybeSingle(){return {data:{id:'owned-activity'},error:null};}};
  const client={from(table){assert.equal(table,'activities');return query;},async rpc(name,args){calls.push(['rpc',name,args]);return {data:'saved',error:null};}};
  const pending=scopeDatabase(client,'axcel').rpc('save_activity_report_draft',{p_activity:'owned-activity'});
  assert.equal(calls.length,0);
  assert.deepEqual(await pending,{data:'saved',error:null});
  assert.deepEqual(calls.slice(0,2),[['id','owned-activity'],['workspace','axcel']]);
  assert.equal(calls.filter(call=>call[0]==='rpc').length,1);
});

test('headquarters cannot reuse a sales department as an AXCEL registration default',()=>{
  const memberships=[{department_id:'sales-department',is_primary:true,departments:{name:'営業',workspace:'sales'}}];
  assert.equal(workspaceMemberships(memberships,'sales').length,1);
  assert.deepEqual(workspaceMemberships(memberships,'axcel'),[]);
  assert.equal(workspaceMemberships([{department_id:'axcel-department',is_primary:true,departments:[{name:'AXCEL部門',workspace:'axcel'}]}],'axcel').length,1);
});

test('department pickers retain the existing Sales name exclusion and do not exclude AXCEL departments',async()=>{
 const {departmentOptions}=await import('../src/lib/workspace/department-options.ts');
 for(const workspace of ['sales','axcel']){
  const calls=[];const query=new Proxy({}, {get:(_,method)=>(...args)=>{calls.push([method,...args]);return query;}});
  const db={from:table=>{assert.equal(table,'departments');return query;}};
  departmentOptions({db,workspace,organizationId:'org'});
  assert.deepEqual(calls.filter(c=>c[0]==='not'),workspace==='sales'?[['not','name','ilike','%axcel%']]:[]);
  assert(calls.some(c=>c[0]==='eq'&&c[1]==='organization_id'&&c[2]==='org'));
 }
});

test('workspace navigation is available to granted Sales managers without admitting AXCEL-only accounts',async()=>{const {canSwitchWorkspaces}=await import('../src/lib/workspace/membership.ts');for(const role of ['department_admin_sales_rep','department_admin','sales_rep']){assert.equal(canSwitchWorkspaces('sales',role,true),true);assert.equal(canSwitchWorkspaces('sales',role,false),false);assert.equal(canSwitchWorkspaces('axcel',role,true),false);assert.equal(canSwitchWorkspaces('axcel',role,false),false);}assert.equal(canSwitchWorkspaces('sales','organization_admin',false),true);assert.equal(canSwitchWorkspaces('axcel','organization_admin',false),true);});
