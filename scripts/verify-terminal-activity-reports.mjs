import assert from 'node:assert/strict';
import { randomUUID, randomBytes } from 'node:crypto';
import { createClient } from '@supabase/supabase-js';
import { cert, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
const { chromium, devices } = await import(process.env.PLAYWRIGHT_MODULE || 'playwright');
const base = process.env.VERIFY_BASE_URL || 'http://127.0.0.1:3000';
const db = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SECRET_KEY);
const auth = getAuth(initializeApp({ credential: cert({ projectId: process.env.FIREBASE_PROJECT_ID, clientEmail: process.env.FIREBASE_CLIENT_EMAIL, privateKey: process.env.FIREBASE_PRIVATE_KEY.replace(/\\n/g, '\n') }) }));
const tag = randomBytes(5).toString('hex');
const employee = randomUUID(), user = randomUUID(), customer = randomUUID(), activity = randomUUID(), productId = randomUUID();
const priorActivity = randomUUID(), plannedActivity = randomUUID();
const otherEmployee = randomUUID(), otherUser = randomUUID();
let uid, browser, debugPage;
const check = async query => { const result = await query; assert.ifError(result.error); return result.data; };
try {
  const org = (await check(db.from('organizations').select('id').eq('name', 'Alpha Communications').single())).id;
  const dept = (await check(db.from('departments').select('id').eq('organization_id', org).eq('name', '営業').single())).id;
  uid = (await auth.createUser({ email: `draft-${tag}@example.com` })).uid;
  await check(db.from('employees').insert({ id: employee, organization_id: org, primary_department_id: dept, name: `下書き検証-${tag}`, status: 'active' }));
  await check(db.from('app_users').insert({ id: user, firebase_uid: uid, employee_id: employee, organization_id: org, email: `draft-${tag}@example.com`, role: 'sales_rep', status: 'active' }));
  await check(db.from('app_user_departments').insert({ app_user_id: user, department_id: dept, is_primary: true }));
  await check(db.from('employees').insert({ id: otherEmployee, organization_id: org, primary_department_id: dept, name: `別担当検証-${tag}`, status: 'active' }));
  await check(db.from('app_users').insert({ id: otherUser, employee_id: otherEmployee, organization_id: org, email: `other-draft-${tag}@example.com`, role: 'sales_rep', status: 'active' }));
  await check(db.from('app_user_departments').insert({ app_user_id: otherUser, department_id: dept, is_primary: true }));

  const product = `下書き商材-${tag}`;
  await check(db.from('products').insert({ id: productId, organization_id: org, name: product, status: 'active' }));
  await check(db.from('customers').insert({ id: customer, organization_id: org, department_id: dept, name: `下書き客先-${tag}` }));
  await check(db.from('activities').insert({ id: activity, organization_id: org, department_id: dept, employee_id: employee, customer_id: customer, title: '訪問', activity_type: 'visit', starts_at: '2026-11-30T01:00:00Z', ends_at: '2026-11-30T02:00:00Z', status: 'scheduled', schedule_details: { category: 'accompaniment', salesType: 'IT同行活動', salesProcess: 'IT同行活動', product } }));
  await check(db.from('activities').insert([
    { id: priorActivity, organization_id: org, department_id: dept, employee_id: employee, customer_id: customer, title: '訪問', activity_type: 'visit', starts_at: '2026-11-20T01:00:00Z', ends_at: '2026-11-20T02:00:00Z', status: 'completed', result: '過去の訪問', schedule_details: { category: 'sales', product }, common_report: { registrationType: 'actual', salesType: 'IT営業活動', product, activityStatus: '提案中' } },
    { id: plannedActivity, organization_id: org, department_id: dept, employee_id: employee, customer_id: customer, title: '訪問', activity_type: 'visit', starts_at: '2026-11-25T01:00:00Z', ends_at: '2026-11-25T02:00:00Z', status: 'scheduled', common_report: { registrationType: 'planned', salesType: 'IT営業活動', salesProcess: 'IT営業活動', product, activityStatus: '提案中', vendor: '', model: '' }, schedule_details: { category: 'sales', product } },
  ]));
  await check(db.from('activity_individual_reports').insert({ organization_id: org, activity_id: priorActivity, employee_id: employee, report: { negotiator: '前回担当', model: '前回の機種', vendor: '前回の販社', currentLeaseFee: 12000 } }));
  const customToken = await auth.createCustomToken(uid);
  const identity = await fetch(`https://identitytoolkit.googleapis.com/v1/accounts:signInWithCustomToken?key=${process.env.NEXT_PUBLIC_FIREBASE_API_KEY}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ token: customToken, returnSecureToken: true }) });
  const { idToken } = await identity.json(); assert(idToken);
  browser = await chromium.launch({ headless: true, executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE });
  const desktop = await browser.newContext({ viewport: { width: 1360, height: 1000 } });
  const login = await desktop.request.post(`${base}/api/auth/session`, { headers: { origin: base }, data: { idToken } }); assert.equal(login.status(), 200);
  const errors = [];
  for (const [index, status] of ['受注', '失注'].entries()) {
    const context = index === 0 ? desktop : await browser.newContext({ ...devices['iPhone 13'], storageState: await desktop.storageState() });
    const page = await context.newPage(); debugPage = page;
    page.on('pageerror', error => errors.push(error.message));
    const target = index === 0 ? plannedActivity : activity;
    await page.goto(`${base}/activities/${target}/report`);
    await page.locator('[name=salesType]').waitFor();
    const selected = await page.locator('header nav a').evaluateAll(links => links.filter(link => link.getAttribute('aria-current') === 'page' || link.classList.contains('border-[#f2c94c]')).map(link => link.textContent.trim()));
    console.log('Activity header selection:', JSON.stringify(selected));
    if (process.env.VERIFY_HEADER_FIX === '1') assert.deepEqual(selected, []);
    await page.locator('[name=registrationType][value=actual]').check();
    await page.locator('[name=salesType]').selectOption('IT営業活動');
    // Switch away from a populated proposal so that hidden draft values are exercised too.
    await page.locator('[name=activityStatus]').selectOption('提案中');
    await page.locator('[name=nextVisitDate]').fill('2026-12-20');
    await page.locator('[name=nextActionDetails]').fill('完了時には引き継がない次回アクション');
    await page.locator('[name=showNextActionOnCalendar]').check();
    await page.locator('[name=activityStatus]').selectOption(status);
    assert.equal(await page.locator('[name=nextVisitDate]').count(), 0);
    assert.equal(await page.locator('[name=nextActionDetails]').count(), 0);
    const form = page.locator('form.activity-report-form');
    for (const select of await form.locator('select[required]').all()) {
      if (!await select.inputValue()) {
        const option = await select.locator('option').evaluateAll(options => options.find(option => option.value && !option.disabled)?.value);
        assert(option, await select.getAttribute('name')); await select.selectOption(option);
      }
    }
    for (const field of await form.locator('input[required],textarea[required]').all()) {
      if (await field.inputValue()) continue;
      const type = await field.getAttribute('type');
      const name = await field.getAttribute('name');
      if (['radio','checkbox','hidden'].includes(type)) continue;
      await field.fill(type === 'date' ? '2026-11-25' : type === 'number' ? '1' : ['currentLeaseFee','proposedLeaseFee','remainingLeasePayments'].includes(name) ? '-' : '本登録の確認');
    }
    await page.locator('[name=details]').fill(`${status}の本番本登録検証`);
    await page.locator('[name=aiTranscript]').fill('');
    if (status === '受注') await page.locator('[name=axcelOrderReason]').selectOption('AXCEL受注無し');
    else await page.locator('[name=axcelLossDetail]').selectOption('その他');
    const submitted = page.waitForRequest(request => request.method() === 'POST' && request.url().includes(`/activities/${target}/report`));
    await page.getByRole('button', { name: '活動を登録する', exact: true }).click();
    const post = await submitted;
    const submittedForm = await new Response(post.postDataBuffer(), { headers: { 'content-type': post.headers()['content-type'] } }).formData();
    assert(![...submittedForm.keys()].some(name => /^(?:[0-9]+_)?nextVisitDate$/.test(name)), 'Next date is absent from the actual submitted form');
    await page.getByText('活動内容を保存しました。', { exact: true }).waitFor();
    const saved = await check(db.from('activities').select('status,result,common_report,schedule_details').eq('id',target).single());
    assert.equal(saved.status, 'completed'); assert(saved.result);
    assert.equal(saved.common_report.activityStatus, status);
    assert.equal(saved.common_report.nextVisitDate, ''); assert.equal(saved.common_report.nextActionDetails, '');
    assert.equal(saved.common_report.showNextActionOnCalendar, false);
    assert.equal((await check(db.from('activity_report_drafts').select('activity_id').eq('activity_id',target))).length, 0);
    assert.equal((await check(db.from('activities').select('id').contains('schedule_details', { sourceReportActivityId: target }).eq('customer_id',customer))).length,0);
    const individual = await check(db.from('activity_individual_reports').select('report').eq('activity_id',target).eq('employee_id',employee).single());
    assert.equal(individual.report.details, `${status}の本番本登録検証`);
    await page.reload(); await page.locator('[name=activityStatus]').waitFor();
    assert.equal(await page.locator('[name=activityStatus]').inputValue(), status);
    assert.equal(await page.locator('[name=nextVisitDate]').count(),0);
    console.log(`PASS: ${status} commits without a next date/action; persisted completed status, individual report, empty next action, no new schedule, cleared draft and reload verified`);
    await page.close();
  }
  assert.deepEqual(errors, []);
} catch (error) {
  if (debugPage && !debugPage.isClosed()) console.log('Failure:', debugPage.url(), await debugPage.getByRole('status').allTextContents());
  throw error;
} finally {
  await browser?.close();
  await db.from('opportunities').delete().eq('customer_id', customer);
  await db.from('activities').delete().eq('customer_id', customer);
  await db.from('customers').delete().eq('id', customer);
  await db.from('products').delete().eq('id', productId);
  await db.from('app_user_departments').delete().eq('app_user_id', user);
  await db.from('app_users').delete().eq('id', user);
  await db.from('employees').delete().eq('id', employee);
  await db.from('app_user_departments').delete().eq('app_user_id', otherUser);
  await db.from('app_users').delete().eq('id', otherUser);
  await db.from('employees').delete().eq('id', otherEmployee);
  if (uid) await auth.deleteUser(uid);
}
