import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
const html=fs.readFileSync('web/admin.html','utf8');
const ids=[...html.matchAll(/\bid="([^"]+)"/g)].map(x=>x[1]);
assert.equal(new Set(ids).size,ids.length);
const nodes=new Map();
const mk=()=>({value:'',innerHTML:'',textContent:'',hidden:false,disabled:false,checked:false,style:{},dataset:{},querySelectorAll:()=>[],setAttribute(k,v){this[k]=v}});
const get=id=>{if(!nodes.has(id))nodes.set(id,mk());return nodes.get(id)};
const tabs=['ordersPanel','inventoryPanel','alertsPanel','shippingPanel'].map(id=>Object.assign(mk(),{dataset:{tab:id}}));
const testOrder={id:'DE-TEST',name:'TEST ORDER — DO NOT FULFILL',phone:'0000000000',preference:'Store pickup',created_at:'2026-12-11T14:02:00Z',status:'New',subtotal:null,payment_state:'Awaiting quote',items:[{name:'QA lace',qty:1,unit:'metre',sample:true}],notes:'Synthetic'};
const mock={
document:{getElementById:get,querySelectorAll:()=>tabs,activeElement:null},
window:{},console,setInterval:()=>0,
fetch:async path=>({ok:true,json:async()=>path.includes('/products')?{saved:[],samples:[]}:path.includes('/alerts')?{total:1,new_count:1,channels:{email:false,whatsapp:false},recent:[]}:{rows:[testOrder],counts:[{status:'New',n:1}],page:1,size:25,total:1}})
};
vm.createContext(mock);vm.runInContext(html.match(/<script>([\s\S]*?)<\/script>/)[1],mock);
await new Promise(r=>setTimeout(r,20));
assert.equal(get('metricNew').textContent,1);assert.equal(get('metricTotal').textContent,1);assert.match(get('orders').innerHTML,/TEST ORDER/);assert.doesNotMatch(get('orders').innerHTML,/tel:0000000000/);
tabs[1].onclick();assert.equal(get('inventoryPanel').hidden,false);assert.equal(get('ordersPanel').hidden,true);assert.equal(get('pageHeading').textContent,'Inventory management');
tabs[2].onclick();assert.match(get('alertChannels').textContent,/not connected/);
tabs[3].onclick();assert.equal(get('shippingPanel').hidden,false);
const escaped=vm.runInContext("orderCard({id:'x',name:'<img src=x onerror=alert(1)>',phone:'1234567890',status:'New',created_at:'2026-12-11',preference:'Store pickup',subtotal:100,items:[],notes:''},false)",mock);
assert.ok(!escaped.includes('<img src=x'));assert.ok(escaped.includes('&lt;img'));assert.ok(escaped.includes('https://wa.me/911234567890'));
console.log('Passed: unique IDs, tab navigation, real-data metrics, order cards, test-order badge, notification status, and escaped customer fields.');
