import assert from 'node:assert/strict';
import { createClient } from '@supabase/supabase-js';
import { cert, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || 'playwright');
const base = process.env.VERIFY_BASE_URL || 'http://127.0.0.1:3100';
const db = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SECRET_KEY);
const auth = getAuth(initializeApp({ credential: cert({ projectId: process.env.FIREBASE_PROJECT_ID, clientEmail: process.env.FIREBASE_CLIENT_EMAIL, privateKey: process.env.FIREBASE_PRIVATE_KEY.replace(/\\n/g, '\n') }) }));
const uid = 'glyYq4V5XeS1mNkAFCbfGnu3YeP2';
const { error } = await db.from('app_users').select('organization_id').eq('firebase_uid', uid).single(); assert.ifError(error);
const customToken = await auth.createCustomToken(uid);
const identity = await fetch(`https://identitytoolkit.googleapis.com/v1/accounts:signInWithCustomToken?key=${process.env.NEXT_PUBLIC_FIREBASE_API_KEY}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ token: customToken, returnSecureToken: true }) });
const { idToken } = await identity.json(); assert(idToken);
const browser = await chromium.launch({ headless: true, executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE });
try {
  const context = await browser.newContext();
  const cookies = new Map();
  const remember = response => { for (const header of response.headersArray()) if (header.name.toLowerCase() === 'set-cookie') { const first = header.value.split(';')[0], index = first.indexOf('='); cookies.set(first.slice(0, index), first.slice(index + 1)); } };
  const cookie = () => [...cookies].map(([key, value]) => `${key}=${value}`).join('; ');
  const login = await context.request.post(`${base}/api/auth/session`, { headers: { origin: base }, data: { idToken } }); assert.equal(login.status(), 200); remember(login);
  const legacy = await context.request.post(`${base}/api/auth/development-role`, { headers: { origin: base, cookie: cookie() }, form: { role: 'legacy_selmo' }, maxRedirects: 0 }); assert.equal(legacy.status(), 303); remember(legacy);
  const results = [];
  for (const path of ['/?view=week', '/customers', '/opportunities', '/dashboard', '/analysis', '/reports']) {
    const samples = [];
    for (let i = 0; i < 3; i++) {
      const start = performance.now();
      const response = await context.request.get(base + path, { headers: { cookie: cookie() } });
      const html = await response.text(); assert.equal(response.status(), 200); assert(!html.includes('NEXT_REDIRECT'));
      const ms = Math.round(performance.now() - start);
      if (i > 0) samples.push({ ms, bytes: Buffer.byteLength(html) });
    }
    const row = { path, ms: Math.round(samples.reduce((total, row) => total + row.ms, 0) / samples.length), bytes: Math.round(samples.reduce((total, row) => total + row.bytes, 0) / samples.length) };
    results.push(row); console.log(JSON.stringify(row));
  }
  const { writeFile } = await import('node:fs/promises');
  await writeFile(process.env.PERF_OUTPUT || '/tmp/selmo-performance.json', JSON.stringify(results, null, 2));
} finally { await browser.close(); }
