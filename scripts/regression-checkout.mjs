import assert from 'node:assert/strict';
import fs from 'node:fs';
import { test } from 'node:test';

const sample=fs.readFileSync(new URL('../web/catalog.json',import.meta.url),'utf8');
const source=fs.readFileSync(new URL('../worker/index.js',import.meta.url),'utf8');
const worker=(await import('data:text/javascript;base64,'+Buffer.from('const SAMPLE='+sample+';\n'+source).toString('base64'))).default;
const ownerHeaders={'oai-authenticated-user-id':'owner-test','oai-authenticated-user-email':'owner@example.invalid'};
function fixture(storedImage=null){
  let writes=0;
  const env={OWNER_EMAIL:'owner@example.invalid',DB:{prepare(){return {
    bind(){return this},all:async()=>({results:[]}),first:async()=>storedImage?{image:storedImage}:null,
    run:async()=>{writes++;return {success:true}}
  }}}};
  return {env,writes:()=>writes,getImage:()=>worker.fetch(new Request('https://test.example/api/product-image?id=1'),env),request:(path,body,headers={})=>worker.fetch(new Request('https://test.example'+path,{
    method:'POST',headers:{'content-type':'application/json',...headers},body:typeof body==='string'?body:JSON.stringify(body)
  }),env)};
}
const pickup={name:'Synthetic QA',phone:'0000000000',preference:'Store pickup',items:[{id:1,qty:1}]};
test('keyless delivery requests still require delivery details',async()=>{
  const f=fixture(); const r=await f.request('/api/orders',{...pickup,preference:'Ask about delivery'});
  assert.equal(r.status,400);assert.equal(f.writes(),0);
});
test('valid keyless delivery request remains supported',async()=>{
  const f=fixture(); const r=await f.request('/api/orders',{...pickup,preference:'Ask about delivery',city:'Patna',state:'Bihar',pin:'800001'});
  assert.equal(r.status,201);assert.equal(f.writes(),1);
});
test('rejects non-numeric order item types without database writes',async()=>{
  for(const item of [{id:true,qty:1},{id:1,qty:true},{id:[1],qty:1},{id:1,qty:[1]},{id:1,qty:'1'},[1,1]]){
    const f=fixture();const r=await f.request('/api/orders',{...pickup,items:[item]});
    assert.equal(r.status,400,JSON.stringify(item));assert.equal(f.writes(),0);
  }
});
test('accepts numeric order items',async()=>{
  const f=fixture();const r=await f.request('/api/orders',pickup);assert.equal(r.status,201);assert.equal(f.writes(),1);
});
test('malformed admin JSON and non-object bodies return 400 not 503',async()=>{
  for(const path of ['/api/admin/status','/api/admin/product']){
    for(const raw of ['{','null','[]','true']){
      const f=fixture();const r=await f.request(path,raw,ownerHeaders);assert.equal(r.status,400,path+' '+raw);assert.equal(f.writes(),0);
    }
  }
});
test('admin inventory rejects coercible non-number fields and non-boolean active',async()=>{
  const product={id:1,name:'QA',category:'Buttons',unit:'piece',price:123,stock:5,active:true};
  for(const change of [{id:true},{price:null},{stock:[]},{active:'false'}]){
    const f=fixture();const r=await f.request('/api/admin/product',{...product,...change},ownerHeaders);
    assert.equal(r.status,400,JSON.stringify(change));assert.equal(f.writes(),0);
  }
  const f=fixture();assert.equal((await f.request('/api/admin/product',product,ownerHeaders)).status,200);assert.equal(f.writes(),1);
});

test('rejects malformed supplied request keys before inserting orders',async()=>{
  for(const key of [true,42,[],{},'', 'a'.repeat(65),' '.repeat(16), 'invalid-key']){
    const f=fixture();const r=await f.request('/api/orders',{...pickup,requestKey:key});
    assert.equal(r.status,400,JSON.stringify(key));assert.equal(f.writes(),0);
  }
});

test('malformed Base64 product image is rejected before writing inventory',async()=>{
  const product={id:1,name:'QA',category:'Buttons',unit:'piece',price:123,stock:5,active:true};
  for(const image of ['data:image/png;base64,A===','data:image/png;base64,A','data:image/webp;base64,====']){
    const f=fixture();const r=await f.request('/api/admin/product',{...product,image},ownerHeaders);
    assert.equal(r.status,400,image);assert.equal(f.writes(),0);
  }
  const f=fixture();
  const valid='data:image/png;base64,iVBORw0KGgo=';
  assert.equal((await f.request('/api/admin/product',{...product,image:valid},ownerHeaders)).status,200);
  assert.equal(f.writes(),1);
});
test('invalid legacy stored image returns 404 instead of service failure',async()=>{
  assert.equal((await fixture('data:image/png;base64,A===').getImage()).status,404);
  const valid=await fixture('data:image/png;base64,iVBORw0KGgo=').getImage();
  assert.equal(valid.status,200);
  assert.equal(valid.headers.get('Content-Type'),'image/png');
  assert.deepEqual([...new Uint8Array(await valid.arrayBuffer())],[137,80,78,71,13,10,26,10]);
});

test('direct storefront rejects oversized streamed public requests before reading the tail',async()=>{
  for(const [path,limit] of [['/api/orders',20000],['/api/track',2048],['/api/payment-reference',2048]]){
    const f=fixture();let produced=0,cancelled=false;
    const stream=new ReadableStream({pull(c){produced++;if(produced===1)c.enqueue(new TextEncoder().encode('x'.repeat(limit+1)));else if(produced===2)c.enqueue(new Uint8Array([32]));else c.close()},cancel(){cancelled=true}});
    const r=await worker.fetch(new Request('https://test.example'+path,{method:'POST',headers:{'content-type':'application/json'},body:stream,duplex:'half'}),f.env);
    assert.equal(r.status,413,path);assert.ok(cancelled,path);assert.ok(produced<3,path);assert.equal(f.writes(),0);
  }
});
test('product images reject declared types that do not match their actual byte signature',async()=>{
  const product={id:1,name:'QA',category:'Buttons',unit:'piece',price:123,stock:5,active:true};
  for(const image of ['data:image/png;base64,SGVsbG8=','data:image/jpeg;base64,iVBORw0KGgo=','data:image/webp;base64,SGVsbG8=']){
    const f=fixture();assert.equal((await f.request('/api/admin/product',{...product,image},ownerHeaders)).status,400);assert.equal(f.writes(),0);
    assert.equal((await fixture(image).getImage()).status,404);
  }
});
test('direct admin image upload rejects oversized input before reading remaining bytes',async()=>{
  const f=fixture();let cancelled=false,produced=0;
  const stream=new ReadableStream({pull(c){produced++;if(produced===1)c.enqueue(new TextEncoder().encode('x'.repeat(500001)));else if(produced===2)c.enqueue(new Uint8Array([32]));else c.close()},cancel(){cancelled=true}});
  const r=await worker.fetch(new Request('https://test.example/api/admin/product',{method:'POST',headers:{...ownerHeaders,'content-type':'application/json'},body:stream,duplex:'half'}),f.env);
  assert.equal(r.status,413);assert.ok(cancelled);assert.ok(produced<3);assert.equal(f.writes(),0);
});
