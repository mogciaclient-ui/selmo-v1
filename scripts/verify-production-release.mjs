// Read-only release smoke checks. Authentication payloads, cookies and response bodies stay in a private temporary directory.
import assert from 'node:assert/strict';
import {mkdtemp,writeFile,readFile,rm,appendFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {cert,initializeApp} from 'firebase-admin/app';
import {getAuth} from 'firebase-admin/auth';
const run=promisify(execFile),base=process.env.VERIFY_BASE_URL;
assert(base&&new URL(base).protocol==='https:');process.umask(0o077);
const directory=await mkdtemp(join(tmpdir(),'selmo-release-check-'));
const auth=getAuth(initializeApp({credential:cert({projectId:process.env.FIREBASE_PROJECT_ID,clientEmail:process.env.FIREBASE_CLIENT_EMAIL,privateKey:process.env.FIREBASE_PRIVATE_KEY.replace(/\\n/g,'\n')})}));
let serial=0;
async function http(path,jar,body){const key=++serial,out=join(directory,'response-'+key),args=['curl',base+path,'--scope','mogcia-client','--','--silent','--show-error','--location','--max-time','50','--output',out,'--write-out','%{http_code}','--cookie',jar,'--cookie-jar',jar];if(body){const payload=join(directory,'payload-'+key);await writeFile(payload,JSON.stringify(body),{mode:0o600});args.push('--request','POST','--header','Content-Type: application/json','--header','Origin: '+base,'--data-binary','@'+payload);}const r=await run('vercel',args,{maxBuffer:1024*1024,timeout:90000});return {status:Number(r.stdout.trim().slice(-3)),text:await readFile(out,'utf8')};}
async function login(name,uid){const token=await auth.createCustomToken(uid),r=await fetch(`https://identitytoolkit.googleapis.com/v1/accounts:signInWithCustomToken?key=${process.env.NEXT_PUBLIC_FIREBASE_API_KEY}`,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({token,returnSecureToken:true})}),identity=await r.json();assert(identity.idToken,'Firebase sign-in: '+name);const jar=join(directory,name+'.cookies');const session=await http('/api/auth/session',jar,{idToken:identity.idToken});assert.equal(session.status,200,'session: '+name);assert(JSON.parse(session.text).success,'session body: '+name);return jar;}
function rendered(response,label){assert.equal(response.status,200,label);assert(!response.text.includes('NEXT_HTTP_ERROR_FALLBACK;500'),label+' server error');assert(!response.text.includes('NEXT_HTTP_ERROR_FALLBACK;404'),label+' not found');assert(!response.text.includes('Authentication Required'),label+' Vercel authentication');assert(!response.text.includes('data-next-error'),label+' error boundary');}
function denied(response,label){assert(response.status===404||response.text.includes('NEXT_HTTP_ERROR_FALLBACK;404'),label);}
try{
 if(process.env.VERIFY_SCOPE!=='finish'){
 const sales=await login('sales','Paah9EFuwGXpREJdHwjKzhDOxzB3');
 for(const[path,label]of [['/sales','営業ホーム'],['/sales/customers','顧客'],['/sales/action-plan','行動予定'],['/sales/analysis','日報・データ分析'],['/sales/opportunities','案件']]){const r=await http(path,sales);rendered(r,path);assert(r.text.includes(label),path+' title');console.log('PASS Sales '+path);}
 const restrictedReport=await http('/sales/reports',sales);rendered(restrictedReport,'sales report redirect');assert(restrictedReport.text.includes('営業ホーム')||(restrictedReport.text.includes('NEXT_REDIRECT')&&restrictedReport.text.includes('/sales'))||(restrictedReport.text.includes('http-equiv="refresh"')&&restrictedReport.text.includes('/sales')),'regular Sales report redirects to home');
 denied(await http('/axcel/customers',sales),'Sales account cannot access AXCEL');
 if(process.env.VERIFY_SCOPE!=='sales')for(const[name,uid,manager]of [['前田','YH48hiwZedRZiuMCrUjDvuERRR32',true],['橋本','wyYCV6BvrBhTEwFD4276MKPrJm43',false],['後口','JPccOguZGKWeIXJz0wIFOf5gn6y2',false],['金丸','ekqnD9Fs6CawzOmE87xoDewWjOJ3',false],['西村','xubZZDsisaVPLJTdePs2gZrn6Kn2',true]]){
  const jar=await login(name,uid),customer=await http('/axcel/customers',jar);rendered(customer,name+' customers');assert(customer.text.includes(name),name+' display');if(process.env.VERIFY_DEMO==='1'){assert(customer.text.includes('納品前のデモ運用中です。'),name+' demo');assert(customer.text.includes('顧客を登録'),name+' detailed create available');}else{assert(customer.text.includes('訪問用の表示です'),name+' outside restriction');assert(!customer.text.includes('顧客を登録'),name+' detailed edit unavailable');}
  const summary=await http('/axcel/summary',jar);rendered(summary,name+' summary');assert.equal(summary.text.includes('このアカウント・接続環境では金額を確認できません'),process.env.VERIFY_DEMO!=='1',name+' money access');
  const settings=await http('/axcel/settings',jar);if(manager){rendered(settings,name+' settings');if(process.env.VERIFY_DEMO==='1')assert(settings.text.includes('name="holiday_date"'),name+' holiday edit available');else{assert(settings.text.includes('設定の変更は社内ネットワークのPCから'),name+' settings blocked outside');assert(!settings.text.includes('name="holiday_date"'),name+' holiday write unavailable');}}else denied(settings,name+' settings denied');
  if(name==='西村')rendered(await http('/sales',jar),'Nishimura original Sales access');else denied(await http('/sales',jar),name+' Sales boundary');
  console.log('PASS AXCEL '+name+': role, network restriction, summary and workspace boundary');
 }
 }
 if(process.env.VERIFY_SCOPE!=='core'){
 const managerUid='xubZZDsisaVPLJTdePs2gZrn6Kn2',manager=await login('sales-manager',managerUid);await appendFile(manager,new URL(base).hostname+'\tFALSE\t/\tTRUE\t0\tselmo_hybrid_manager_view\t'+managerUid+'\n');const report=await http('/sales/reports',manager);rendered(report,'Sales manager report');assert(report.text.includes('活動サマリー'),'Sales report title');console.log('PASS Sales manager report using existing hybrid manager view');
 const developer=await login('developer','glyYq4V5XeS1mNkAFCbfGnu3YeP2');for(const path of (process.env.VERIFY_FAST==='1'?['/sales','/axcel/actions','/axcel/settings']:['/sales','/sales/customers','/sales/targets','/sales/users','/axcel/actions','/axcel/settings','/axcel/users']))rendered(await http(path,developer),'developer '+path);
 console.log('PASS developer access to both workspaces; no production customer/action/settings writes');
 }
}finally{await rm(directory,{recursive:true,force:true});}
