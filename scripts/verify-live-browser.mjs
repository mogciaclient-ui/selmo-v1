// Read-only browser smoke checks using the caller's existing Vercel CLI authentication.
import assert from 'node:assert/strict';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {mkdtemp,readFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {cert,initializeApp} from 'firebase-admin/app';
import {getAuth} from 'firebase-admin/auth';
const {chromium,devices}=await import(process.env.PLAYWRIGHT_MODULE||'playwright'),run=promisify(execFile),base=process.env.VERIFY_BASE_URL||'https://selmo-v1.vercel.app';
process.umask(0o077);const directory=await mkdtemp(join(tmpdir(),'selmo-browser-release-')),jar=join(directory,'vercel.cookies');let browser;
const auth=getAuth(initializeApp({credential:cert({projectId:process.env.FIREBASE_PROJECT_ID,clientEmail:process.env.FIREBASE_CLIENT_EMAIL,privateKey:process.env.FIREBASE_PRIVATE_KEY.replace(/\\n/g,'\n')})}));
try{
 await run('vercel',['curl',base+'/login','--scope','mogcia-client','--','--silent','--show-error','--location','--max-time','40','--header','x-vercel-set-bypass-cookie: true','--cookie-jar',jar,'--output',join(directory,'login.html')],{timeout:90000,maxBuffer:1024*1024});
 const cookies=(await readFile(jar,'utf8')).split('\n').filter(line=>line&&!line.startsWith('# ')&&(!line.startsWith('#')||line.startsWith('#HttpOnly_'))).map(line=>{const[domain,,path,secure,expiry,name,value]=line.split('\t');return {domain:domain.replace(/^#HttpOnly_/,''),path,secure:secure==='TRUE',expires:Number(expiry)||-1,name,value,httpOnly:domain.startsWith('#HttpOnly_'),sameSite:'Lax'};}).filter(c=>c.name&&c.value);
 if(!cookies.length){const publicLogin=await fetch(base+'/login',{redirect:'manual'});assert.equal(publicLogin.status,200,'Browser access requires an authenticated Vercel session');}
 if(process.env.VERIFY_AUTH_ONLY==='1'){console.log('PASS production login is available for browser verification');}
 else{
 browser=await chromium.launch({headless:true,executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE});
 for(const[label,uid,paths]of [['Sales','Paah9EFuwGXpREJdHwjKzhDOxzB3',['/sales','/sales/customers','/sales/analysis']],['AXCEL','YH48hiwZedRZiuMCrUjDvuERRR32',['/axcel/actions','/axcel/customers','/axcel/summary']]]){
  const c=await browser.newContext({viewport:{width:1440,height:1000}});await c.addCookies(cookies);
  const token=await auth.createCustomToken(uid),r=await fetch(`https://identitytoolkit.googleapis.com/v1/accounts:signInWithCustomToken?key=${process.env.NEXT_PUBLIC_FIREBASE_API_KEY}`,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({token,returnSecureToken:true})}),identity=await r.json();assert(identity.idToken);const session=await c.request.post(base+'/api/auth/session',{headers:{origin:base},data:{idToken:identity.idToken}});assert.equal(session.status(),200,label+' production sign-in');const p=await c.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));p.setDefaultTimeout(20000);
  for(const path of paths){const response=await p.goto(base+path);assert.equal(response.status(),200,path);await p.getByRole('heading').first().waitFor();assert(!new URL(p.url()).pathname.startsWith('/login'),path+' application session');if(label==='AXCEL'){const body=await p.locator('body').innerText();assert(body.includes(process.env.VERIFY_DEMO==='1'?'納品前のデモ運用中です。':'訪問用の表示です'));if(process.env.VERIFY_DEMO==='1')assert(!body.includes('訪問用の表示です。顧客名'));}}
  if(label==='AXCEL'){const download=p.waitForEvent('download');await p.getByRole('link',{name:'集計CSVを出力',exact:true}).click();assert((await download).suggestedFilename().endsWith('.csv'));assert.equal(new URL(p.url()).pathname,'/axcel/summary');}
  const blocked=await c.request.get(base+(label==='Sales'?'/axcel/customers':'/sales'));assert(blocked.status()===404||(await blocked.text()).includes('NEXT_HTTP_ERROR_FALLBACK;404'));assert.deepEqual(errors,[]);console.log('PASS live '+label+': sign-in, browser navigation, workspace boundary and no uncaught browser errors');
  {const mobile=await browser.newContext({...devices['iPhone 13']});await mobile.addCookies(await c.cookies());const mp=await mobile.newPage();await mp.goto(base+(label==='Sales'?'/sales':'/axcel/customers'));await mp.getByRole('heading').first().waitFor();assert(await mp.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2));if(label==='AXCEL')assert((await mp.locator('body').innerText()).includes('訪問用の表示です'));else{const header=mp.getByRole('heading',{name:/おはようございます/}).locator('xpath=ancestor::header'),bounds=await header.boundingBox();for(const element of await header.locator('h1,a,button').all()){if(!await element.isVisible())continue;const rect=await element.boundingBox();assert(rect.y>=bounds.y-1&&rect.y+rect.height<=bounds.y+bounds.height+1,'Production Sales mobile header overflow');}}await mp.screenshot({path:'/tmp/'+label.toLowerCase()+'-live-mobile.png'});await mobile.close();console.log('PASS live '+label+' mobile layout');}
  await c.close();
 }
 }
}finally{if(browser)await browser.close();await rm(directory,{recursive:true,force:true});}
