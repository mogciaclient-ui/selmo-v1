import assert from 'node:assert/strict';
import {cert,initializeApp} from 'firebase-admin/app';
import {getAuth} from 'firebase-admin/auth';
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE || 'playwright');
const base=process.env.VERIFY_BASE_URL || 'http://localhost:3001';
const auth=getAuth(initializeApp({credential:cert({projectId:process.env.FIREBASE_PROJECT_ID,clientEmail:process.env.FIREBASE_CLIENT_EMAIL,privateKey:process.env.FIREBASE_PRIVATE_KEY.replace(/\\n/g,'\n')})}));
const accounts=[['前田','YH48hiwZedRZiuMCrUjDvuERRR32',true],['橋本','wyYCV6BvrBhTEwFD4276MKPrJm43',false],['後口','JPccOguZGKWeIXJz0wIFOf5gn6y2',false],['金丸','ekqnD9Fs6CawzOmE87xoDewWjOJ3',false]];
const browser=await chromium.launch({headless:true,executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE});
async function login(uid){
 const token=await auth.createCustomToken(uid);
 const r=await fetch(`https://identitytoolkit.googleapis.com/v1/accounts:signInWithCustomToken?key=${encodeURIComponent(process.env.NEXT_PUBLIC_FIREBASE_API_KEY)}`,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({token,returnSecureToken:true})});
 const identity=await r.json();assert(identity.idToken,'Firebase sign-in');
 const context=await browser.newContext({viewport:{width:1440,height:1000}});
 const session=await context.request.post(`${base}/api/auth/session`,{headers:{origin:base},data:{idToken:identity.idToken}});assert.equal(session.status(),200);
 if(base.startsWith('http:'))await context.addCookies((await context.cookies()).map(cookie=>({...cookie,secure:false})));
 return context;
}
try{
 for(const[name,uid,hybrid]of accounts){
  const context=await login(uid);const page=await context.newPage();await page.goto(base+'/axcel');await page.getByRole('heading').first().waitFor();
  const text=await page.locator('body').innerText();assert(text.includes(name));assert(text.includes(hybrid?'管理・AXCEL':'AXCEL'));assert(!text.includes('営業担当'));assert(text.includes('AXCELホーム'));
  if(hybrid){
   await page.getByRole('button',{name:'部門管理画面',exact:true}).click();await page.waitForURL('**/axcel/dashboard');await page.getByRole('heading').first().waitFor();
   assert((await page.locator('aside').first().innerText()).includes('管理・AXCEL'));
   await page.getByRole('button',{name:'AXCEL画面',exact:true}).click();await page.waitForURL(url=>url.pathname==='/axcel');
  }else assert.equal(await page.getByRole('button',{name:'部門管理画面',exact:true}).count(),0);
  const forbidden=await context.request.get(base+'/sales');assert(forbidden.status()===404||(await forbidden.text()).includes('NEXT_HTTP_ERROR_FALLBACK;404'));
  console.log(`PASS ${name}: ${hybrid?'管理・AXCEL':'AXCEL'} login, label and sales boundary`);await context.close();
 }
 const context=await login('glyYq4V5XeS1mNkAFCbfGnu3YeP2');const page=await context.newPage();await page.goto(base+'/axcel/users');await page.getByRole('heading',{name:'ユーザー管理',exact:true}).waitFor();
 const text=await page.locator('main').innerText();for(const[name]of accounts)assert(text.includes(name));assert(text.includes('管理・AXCEL'));assert(!text.includes('営業担当'));
 await page.getByRole('button',{name:'ユーザーを追加',exact:true}).click();const dialog=page.locator('dialog[open]');assert.equal(await dialog.locator('option[value="sales_rep"]').textContent(),'AXCEL');assert.equal(await dialog.locator('option[value="department_admin_sales_rep"]').textContent(),'管理・AXCEL');await dialog.getByRole('button',{name:'閉じる',exact:true}).click();
 assert.equal(await page.locator('#development-role option[value="sales_rep"]').textContent(),'AXCEL');
 await page.goto(base+'/sales');await page.getByRole('heading').first().waitFor();assert.equal(await page.locator('#development-role option[value="sales_rep"]').textContent(),'営業担当');
 console.log('PASS developer: both workspaces, AXCEL user labels and unchanged sales labels');await context.close();
}finally{await browser.close();}
