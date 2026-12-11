import fs from 'node:fs';import path from 'node:path';
const read=p=>fs.readFileSync(p,'utf8');fs.rmSync('dist',{recursive:true,force:true});fs.mkdirSync('dist/server',{recursive:true});fs.mkdirSync('dist/.openai',{recursive:true});
const refs=Object.fromEntries(fs.readdirSync('web/reference').filter(x=>x.endsWith('.webp')).map(x=>[x,fs.readFileSync('web/reference/'+x).toString('base64')]));
const qr=fs.existsSync('web/payment/merchant.webp')?fs.readFileSync('web/payment/merchant.webp').toString('base64'):null;
const prefix='const MERCHANT_QR='+JSON.stringify(qr)+';\n'+'const REFERENCES='+JSON.stringify(refs)+';\n'+'const HOME='+JSON.stringify(read('web/index.html'))+';\nconst ADMIN='+JSON.stringify(read('web/admin.html'))+';\nconst SAMPLE='+read('web/catalog.json')+';\nconst ROBOTS='+JSON.stringify(read('web/robots.txt'))+';\nconst SITEMAP='+JSON.stringify(read('web/sitemap.xml'))+';\n';
fs.writeFileSync('dist/server/index.js',prefix+read('worker/index.js'));fs.copyFileSync('.openai/hosting.json','dist/.openai/hosting.json');fs.cpSync('drizzle','dist/drizzle',{recursive:true});console.log('Worker artifact built');
