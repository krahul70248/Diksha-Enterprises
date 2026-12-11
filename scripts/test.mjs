import fs from 'node:fs';
import assert from 'node:assert/strict';
import vm from 'node:vm';
const source=fs.readFileSync('dist/server/index.js','utf8');
const m=await import('data:text/javascript;base64,'+Buffer.from(source).toString('base64'));
const worker=m.default;
const env={OWNER_EMAIL:'owner@example.com',DB:{prepare(){return {bind(){return this},all:async()=>({results:[]}),first:async()=>null,run:async()=>({success:true})}}}};
const request=(path,body)=>worker.fetch(new Request('https://test.example'+path,body?{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body)}:{}),env);
assert.equal((await request('/')).status,200);
const home=await (await request('/')).text();assert.match(home,/google-site-verification/);assert.match(home,/From our actual shop/);for(const id of [1,3,4,5,7]){const r=await request('/reference/owner-'+id+'.webp');assert.equal(r.status,200);assert.ok((await r.arrayBuffer()).byteLength>1000)}
const head=await worker.fetch(new Request('https://test.example/',{method:'HEAD'}),env);assert.equal(head.status,200);assert.equal(await head.text(),'');
const icon=await request('/favicon.svg');assert.equal(icon.status,200);assert.match(icon.headers.get('Content-Type'),/image\/svg/);
for(const raw of ['null','[]','{']){const x=await worker.fetch(new Request('https://test.example/api/track',{method:'POST',headers:{'content-type':'application/json'},body:raw}),env);assert.equal(x.status,400)}

const shared=await request('/?product=1');assert.equal(shared.status,200);assert.match(await shared.text(),/noindex,follow/);
assert.equal((await request('/?product=999999')).status,404);
assert.equal((await request('/api/admin/order-page')).status,403);
const catalog=await (await request('/api/catalog')).json();assert.equal(catalog.length,28);
for(let i=1;i<=28;i++){const r=await request('/reference/'+i+'.webp');assert.equal(r.status,200);assert.equal(r.headers.get('Content-Type'),'image/webp');assert.ok((await r.arrayBuffer()).byteLength>1000)}
assert.equal((await request('/api/admin/orders')).status,403);
assert.equal((await request('/api/orders',{name:'QA',phone:'x',preference:'Store pickup',items:[{id:1,qty:1}]})).status,400);
let r=await request('/api/orders',{name:'QA',phone:'0000000000',preference:'Store pickup',items:[{id:1,qty:2}]});assert.equal(r.status,201);assert.equal((await r.json()).quote,true);
assert.equal((await request('/api/track',{id:'invalid',phone:'0000000000'})).status,400);
const html=fs.readFileSync('web/index.html','utf8');const script=html.match(/<script>([\s\S]*?)<\/script>/)[1];new Function(script);new Function(fs.readFileSync('web/admin.html','utf8').match(/<script>([\s\S]*?)<\/script>/)[1]);
const elements=new Map(),mk=()=>({value:'',checked:false,hidden:false,innerHTML:'',textContent:'',classList:{add(){},remove(){},toggle(){}},style:{},scrollIntoView(){},querySelector(){return {focus(){}}},addEventListener(){},contains(){return false}});const document={getElementById:id=>{if(!elements.has(id))elements.set(id,mk());return elements.get(id)},querySelector:()=>({value:'all',checked:true}),body:{style:{}},addEventListener(){}};let body;const context={document,localStorage:{getItem:()=>null,setItem(){},removeItem(){}},fetch:async(p,o)=>p==='/api/catalog'?{ok:true,json:async()=>catalog}:{ok:true,json:async()=>{body=JSON.parse(o.body);return{id:'DE-TEST',quote:true}}},setTimeout:()=>0,clearTimeout(){},console,window:{open(){}},navigator:{clipboard:{writeText(){}}}};vm.createContext(context);vm.runInContext(script,context);await new Promise(resolve=>setTimeout(resolve,20));
vm.runInContext("toggleCompare(1);toggleCompare(2);details(3);$('search').value='pearl';updateSuggest();add(1);add(1);buyNow(2,3);$('customer').value='QA';$('phone').value='0000000000';$('pref').value='Store pickup';",context);
assert.ok(vm.runInContext("data.some(p=>matches(p,'pearl buttn'))",context));assert.ok(vm.runInContext("data.some(p=>matches(p,'बटन'))",context));assert.equal(vm.runInContext('compare.length',context),2);assert.equal(vm.runInContext('recent[0]',context),3);assert.ok(elements.get('suggest').innerHTML.includes('Pearl'));await vm.runInContext('placeOrder()',context);assert.equal(body.items[0].id,2);assert.equal(body.items[0].qty,3);assert.equal(body.preference,'Store pickup');assert.equal(vm.runInContext('JSON.stringify(cart)',context),'{"1":2}');vm.runInContext('checkoutCart();',context);await vm.runInContext('placeOrder()',context);assert.equal(vm.runInContext('Object.keys(cart).length',context),0);
console.log('Passed: catalog, 28 images, admin authorization, server validation, order request, tracking validation, compare, recent, suggestions, Buy Now and cart checkout.');
