import fs from 'node:fs';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
const db=new DatabaseSync(':memory:');
for(const p of fs.readdirSync('drizzle').filter(x=>x.endsWith('.sql')).sort())db.exec(fs.readFileSync('drizzle/'+p,'utf8'));
const env={OWNER_EMAIL:'qa@local.invalid',DB:{prepare(sql){let params=[];return {bind(...p){params=p;return this},async all(){return {results:db.prepare(sql).all(...params)}},async first(){return db.prepare(sql).get(...params)||null},async run(){return db.prepare(sql).run(...params)}}}}};
const worker=(await import('data:text/javascript;base64,'+Buffer.from(fs.readFileSync('dist/server/index.js','utf8')).toString('base64'))).default;
const owner={'oai-authenticated-user-id':'qa','oai-authenticated-user-email':'qa@local.invalid'};
const req=(path,body,headers={})=>worker.fetch(new Request('https://qa.local.invalid'+path,{method:body?'POST':'GET',headers:{...headers,...(body?{'content-type':'application/json'}:{})},...(body?{body:JSON.stringify(body)}:{})}),env);
assert.equal((await req('/api/admin/alerts')).status,403);
// Bad client input should not become a server error or a successful update.
for(const path of ['/api/admin/status','/api/admin/product']){
  for(const raw of ['{','null','[]']){
    const r=await worker.fetch(new Request('https://qa.local.invalid'+path,{method:'POST',headers:{...owner,'content-type':'application/json'},body:raw}),env);
    assert.equal(r.status,400,path+' '+raw);
  }
}
assert.equal((await req('/api/admin/status',{id:'DE-'+'A'.repeat(32),status:'Confirmed'},owner)).status,404);
for(const name of ['constructor','toString','__proto__']){
  assert.equal((await req('/reference/'+name)).status,404);
}

let a=await(await req('/api/admin/alerts',null,owner)).json();assert.equal(a.total,0);assert.deepEqual(a.channels,{email:false,whatsapp:false});
const payload={name:'Synthetic QA',phone:'0000000000',preference:'Store pickup',requestKey:crypto.randomUUID(),items:[{id:1,qty:1}]};
const originalFetch=globalThis.fetch;const calls=[];
try{
globalThis.fetch=async(url,options)=>{calls.push({url,options});return Response.json({id:'mock-provider-response'})};
let r=await req('/api/orders',payload);assert.equal(r.status,201);assert.equal(calls.length,0);
a=await(await req('/api/admin/alerts',null,owner)).json();assert.equal(a.total,1);assert.equal(a.recent[0].email_status,'not_configured');
Object.assign(env,{RESEND_API_KEY:'mock',ALERT_EMAIL_FROM:'alerts@local.invalid',WHATSAPP_ACCESS_TOKEN:'mock',WHATSAPP_PHONE_NUMBER_ID:'123',WHATSAPP_ORDER_TEMPLATE:'mock_order',WHATSAPP_GRAPH_VERSION:'v27.0'});
const p2={...payload,requestKey:crypto.randomUUID()};const pair=await Promise.all([req('/api/orders',p2),req('/api/orders',p2)]);assert.deepEqual(pair.map(x=>x.status).sort(),[200,201]);assert.equal(calls.length,2);
for(const c of calls){assert.ok(!c.options.body.includes('Synthetic QA'));assert.ok(!c.options.body.includes('0000000000'))}
a=await(await req('/api/admin/alerts',null,owner)).json();assert.equal(a.total,2);assert.equal(a.new_count,2);assert.equal(a.recent.filter(x=>x.email_status==='provider_accepted').length,1);assert.equal(a.recent.filter(x=>x.whatsapp_status==='provider_accepted').length,1);
globalThis.fetch=async()=>new Response('mock failed',{status:503});r=await req('/api/orders',{...payload,requestKey:crypto.randomUUID()});assert.equal(r.status,201);a=await(await req('/api/admin/alerts',null,owner)).json();assert.ok(a.recent.some(x=>x.email_status==='review_required'&&x.whatsapp_status==='review_required'));assert.equal(a.total,3);
env.GMAIL_ALERT_URL='https://script.google.com/macros/s/mock-deployment/exec';env.GMAIL_ALERT_SECRET='synthetic-secret-for-qa-only-123456789';let gmailCalls=0;
globalThis.fetch=async(url,opts)=>{if(url.startsWith('https://script.google.com/')){gmailCalls++;const b=JSON.parse(opts.body);const key=await crypto.subtle.importKey('raw',new TextEncoder().encode(env.GMAIL_ALERT_SECRET),{name:'HMAC',hash:'SHA-256'},false,['sign']);const expected=Array.from(new Uint8Array(await crypto.subtle.sign('HMAC',key,new TextEncoder().encode(b.id+'|'+b.ts))),x=>x.toString(16).padStart(2,'0')).join('');assert.equal(b.sig,expected);assert.ok(Math.abs(Date.now()-b.ts)<5000);assert.equal(Object.keys(b).length,3);return Response.json({ok:true})}return Response.json({id:'mock-whatsapp'})};
r=await req('/api/orders',{...payload,requestKey:crypto.randomUUID()});assert.equal(r.status,201);assert.equal(gmailCalls,1);
a=await(await req('/api/admin/alerts',null,owner)).json();assert.ok(a.recent.some(x=>x.email_status==='provider_accepted'));assert.equal(a.total,4);
console.log('Passed: owner-only alert feed, no credentials fallback, persistent alert journal, exactly one provider request per channel on duplicate checkout, PII minimization, and failure isolation (mock only).');
}finally{globalThis.fetch=originalFetch;db.close()}
