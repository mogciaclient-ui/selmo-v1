import assert from 'node:assert/strict';
import { randomUUID, randomBytes } from 'node:crypto';
import { createClient } from '@supabase/supabase-js';
import { cert, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { canSwitchDevelopmentRole } from '../src/lib/auth/development-role.ts';
import { scopeDatabase } from '../src/lib/workspace/database.ts';
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || 'playwright');
const base = process.env.VERIFY_BASE_URL || 'http://127.0.0.1:3000';
const raw = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SECRET_KEY);
const auth = getAuth(initializeApp({ credential: cert({ projectId: process.env.FIREBASE_PROJECT_ID, clientEmail: process.env.FIREBASE_CLIENT_EMAIL, privateKey: process.env.FIREBASE_PRIVATE_KEY.replace(/\\n/g, '\n') }) }));
const tag = `workspace-e2e-${randomBytes(5).toString('hex')}`;
const users = [];
let browser;
function checked(result) { if (result.error) throw new Error(result.error.message); return result.data; }
const admin = checked(await raw.from('app_users').select('id,firebase_uid,organization_id,employee_id,workspace').eq('role','organization_admin').eq('status','active').order('created_at').limit(1).single());
const org = admin.organization_id;
const departments = checked(await raw.from('departments').select('id,name,workspace').eq('organization_id', org));
const scopes = {};
for (const workspace of ['sales','axcel']) {
  const headers = { 'x-selmo-workspace': workspace };
  scopes[workspace] = scopeDatabase(createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SECRET_KEY, { global: { headers } }), workspace);
}
async function login(uid) {
  const context = await browser.newContext({ viewport: { width:1440, height:1000 } });
  const token = await auth.createCustomToken(uid);
  const identityResponse = await fetch(`https://identitytoolkit.googleapis.com/v1/accounts:signInWithCustomToken?key=${encodeURIComponent(process.env.NEXT_PUBLIC_FIREBASE_API_KEY)}`, { method:'POST', headers:{'content-type':'application/json'}, body:JSON.stringify({ token,returnSecureToken:true }) });
  const identity = await identityResponse.json();
  assert(identity.idToken, 'Firebase custom-token sign-in failed');
  const session = await context.request.post(`${base}/api/auth/session`, { headers:{origin:base},data:{idToken:identity.idToken} });
  assert.equal(session.status(),200,'Application session login failed');
  if (base.startsWith('http:')) await context.addCookies((await context.cookies()).map(c=>({...c,secure:false})));
  return context;
}
async function visit(page,path) {
  const response = await page.goto(base+path, {waitUntil:'domcontentloaded'});
  assert.equal(response.status(),200,`Page failed: ${path}`);
  await page.getByRole('heading').first().waitFor();
  assert(!await page.getByText('Application error', {exact:false}).count(),path);
}
try {
  const ready = await fetch(base+'/login');
  assert(ready.ok && (await ready.text()).includes('selmo.'),'VERIFY_BASE_URL must point to the selmo application');
  browser = await chromium.launch({ headless:true, executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE });
  const errors=[];
  for (const workspace of ['sales','axcel']) {
    const department = departments.find(d=>d.workspace===workspace && (workspace==='axcel'||d.name==='営業')) || departments.find(d=>d.workspace===workspace);
    assert(department, `${workspace} department missing`);
    const uid=(await auth.createUser({email:`${tag}-${workspace}@example.com`,emailVerified:true})).uid;
    const employee=randomUUID(),user=randomUUID(),customer=randomUUID();
    const fixture={workspace,uid,employee,user,customer,department:department.id}; users.push(fixture);
    checked(await scopes[workspace].from('employees').insert({id:employee,organization_id:org,name:`${tag}-${workspace}`,primary_department_id:department.id,status:'active'}));
    checked(await scopes[workspace].from('app_users').insert({id:user,firebase_uid:uid,organization_id:org,employee_id:employee,email:`${tag}-${workspace}@example.com`,role:'sales_rep',status:'active'}));
    checked(await scopes[workspace].from('app_user_departments').insert({app_user_id:user,department_id:department.id,is_primary:true}));
    checked(await scopes[workspace].from('customers').insert({id:customer,organization_id:org,department_id:department.id,assigned_employee_id:employee,name:`${tag}-${workspace}`}));
  }
  for (const fixture of process.env.VERIFY_ADMIN_ONLY === '1' ? [] : users) {
    const workspace=fixture.workspace,other=workspace==='sales'?'axcel':'sales';
    const context=await login(fixture.uid); const page=await context.newPage();page.on('pageerror',error=>errors.push(error.message));
    const legacy=await context.request.get(base+'/',{maxRedirects:0});
    const legacyBody=await legacy.text();
    assert(legacy.headers().location===`/${workspace}` || legacyBody.includes(`NEXT_REDIRECT;replace;/${workspace};`), 'Legacy entry must redirect to home workspace');
    for (const path of ['', '/action-plan','/customers','/opportunities','/targets','/results','/analysis','/checksheets']) {
      await visit(page,`/${workspace}${path}`);
      assert(new URL(page.url()).pathname.startsWith(`/${workspace}`),`Lost workspace on ${path}`);
    }
    console.log(`PASS ${workspace}: 8 main pages`);
    await visit(page,`/${workspace}/customers?searched=1&customerName=${tag}`);
    await page.getByRole('link',{name:`${tag}-${workspace}`,exact:true}).first().waitFor();
    assert.equal(await page.getByRole('link',{name:`${tag}-${other}`,exact:true}).count(),0);
    // Exercise the actual GET search form and a client-side menu transition.
    const search=page.locator('form').filter({has:page.locator('[name="customerName"]')}).first();
    await search.locator('[name="customerName"]').fill(`${tag}-${workspace}`);
    await search.getByRole('button',{name:'この条件で検索',exact:true}).click();
    await page.waitForURL(url=>url.pathname===`/${workspace}/customers`&&url.searchParams.get('customerName')===`${tag}-${workspace}`);
    const menu=page.locator(`nav a[href="/${workspace}/targets"]`).first();await menu.click();await page.waitForURL(`**/${workspace}/targets`);
    // Shared API uses membership without Referer; internal scope headers are discarded.
    const csv=await context.request.get(base+'/api/customers/export',{headers:{'x-selmo-workspace':other}});
    assert.equal(csv.status(),200); const content=await csv.text();assert(content.includes(`${tag}-${workspace}`));assert(!content.includes(`${tag}-${other}`));
    const forbidden=await context.request.get(`${base}/${other}/customers`);
    assert(forbidden.status()===404 || (await forbidden.text()).includes('NEXT_HTTP_ERROR_FALLBACK;404'),'Other workspace must be rejected');
    const detail=await context.request.get(`${base}/${workspace}/customers/${users.find(u=>u.workspace===other).customer}`);
    assert(detail.status()===404 || (await detail.text()).includes('NEXT_HTTP_ERROR_FALLBACK;404'),'Other workspace UUID must be rejected');
    console.log(`PASS ${workspace}: scoped search, menu, CSV, spoofed header rejection, other workspace / UUID rejection`);
    await visit(page,`/${workspace}/analysis`);
    const daily=page.locator('form').filter({has:page.locator('[name="newCalls"]')}).first();
    await daily.locator('[name="newCalls"]').fill('7');
    await daily.getByRole('button',{name:'日報を保存',exact:true}).click();
    await page.getByRole('status').filter({hasText:'個人日報を保存しました。'}).waitFor();
    const saved=checked(await raw.from('personal_daily_reports').select('workspace,new_calls').eq('employee_id',fixture.employee).single());
    assert.equal(saved.workspace,workspace);assert.equal(saved.new_calls,7);
    await page.reload();assert.equal(await page.locator('[name="newCalls"]').first().inputValue(),'7');
    console.log(`PASS ${workspace}: daily report Server Action save and reload`);
    await context.close();
  }
  const context=await login(admin.firebase_uid),page=await context.newPage();page.on('pageerror',error=>errors.push(error.message));
  for (const workspace of ['sales','axcel']) {
    await visit(page,`/${workspace}/customers?searched=1&customerName=${tag}`);
    assert((await page.locator('body').innerText()).includes(`${tag}-${workspace}`));
    assert(!(await page.locator('main').last().innerText()).includes(`${tag}-${workspace==='sales'?'axcel':'sales'}`));
    await visit(page,`/${workspace}/users`);
    assert((await page.locator('main').last().innerText()).includes(`${tag}-${workspace}`));
    await page.getByRole('button',{name:'ユーザーを追加',exact:true}).click();
    const userDialog=page.locator('dialog[open]');
    const email=`${tag}-${workspace}-ui@example.com`;
    await userDialog.locator('[name="name"]').fill(`${tag}-${workspace}-ui`);
    await userDialog.locator('[name="email"]').fill(email);
    await userDialog.getByRole('button',{name:'追加する',exact:true}).click();
    await userDialog.waitFor({state:'hidden'});
    const newUser=checked(await raw.from('app_users').select('id,employee_id,firebase_uid,workspace').eq('email',email).single());
    users.push({user:newUser.id,employee:newUser.employee_id,uid:newUser.firebase_uid});
    assert.equal(newUser.workspace,workspace);
    if(workspace==='axcel') {
      await visit(page,'/axcel/customers');
      await page.getByRole('button',{name:'顧客を追加',exact:true}).click();
      const customerDialog=page.locator('dialog[open]');
      await customerDialog.locator('[name="name"]').fill(`${tag}-axcel-ui`);
      await customerDialog.getByRole('button',{name:'顧客を登録する',exact:true}).click();
      await page.waitForURL(url=>url.pathname.startsWith('/axcel/customers/'));
      const customer=checked(await raw.from('customers').select('workspace,assigned_employee_id').eq('name',`${tag}-axcel-ui`).single());
      assert.equal(customer.workspace,'axcel');assert.equal(customer.assigned_employee_id,null);
      console.log('PASS headquarters axcel: customer registration and scoped detail navigation');
    }
    // Save through a real Server Action, using the same name in both catalogs.
    await page.getByRole('navigation',{name:'部門切り替え'}).getByRole('link',{name:workspace==='sales'?'AXCEL':'SALES',exact:true}).click();
    await page.waitForURL(url=>url.pathname===`/${workspace==='sales'?'axcel':'sales'}`);
    const switched=workspace==='sales'?'axcel':'sales';
    await page.locator(`a[href="/${switched}/customers"]`).first().waitFor();
    await page.getByRole('navigation',{name:'部門切り替え'}).getByRole('link',{name:workspace.toUpperCase(),exact:true}).click();
    await page.waitForURL(url=>url.pathname===`/${workspace}`);
    await visit(page,`/${workspace}/products`);
    await page.getByRole('button',{name:'商材登録',exact:true}).click();
    const dialog=page.locator('dialog[open]');await dialog.locator('[name="name"]').fill(tag);
    await dialog.getByRole('button',{name:'保存する',exact:true}).click();await dialog.waitFor({state:'hidden'});
    const products=checked(await raw.from('products').select('id,workspace').eq('organization_id',org).eq('name',tag).eq('workspace',workspace));
    assert.equal(products.length,1);
    await page.reload();assert((await page.locator('main').last().innerText()).includes(tag));
    console.log(`PASS headquarters ${workspace}: isolated customers/users, product Server Action save and reload`);
  }
  // Database rejects a direct cross-workspace assignment, not merely hidden UI.
  const axcel=users.find(u=>u.workspace==='axcel'),sales=users.find(u=>u.workspace==='sales');
  const bad=await scopes.axcel.from('customers').update({assigned_employee_id:sales.employee}).eq('id',axcel.customer);
  assert(bad.error?.message.includes('Cross-workspace'), 'DB must reject cross-workspace employee assignment');
  const managers=checked(await raw.from('app_users').select('firebase_uid,role').eq('organization_id',org).eq('status','active').eq('role','organization_admin'));
  const manager=managers.find(user=>canSwitchDevelopmentRole(user.firebase_uid,user.role));
  if(manager) {
    const managerContext=await login(manager.firebase_uid);
    await managerContext.addCookies([{name:'selmo_legacy_ui',value:manager.firebase_uid,url:base}]);
    const managerPage=await managerContext.newPage();managerPage.on('pageerror',error=>errors.push(error.message));
    for(const workspace of ['sales','axcel']) {
      await visit(managerPage,`/${workspace}/dashboard`);
      await visit(managerPage,`/${workspace}/reports`);
      const other=workspace==='sales'?'axcel':'sales';
      await managerPage.getByRole('navigation',{name:'部門切り替え'}).getByRole('link',{name:other.toUpperCase(),exact:true}).click();
      await managerPage.waitForURL(url=>url.pathname===`/${other}/dashboard`);
      await managerPage.locator(`aside a[href="/${other}/customers"]`).first().waitFor();
    }
    await managerContext.close();
    console.log('PASS manager console: sales/axcel dashboards, reports and cross-workspace redirect preservation');
  }
  assert.equal(errors.length,0,errors.join('\n'));
  await context.close();
  console.log('PASS workspace end-to-end verification; temporary fixtures will be removed');
} finally {
  if(browser)await browser.close();
  // Only delete records created by this run, identified by IDs or its unique marker.
  for(const table of ['products','customers']) {
    const result=await raw.from(table).delete().eq('organization_id',org).like('name',`${tag}%`);
    if(result.error)console.error(`Cleanup ${table}: ${result.error.message}`);
  }
  for(const user of users.reverse()) {
    checked(await raw.from('app_users').delete().eq('id',user.user));
    checked(await raw.from('employees').delete().eq('id',user.employee));
    await auth.deleteUser(user.uid).catch(error=>{if(error.code!=='auth/user-not-found')throw error;});
  }
}
