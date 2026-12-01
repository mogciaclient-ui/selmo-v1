import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import { createClient } from '@supabase/supabase-js';
import { cert, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { managerNavGroups } from '../src/components/layout/manager-nav.ts';
const { chromium, devices } = await import(process.env.PLAYWRIGHT_MODULE || 'playwright');
const base = process.env.VERIFY_BASE_URL || 'http://127.0.0.1:3000';
const db = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SECRET_KEY);
const auth = getAuth(initializeApp({ credential: cert({ projectId: process.env.FIREBASE_PROJECT_ID, clientEmail: process.env.FIREBASE_CLIENT_EMAIL, privateKey: process.env.FIREBASE_PRIVATE_KEY.replace(/\\n/g, '\n') }) }));
const menus = managerNavGroups('organization_admin').flatMap(group => group.items);
assert.deepEqual(menus.map(menu => menu.number), menus.map((_, index) => String(index + 1).padStart(2, '0')));
async function pages(dir) {
  const out = [];
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    if (entry.isDirectory()) out.push(...await pages(`${dir}/${entry.name}`));
    else if (entry.name === 'page.tsx') out.push(`${dir}/${entry.name}`);
  }
  return out;
}
const pageMappings = [];
for (const file of await pages('src/app')) {
  const source = await readFile(file, 'utf8');
  const active = source.match(/<AppShell\s+active="([^"]*)"/);
  if (!active) continue;
  const path = file.slice('src/app'.length).replace(/\/page.tsx$/, '') || '/';
  const expected = path.startsWith('/activities/') ? path.endsWith('/checksheet') ? '/checksheets' : path.endsWith('/report') ? '' : '/results' : path === '/' ? '/' : `/${path.split('/')[1]}`;
  assert.equal(active[1], expected, file);
  assert.equal(menus.filter(menu => menu.match.includes(active[1])).length, active[1] ? 1 : 0, `One active menu: ${path}`);
  pageMappings.push([path, active[1]]);
}
console.log(`PASS: ${pageMappings.length} page declarations have the expected sidebar selection (activity reports deliberately select none)`);
const uid = 'glyYq4V5XeS1mNkAFCbfGnu3YeP2';
const { data: user, error } = await db.from('app_users').select('organization_id').eq('firebase_uid', uid).single(); assert.ifError(error);
const customToken = await auth.createCustomToken(uid);
const identity = await fetch(`https://identitytoolkit.googleapis.com/v1/accounts:signInWithCustomToken?key=${process.env.NEXT_PUBLIC_FIREBASE_API_KEY}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ token: customToken, returnSecureToken: true }) });
const { idToken } = await identity.json(); assert(idToken);
const browser = await chromium.launch({ headless: true, executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE });
try {
  const desktop = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
  const login = await desktop.request.post(`${base}/api/auth/session`, { headers: { origin: base }, data: { idToken } }); assert.equal(login.status(), 200);
  if (new URL(base).protocol === 'http:') await desktop.addCookies((await desktop.cookies()).map(cookie => ({ ...cookie, secure: false })));
  const legacy = await desktop.request.post(`${base}/api/auth/development-role`, { headers: { origin: base }, form: { role: 'legacy_selmo' }, maxRedirects: 0 }); assert.equal(legacy.status(), 303);
  const page = await desktop.newPage(); const errors = []; page.on('pageerror', error => errors.push(error.message));
  await page.goto(base + '/dashboard');
  for (const menu of menus) {
    await page.locator('aside').first().locator(`a[href="${menu.href}"]`).click();
    await page.waitForURL(url => url.pathname === new URL(menu.href, base).pathname);
    await page.locator('aside').first().locator(`a[href="${menu.href}"][aria-current="page"]`).waitFor();
    assert.equal(await page.locator('aside').first().locator('a[aria-current="page"]').count(), 1);
    assert((await page.locator('header').first().innerText()).includes(menu.label));
    assert((await page.locator('main').last().innerText()).trim().length > 0, menu.href);
    console.log(`PASS desktop: ${menu.label}`);
  }
  const { data: customers } = await db.from('customers').select('id,external_id').eq('organization_id', user.organization_id).limit(1);
  const { data: opportunities } = await db.from('opportunities').select('id').eq('organization_id', user.organization_id).is('merged_into_id', null).limit(1);
  const { data: activities } = await db.from('activities').select('id,status,activity_type,schedule_details').eq('organization_id', user.organization_id).order('starts_at', { ascending: false }).limit(200);
  const detailPaths = [];
  if (customers?.[0]) {
    const customer = customers[0]; const id = customer.external_id || customer.id;
    for (const suffix of ['', '/contacts/new', '/branches/new', '/opportunities/new']) detailPaths.push([`/customers/${id}${suffix}`, '/customers']);
  }
  if (opportunities?.[0]) for (const suffix of ['', '/edit']) detailPaths.push([`/opportunities/${opportunities[0].id}${suffix}`, '/opportunities']);
  if (activities?.[0]) for (const suffix of ['/report', '/memo']) detailPaths.push([`/activities/${activities[0].id}${suffix}`, suffix === '/report' ? '' : '/results']);
  const check = activities?.find(row => row.status === 'completed' && ['visit', 'online'].includes(row.activity_type) && (!row.schedule_details?.customerType || row.schedule_details.customerType === '新規'));
  if (check) detailPaths.push([`/activities/${check.id}/checksheet`, '/checksheets']);
  for (const [path, active] of detailPaths) {
    const response = await page.goto(base + path); assert.equal(response.status(), 200);
    await page.getByRole('heading').first().waitFor();
    if (active) await page.locator('aside').first().locator(`a[href="${active}"][aria-current="page"]`).waitFor();
    assert.equal(await page.locator('aside').first().locator('a[aria-current="page"]').count(), active ? 1 : 0);
  }
  console.log(`PASS desktop: ${detailPaths.length} customer / opportunity / activity detail and registration pages`);
  const mobile = await browser.newContext({ ...devices['iPhone 13'], storageState: await desktop.storageState() });
  const phone = await mobile.newPage(); phone.on('pageerror', error => errors.push(error.message));
  await phone.goto(base + '/dashboard');
  for (const menu of menus) {
    await phone.getByRole('button', { name: 'メニューを開く', exact: true }).click();
    const sidebar = phone.locator('aside').last();
    await sidebar.locator(`a[href="${menu.href}"]`).click();
    await phone.waitForURL(url => url.pathname === new URL(menu.href, base).pathname);
    if (menu.href === '/dashboard') {
      await phone.getByRole('button', { name: 'メニューを閉じる', exact: true }).last().click();
    } else await phone.locator('aside').last().waitFor({ state: 'hidden' });
    await phone.getByRole('button', { name: 'メニューを開く', exact: true }).click();
    await phone.locator('aside').last().locator(`a[href="${menu.href}"][aria-current="page"]`).waitFor();
    assert.equal(await phone.locator('aside').last().locator('a[aria-current="page"]').count(), 1);
    await phone.getByRole('button', { name: 'メニューを閉じる', exact: true }).last().click();
    console.log(`PASS mobile: ${menu.label}`);
  }
  assert.equal(errors.length, 0, errors.join('\n'));
  console.log(`PASS: ${menus.length} desktop and mobile menus, ${detailPaths.length} detail pages, no browser errors; read-only verification`);
} finally { await browser.close(); }
