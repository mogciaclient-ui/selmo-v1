import assert from 'node:assert/strict';
import { writeFile } from 'node:fs/promises';
import { createClient } from '@supabase/supabase-js';
import { cert, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || 'playwright');
const base = process.env.VERIFY_BASE_URL || 'https://selmo-v1.vercel.app';
const db = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SECRET_KEY);
const auth = getAuth(initializeApp({ credential: cert({ projectId: process.env.FIREBASE_PROJECT_ID, clientEmail: process.env.FIREBASE_CLIENT_EMAIL, privateKey: process.env.FIREBASE_PRIVATE_KEY.replace(/\\n/g, '\n') }) }));
const uid = 'glyYq4V5XeS1mNkAFCbfGnu3YeP2';
const { data: user, error } = await db.from('app_users').select('organization_id,employee_id').eq('firebase_uid', uid).single(); assert.ifError(error);
const { data: activity, error: activityError } = await db.from('activities').select('id').eq('organization_id', user.organization_id).eq('employee_id', user.employee_id).order('updated_at', { ascending: false }).limit(1).maybeSingle(); assert.ifError(activityError);
const token = await auth.createCustomToken(uid);
const identity = await fetch(`https://identitytoolkit.googleapis.com/v1/accounts:signInWithCustomToken?key=${process.env.NEXT_PUBLIC_FIREBASE_API_KEY}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ token, returnSecureToken: true }), signal: AbortSignal.timeout(20000) });
const { idToken } = await identity.json(); assert(idToken);
const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE, headless: true });
const results = { base, startedAt: new Date().toISOString(), samplesPerRoute: 5, results: [], browserErrors: [] };
const summary = samples => { const sorted = [...samples].sort((a,b)=>a-b); return { medianMs: sorted[Math.floor(sorted.length/2)], minMs: sorted[0], maxMs: sorted.at(-1), samples }; };
try {
 const context = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
 const login = await context.request.post(base + '/api/auth/session', { headers: { origin: base }, data: { idToken } }); assert.equal(login.status(), 200);
 async function role(role) { const r = await context.request.post(base + '/api/auth/development-role', { headers: { origin: base }, form: { role }, maxRedirects: 0 }); assert.equal(r.status(),303); }
 await role('legacy_selmo');
 for(const path of (process.env.PERF_ONLY === 'monitor' ? [] : ['/?view=week','/customers','/opportunities','/analysis','/roleplay','/reports'])) {
  const samples=[], prefetchCounts=[];
  for(let i=0;i<6;i++) {
   const page=await context.newPage(); let prefetchCount=0;
   page.on('pageerror',e=>results.browserErrors.push(e.message));
   page.on('request',r=>{if(r.headers()['next-router-prefetch']==='1') prefetchCount++;});
   const start=performance.now();
   const response=await page.goto(base+path,{waitUntil:'domcontentloaded'});assert.equal(response.status(),200);
   await page.locator('main').last().waitFor();
   await page.getByRole('heading').first().waitFor();
   const ms=Math.round(performance.now()-start);
   await page.waitForTimeout(700);
   if(i>0){samples.push(ms);prefetchCounts.push(prefetchCount);}
   await page.close();
  }
  const row={path,...summary(samples),prefetchCounts};results.results.push(row);console.log(JSON.stringify(row));
 }
 await role('sales_rep');
 if(activity && process.env.PERF_ONLY !== 'monitor'){
  const samples=[],apiSamples=[],draftGetCounts=[];
  for(let i=0;i<6;i++){
   const page=await context.newPage();let draftGets=0;
   page.on('pageerror',e=>results.browserErrors.push(e.message));
   page.on('request',r=>{if(r.method()==='GET'&&r.url().includes(`/api/activities/${activity.id}/draft`))draftGets++;});
   const start=performance.now();await page.goto(`${base}/activities/${activity.id}/report`,{waitUntil:'domcontentloaded'});
   await page.locator('[name=startTime]').waitFor();
   const elapsed=Math.round(performance.now()-start);
   if(i>0){samples.push(elapsed);draftGetCounts.push(draftGets);}
   await page.close();
   const apiStart=performance.now();const r=await context.request.get(`${base}/api/activities/${activity.id}/draft`);assert.equal(r.status(),200);await r.json();if(i>0)apiSamples.push(Math.round(performance.now()-apiStart));
  }
  results.results.push({path:'activity-form',...summary(samples),draftGetCounts},{path:'draft-api',...summary(apiSamples)});
  console.log(JSON.stringify(results.results.slice(-2)));
 }
 const monitorSamples=[];
 for(let i=0;i<6;i++) {
  const start=performance.now();const r=await context.request.get(base+'/api/monitoring/relay');assert.equal(r.status(),200);await r.json();
  if(i>0)monitorSamples.push(Math.round(performance.now()-start));
 }
 const monitorRow={path:'monitor-api',...summary(monitorSamples)};results.results.push(monitorRow);console.log(JSON.stringify(monitorRow));
 assert.equal(results.browserErrors.length,0,results.browserErrors.join('\n'));
 await writeFile(process.env.PERF_OUTPUT||'/tmp/selmo-production-performance.json',JSON.stringify(results,null,2));
}finally{await browser.close();}
