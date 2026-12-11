// Local-only 1,000-shopper simulation. No requests or records touch production.
import fs from 'node:fs';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { performance } from 'node:perf_hooks';
const db=new DatabaseSync(':memory:');
for(const path of fs.readdirSync('drizzle').filter(x=>x.endsWith('.sql')).sort())db.exec(fs.readFileSync('drizzle/'+path,'utf8'));
db.prepare('INSERT INTO products (id,name,category,color,unit,price,stock,description,active,updated_at) VALUES(?,?,?,?,?,?,?,?,?,?)').run(1,'QA priced lace','Laces & Borders','QA gold','metre',6500,999,'Synthetic QA-only stock',1,new Date().toISOString());
const env={OWNER_EMAIL:'qa@local.invalid',DB:{prepare(sql){let params=[];return {bind(...p){params=p;return this},async all(){await Promise.resolve();return {results:db.prepare(sql).all(...params)}},async first(){await Promise.resolve();return db.prepare(sql).get(...params)||null},async run(){await Promise.resolve();return db.prepare(sql).run(...params)}}}}};
const source=fs.readFileSync('dist/server/index.js','utf8'),worker=(await import('data:text/javascript;base64,'+Buffer.from(source).toString('base64'))).default;
const stats={requests:0,pass:0,fail:0,latencies:[],statusCounts:{},shoppers:1000,checkoutCount:0,retryMatches:0,trackingMatches:0,invalidTrackingRejected:0};
async function request(path,body,expected,headers={}){const start=performance.now();const r=await worker.fetch(new Request('https://qa.local.invalid'+path,{method:body?'POST':'GET',headers:{...(body?{'content-type':'application/json'}:{}),...headers},...(body?{body:JSON.stringify(body)}:{})}),env);stats.requests++;stats.latencies.push(performance.now()-start);stats.statusCounts[r.status]=(stats.statusCounts[r.status]||0)+1;try{assert.ok((Array.isArray(expected)?expected:[expected]).includes(r.status),path+' expected '+expected+' got '+r.status);stats.pass++}catch(e){stats.fail++;throw e}return r}
const regions=[['Patna','Bihar','800001'],['New Delhi','Delhi','110001'],['Mumbai','Maharashtra','400001'],['Bengaluru','Karnataka','560001'],['Chennai','Tamil Nadu','600001'],['Kolkata','West Bengal','700001'],['Guwahati','Assam','781001'],['Jaipur','Rajasthan','302001'],['Lucknow','Uttar Pradesh','226001'],['Hyderabad','Telangana','500001'],['Kochi','Kerala','682001'],['Bhopal','Madhya Pradesh','462001'],['Ahmedabad','Gujarat','380001'],['Bhubaneswar','Odisha','751001'],['Chandigarh','Chandigarh','160017'],['Ranchi','Jharkhand','834001'],['Raipur','Chhattisgarh','492001']];
const start=performance.now();
const flows=Array.from({length:1000},(_,i)=>(async()=>{
 const phone=String(i).padStart(10,'0'),id=i%4===0?1:2+i%27,qty=i%5+1,cat=await (await request('/api/catalog',null,200)).json();assert.equal(cat.length,28);assert.ok(cat.some(x=>x.id===id));
 const im=await request('/reference/'+id+'.webp',null,200);assert.ok((await im.arrayBuffer()).byteLength>1000);
 const [city,state,pin]=regions[i%regions.length];const payload={name:'QA shopper '+i,phone,preference:['Store pickup','Ask about delivery','Bulk / wholesale inquiry'][i%3],pin,...(i%3===1?{city,state,address:'Synthetic QA address'}:{}),notes:'Synthetic local test; do not fulfill',requestKey:crypto.randomUUID(),items:[{id,qty}]};
 const [r1,r2]=await Promise.all([request('/api/orders',payload,[200,201]),request('/api/orders',payload,[200,201])]);const [o1,o2]=await Promise.all([r1.json(),r2.json()]);assert.equal(o1.id,o2.id);assert.equal([r1.status,r2.status].filter(s=>s===201).length,1);assert.equal(o1.quote,id!==1);assert.equal(o1.subtotal,id===1?6500*qty:null);stats.checkoutCount++;stats.retryMatches++;
 const track=await (await request('/api/track',{id:o1.id,phone},200)).json();assert.equal(track.id,o1.id);assert.equal(track.items[0].qty,qty);assert.equal(track.delivery_address,undefined);stats.trackingMatches++;
 await request('/api/track',{id:o1.id,phone:'9999999999'},404);stats.invalidTrackingRejected++;
 await request('/api/orders',{...payload,items:[{id,qty:qty+1}]},409);
 await request('/api/admin/orders',null,403);
})());
const outcomes=await Promise.allSettled(flows);const rejected=outcomes.filter(x=>x.status==='rejected');for(const e of rejected)console.error(e.reason);
assert.equal(rejected.length,0);assert.equal(db.prepare('SELECT count(*) AS count FROM orders').get().count,1000);
const noStock={name:'Synthetic stock test',phone:'0000009999',preference:'Store pickup',requestKey:crypto.randomUUID(),items:[{id:1,qty:1000}]};
await request('/api/orders',noStock,400);await request('/api/orders',{...noStock,items:[{id:99999,qty:1}]},400);await request('/api/orders',{...noStock,items:[null]},400);await request('/api/orders',{...noStock,items:[{id:2,qty:1}]},403,{origin:'https://other.invalid'});await request('/api/admin/orders',null,200,{'oai-authenticated-user-id':'owner-qa','oai-authenticated-user-email':'qa@local.invalid'});
await request('/api/orders',{...noStock,preference:'Ask about delivery',items:[{id:2,qty:1}]},400);
await request('/api/orders',{...noStock,preference:'Ask about delivery',city:'Test',state:'Invalid',pin:'000000',items:[{id:2,qty:1}]},400);
assert.equal(db.prepare('SELECT count(*) AS count FROM orders WHERE delivery_city IS NOT NULL').get().count,333);
const ownerHeaders={'oai-authenticated-user-id':'owner-qa','oai-authenticated-user-email':'qa@local.invalid'};
const ids=new Set();for(let page=1;page<=40;page++){const result=await (await request('/api/admin/order-page?page='+page,null,200,ownerHeaders)).json();assert.equal(result.total,1000);assert.equal(result.rows.length,25);for(const row of result.rows)ids.add(row.id)}assert.equal(ids.size,1000);
const search=await (await request('/api/admin/order-page?status=New&q=QA%20shopper%20999',null,200,ownerHeaders)).json();assert.equal(search.total,1);assert.equal(search.rows[0].name,'QA shopper 999');
await request('/api/admin/order-page',null,403);
const seo=await (await request('/sitemap.xml',null,200)).text();assert.ok(seo.includes('?product=1'));assert.ok(!seo.includes('?product=2'));
const duration=performance.now()-start;stats.latencies.sort((a,b)=>a-b);const p=(pct)=>stats.latencies[Math.min(stats.latencies.length-1,Math.ceil(pct*stats.latencies.length)-1)];const result={...stats,latencies:undefined,localDurationMs:Math.round(duration),localP50Ms:+p(.5).toFixed(2),localP95Ms:+p(.95).toFixed(2),localP99Ms:+p(.99).toFixed(2),uniqueOrders:db.prepare('SELECT count(*) AS count FROM orders').get().count,ownerPages:40,ownerRecordsVerified:ids.size,regions:regions.length,deliveryRequests:333,simulatedOnly:true};
console.log(JSON.stringify(result,null,2));fs.writeFileSync('docs/load-test-results.json',JSON.stringify(result,null,2)+'\n');db.close();
