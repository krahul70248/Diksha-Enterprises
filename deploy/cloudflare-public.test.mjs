import assert from 'node:assert/strict';
import app from './cloudflare-public.mjs';
const base='https://diksha-enterprises.example';
let calls=[];
globalThis.fetch=async (u,opts)=>{calls.push([String(u),opts]); return new Response('{"ok":true}',{headers:{'Content-Type':'application/json','Set-Cookie':'session=should-not-pass','Cache-Control':'public,max-age=90'}})};
let r=await app.fetch(new Request(base+'/api/catalog',{headers:{cookie:'secret',authorization:'Bearer dummy','oai-authenticated-user-email':'fake'}}));
assert.equal(r.status,200); assert.equal(calls.length,1); assert.equal(calls[0][1].headers.has('cookie'),false); assert.equal(calls[0][1].headers.has('authorization'),false); assert.equal(r.headers.get('set-cookie'),null); assert.equal(r.headers.get('cache-control'),'no-store');
assert.equal((await app.fetch(new Request(base+'/api/admin/orders'))).status,404);
assert.equal((await app.fetch(new Request(base+'/admin'))).status,302);
assert.equal((await app.fetch(new Request(base+'/api/orders',{method:'POST',headers:{origin:'https://other.example','content-type':'application/json'},body:'{}'}))).status,403);
assert.equal((await app.fetch(new Request(base+'/api/orders',{method:'POST',headers:{origin:base,'content-type':'application/json'},body:'{}'}))).status,200);
assert.equal(calls[1][1].headers.get('origin'),'https://diksha-enterprises-kunauli.rahul-kumar-5568.chatgpt.site');
assert.equal((await app.fetch(new Request(base+'/api/track',{method:'POST',headers:{origin:base,'content-type':'application/json'},body:'x'.repeat(2049)}))).status,413);
assert.equal((await app.fetch(new Request(base+'/api/catalog',{method:'POST',headers:{origin:base},body:'{}'}))).status,404);
console.log('Gateway checks passed: strict routes, sensitive header stripping, owner redirect, origin, size and method restrictions.');

const old='https://diksha-enterprises-kunauli.rahul-kumar-5568.chatgpt.site';
globalThis.fetch=async (u)=>new Response(String(u).includes('sitemap')?'<urlset><url><loc>'+old+'/</loc></url></urlset>':'<html><head><link rel="canonical" href="'+old+'/"><meta property="og:url" content="'+old+'/"></head></html>',{headers:{'Content-Type':String(u).includes('sitemap')?'application/xml':'text/html'}});
r=await app.fetch(new Request(base+'/'));const html=await r.text();assert.match(html,/google-site-verification/);assert.match(html,/diksha-enterprises.krahul70248.workers.dev/);assert.equal(html.includes(old),false);
r=await app.fetch(new Request(base+'/sitemap.xml'));assert.match(await r.text(),/diksha-enterprises.krahul70248.workers.dev/);
r=await app.fetch(new Request(base+'/robots.txt'));assert.match(await r.text(),/Disallow: \/api\//);
console.log('SEO canonical, verification, robots and sitemap passed');

assert.match(html,/<title>Diksha Enterprises Kunauli/);assert.match(html,/"@type":"WebSite"/);assert.equal((html.match(/property="og:url"/g)||[]).length,1);assert.match(html,/name="description" content="Diksha Enterprises in Kunauli/);
const h=await app.fetch(new Request(base+'/sitemap.xml',{method:'HEAD'}));assert.equal(h.status,200);assert.match(h.headers.get('content-type'),/application\/xml/);assert.equal(await h.text(),'');
globalThis.fetch=async()=>new Response('<html><head><title>Product</title><meta name="robots" content="noindex"><link rel="canonical" href="'+old+'/?product=1"></head></html>',{headers:{'Content-Type':'text/html','X-Robots-Tag':'noindex'}});const product=await app.fetch(new Request(base+'/?product=1'));assert.equal(product.headers.get('x-robots-tag'),'noindex');assert.match(await product.text(),/<title>Product<\/title>/);
console.log('Stable sitemap and unique local storefront metadata; product noindex preserved.');
