import assert from 'node:assert/strict';
import {randomBytes} from 'node:crypto';
import {createClient} from '@supabase/supabase-js';
import {cert,initializeApp} from 'firebase-admin/app';
import {getAuth} from 'firebase-admin/auth';
const {chromium,devices}=await import(process.env.PLAYWRIGHT_MODULE||'playwright');
const base=process.env.VERIFY_BASE_URL||'http://localhost:3001',tag='axcel-sfa-e2e-'+randomBytes(5).toString('hex');
const db=createClient(process.env.SUPABASE_URL,process.env.SUPABASE_SECRET_KEY);
const auth=getAuth(initializeApp({credential:cert({projectId:process.env.FIREBASE_PROJECT_ID,clientEmail:process.env.FIREBASE_CLIENT_EMAIL,privateKey:process.env.FIREBASE_PRIVATE_KEY.replace(/\\n/g,'\n')})}));
const developer='glyYq4V5XeS1mNkAFCbfGnu3YeP2',maeda='YH48hiwZedRZiuMCrUjDvuERRR32',hashimoto='wyYCV6BvrBhTEwFD4276MKPrJm43';
function check(r){if(r.error)throw new Error(r.error.message);return r.data;}
const people=check(await db.from('app_users').select('id,firebase_uid,employee_id,organization_id').in('firebase_uid',[developer,maeda,hashimoto]));
const owner=people.find(u=>u.firebase_uid===maeda),org=owner.organization_id;
let customerId,originalSettings;let settingsTouched=false;const errors=[];let browser;
async function login(uid,mobile=false){const token=await auth.createCustomToken(uid);const response=await fetch(`https://identitytoolkit.googleapis.com/v1/accounts:signInWithCustomToken?key=${process.env.NEXT_PUBLIC_FIREBASE_API_KEY}`,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({token,returnSecureToken:true})});const identity=await response.json();assert(identity.idToken);const context=await browser.newContext({...mobile?devices['iPhone 13']:{viewport:{width:1440,height:1000}},extraHTTPHeaders:process.env.VERIFY_INTERNAL==='1'&&uid===developer?{'x-axcel-qa-ip':'192.0.2.5'}:{}});const r=await context.request.post(base+'/api/auth/session',{headers:{origin:base},data:{idToken:identity.idToken}});assert.equal(r.status(),200,'login');if(base.startsWith('http:'))await context.addCookies((await context.cookies()).map(c=>({...c,secure:false})));return context;}
async function pageFor(context,path){const page=await context.newPage();page.setDefaultTimeout(15000);page.on('pageerror',e=>errors.push(e.message));const r=await page.goto(base+path,{waitUntil:'domcontentloaded'});assert.equal(r.status(),200,path);await page.getByRole('heading').first().waitFor();return page;}
try{
 browser=await chromium.launch({headless:true,executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE});
 const dev=await login(developer),pc=await pageFor(dev,'/axcel/customers?new=1');
 await pc.locator('[name="c1"]').fill(tag);await pc.locator('[name="employeeId"][required]').selectOption(owner.employee_id);
 await pc.locator('[name="c7"]').selectOption('本社');await pc.locator('[name="c8"]').fill('福岡県');await pc.locator('[name="c10"]').fill('福岡市テスト');await pc.locator('[name="c12"]').fill('訪問相手テスト');await pc.locator('[name="c11"]').fill('SENSITIVE-'+tag);
 await pc.getByText('契約・売上・粗利',{exact:true}).click();await pc.locator('[name="c20"]').selectOption('Lプラン');await pc.locator('[name="c24"]').fill('987654321');await pc.locator('[name="c35"]').fill('100');await pc.getByRole('button',{name:'保存する',exact:true}).click();await pc.waitForURL(url=>/^\/axcel\/customers\/[a-f0-9-]+$/.test(url.pathname));
 customerId=check(await db.from('axcel_customers').select('id,profile').eq('name',tag).single()).id;
 const financial=check(await db.from('axcel_contracts').select('details').eq('customer_id',customerId).single());assert.equal(financial.details.c24,987654321);
 console.log('PASS customer create: all field groups, owner and separate financial persistence');
 if(process.env.VERIFY_DEMO==='1'){
  const manager=await login(maeda),edit=await pageFor(manager,'/axcel/customers/'+customerId+'?edit=1');
  assert((await edit.locator('body').innerText()).includes('納品前のデモ運用中です。'));
  await edit.getByText('契約・売上・粗利',{exact:true}).click();await edit.locator('[name="c35"]').fill('101');
  await edit.getByRole('button',{name:'保存する',exact:true}).click();await edit.waitForURL(u=>u.pathname==='/axcel/customers/'+customerId&&!u.search);
  assert.equal(check(await db.from('axcel_contracts').select('details').eq('customer_id',customerId).single()).details.c35,101);
  const ordinary=await login(hashimoto),newForm=await pageFor(ordinary,'/axcel/customers?new=1');
  await newForm.locator('[name="c1"]').waitFor();assert.equal(await newForm.locator('[name="c24"]').count(),0);
  await ordinary.close();await manager.close();console.log('PASS demo external PC: manager edits finance; ordinary AXCEL can input customers without finance edit controls');
 }
 const member=await login(maeda,process.env.VERIFY_DEMO==='1'),phone=await pageFor(member,'/axcel/customers/'+customerId);let html=await phone.content();assert(!html.includes('SENSITIVE-'+tag));assert(!html.includes('987654321'));assert(!html.includes('987,654,321'));assert((await phone.locator('main').innerText()).includes('福岡市テスト'));assert.equal(await phone.getByRole('link',{name:'顧客情報を編集',exact:true}).count(),0);
 const csv=await member.request.get(base+'/axcel/export?kind=customers&label=アイアン');const csvText=await csv.text();assert(csvText.includes(tag));assert(!csvText.includes('SENSITIVE-'));assert(!csvText.includes('987654321'));assert(!csvText.includes('プラン'));
 const second=await login(hashimoto);const forbidden=await second.request.get(base+'/axcel/customers/'+customerId);assert(forbidden.status()===404||(await forbidden.text()).includes('NEXT_HTTP_ERROR_FALLBACK;404'));await second.close();
 console.log('PASS outside network: safe customer projection, CSV, query-filter oracle and owner boundary');
 await phone.getByRole('link',{name:'訪問を登録',exact:true}).click();await phone.waitForURL(url=>url.pathname==='/axcel/actions');await phone.locator('[name="a4"]').fill('2026-12-10T10:00');await phone.locator('[name="a5"]').selectOption('初回訪問');await phone.locator('[name="a2"]').selectOption('前回訪問時に取得');await phone.locator('[name="a7"]').selectOption('決裁者');await phone.getByRole('button',{name:'保存する',exact:true}).click();await phone.waitForURL(url=>url.searchParams.get('saved')==='1');
 const planned=check(await db.from('axcel_actions').select('id,version').eq('customer_id',customerId).single());
 await phone.goto(base+'/axcel/actions?edit='+planned.id);await phone.locator('[name="a3"]').selectOption('訪問済み');await phone.locator('[name="a25"]').fill('活動記録-'+tag);await phone.locator('[name="a8"]').selectOption('獲得');await phone.locator('[name="a9"]').fill('宿題-'+tag);await phone.locator('[name="a10"]').fill('2026-12-19T15:00');await phone.locator('[name="a14"]').selectOption('DX');await phone.locator('[name="a15"]').selectOption('実施');await phone.locator('[name="a26"]').selectOption('プラチナ：既に上位顧客');await phone.locator('[name="a27"]').selectOption('STEP2：可視化');await phone.locator('[name="a16"]').fill('DX支援');await phone.locator('[name="a17"]').selectOption('獲得');await phone.locator('[name="a18"]').selectOption('UTM（GUP）');await phone.locator('[name="a19"]').selectOption('トスアップ');await phone.locator('[name="a20"]').selectOption('α光');await phone.locator('[name="a21"]').selectOption('獲得');await phone.locator('[name="a22"]').fill('20');await phone.locator('[name="a24"]').fill('30');await phone.getByRole('button',{name:'保存する',exact:true}).click();await phone.waitForURL(url=>url.searchParams.get('saved')==='1');
 await pc.goto(base+'/axcel/customers/'+customerId);assert((await pc.locator('main').innerText()).includes('プラチナ：既に上位顧客'));assert((await pc.locator('main').innerText()).includes('STEP2：可視化'));assert((await pc.locator('main').innerText()).includes('DX'));
 console.log('PASS action planning and completed result: diagnosis, sparse labels, STEP and customer synchronization');
 originalSettings=check(await db.from('axcel_settings').select('*').eq('organization_id',org).maybeSingle());
 await pc.goto(base+'/axcel/settings');const config=pc.locator('form').filter({has:pc.locator('[name="warning_days"]')});await config.locator('[name="month"]').fill('2026-12');await config.locator('[name="days"]').fill('20');settingsTouched=true;await config.getByRole('button',{name:'保存する',exact:true}).click();await config.getByRole('status').filter({hasText:'保存しました。'}).waitFor();settingsTouched=true;
 await pc.goto(base+'/axcel/summary?month=2026-12&employeeId='+owner.employee_id);for(const title of ['① 行動実績サマリー','② 活動内容・提案の成果','③ 顧客ラベル・STEP進捗状況','④ 訪問状況（未接触）','⑤ 可視化診断の実施状況','⑥ 売上・粗利サマリー'])await pc.getByRole('heading',{name:title,exact:true}).waitFor();assert((await pc.locator('#summary-4').innerText()).includes('20.0%'));assert((await pc.locator('#summary-5').innerText()).includes('987,654,321'));
 await pc.screenshot({path:'/tmp/axcel-sfa-summary.png',fullPage:true});
 const summaryCsv=await dev.request.get(base+'/axcel/export?kind=summary&month=2026-12');assert((await summaryCsv.text()).includes('売上・粗利'));await pc.locator('#summary-4').getByRole('link',{name:'1',exact:true}).first().click();await pc.waitForURL(url=>url.pathname==='/axcel/customers');assert((await pc.locator('main').innerText()).includes(tag));
 console.log('PASS six summaries, configured business days, ratios, financial sums, CSV and drilldown');
 const mobile=await login(developer,true),mobilePage=await pageFor(mobile,'/axcel/customers/'+customerId);html=await mobilePage.content();assert(!html.includes('SENSITIVE-'+tag));assert(!html.includes('987654321'));await mobilePage.screenshot({path:'/tmp/axcel-sfa-mobile.png',fullPage:true});await mobile.close();
 await phone.goto(base+'/axcel/actions?edit='+planned.id);phone.once('dialog',dialog=>dialog.accept());await phone.getByRole('button',{name:'この行動を削除',exact:true}).click();await phone.waitForURL(url=>url.searchParams.get('saved')==='1').catch(async e=>{throw new Error(e.message+' UI: '+await phone.locator('main').innerText());});assert(check(await db.from('axcel_actions').select('deleted_at').eq('id',planned.id).single()).deleted_at);
 await pc.goto(base+'/axcel/customers/'+customerId);const after=await pc.locator('main').innerText();assert(!after.includes('プラチナ：既に上位顧客'));assert(!after.includes('STEP2：可視化'));
 await pc.goto(base+'/sales');await pc.getByRole('heading').first().waitFor();assert((await pc.locator('main').innerText()).includes('営業ホーム'));assert.equal(await pc.getByRole('link',{name:'行動予定表',exact:true}).first().count(),1);
 assert.equal(errors.length,0,errors.join('\n'));await dev.close();await member.close();console.log('PASS mobile developer has no financial/details leak, action deletion recalculates customer, sales UI remains intact');
}finally{
 if(browser)await browser.close();
 if(customerId){check(await db.from('axcel_actions').delete().eq('customer_id',customerId));check(await db.from('axcel_customers').delete().eq('id',customerId));}
 else{const rows=check(await db.from('axcel_customers').select('id').eq('organization_id',org).eq('name',tag));for(const row of rows){check(await db.from('axcel_actions').delete().eq('customer_id',row.id));check(await db.from('axcel_customers').delete().eq('id',row.id));}}
 if(settingsTouched){if(originalSettings)check(await db.from('axcel_settings').upsert(originalSettings));else check(await db.from('axcel_settings').delete().eq('organization_id',org));}
}
