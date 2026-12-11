// Public storefront gateway. Existing Sites remains the sole data store and owner-auth boundary.
// Do not forward credentials, cookies, identity headers, private admin APIs, or arbitrary destinations.
const UPSTREAM = "https://diksha-enterprises-kunauli.rahul-kumar-5568.chatgpt.site";
const PRIMARY = "https://diksha-enterprises.krahul70248.workers.dev";
const VERIFY = '<meta name="google-site-verification" content="zmYGb-EVMWuq_SEMyDnDdlS8pCMMLn_ManvoIFDfUzw">';
const READ = new Set(["/", "/favicon.svg", "/favicon.ico", "/robots.txt", "/sitemap.xml", "/api/catalog", "/api/product-image"]);
const WRITE = new Map([["/api/orders", 20000], ["/api/track", 2048], ["/api/payment-reference", 2048]]);
const deny = (status, message) => new Response(JSON.stringify({error:message}), {status,headers:{"Content-Type":"application/json; charset=utf-8","Cache-Control":"no-store","X-Content-Type-Options":"nosniff"}});
export default {
 async fetch(request) {
  const url = new URL(request.url);
  const path = url.pathname;
  const method = request.method;
  if (path === "/admin" && (method === "GET" || method === "HEAD")) return Response.redirect(UPSTREAM+"/admin", 302);
  if(path==="/robots.txt"&&(method==="GET"||method==="HEAD"))return new Response(method==="HEAD"?null:"User-agent: *\nAllow: /\nDisallow: /admin\nDisallow: /api/\nSitemap: "+PRIMARY+"/sitemap.xml\n",{headers:{"Content-Type":"text/plain; charset=utf-8","Cache-Control":"public, max-age=3600","X-Content-Type-Options":"nosniff"}});
  const read = (method === "GET" || method === "HEAD") && (READ.has(path) || /^\/reference\/[A-Za-z0-9_-]+\.webp$/.test(path));
  const write = method === "POST" && WRITE.has(path);
  if (!read && !write) return deny(404,"Not found");
  const headers = new Headers();
  let body;
  if (write) {
   if (request.headers.get("origin") !== url.origin) return deny(403,"Origin not allowed");
   if (!/^application\/json(?:\s*;|$)/i.test(request.headers.get("content-type")||"")) return deny(415,"JSON required");
   const max = WRITE.get(path);
   const reader = request.body?.getReader();
   if (!reader) return deny(400,"Request body required");
   const chunks=[]; let size=0;
   try { while(true) { const {done,value}=await reader.read(); if(done)break; size+=value.byteLength; if(size>max){await reader.cancel();return deny(413,"Request too large");} chunks.push(value); } }
   catch {return deny(400,"Invalid request");}
   body=new Uint8Array(size);let offset=0;for(const chunk of chunks){body.set(chunk,offset);offset+=chunk.length;}
   headers.set("content-type","application/json");
   headers.set("origin",UPSTREAM);
  }
  // Fixed upstream URL, never constructed from hostname, headers, or a user-supplied destination.
  const target = new URL(UPSTREAM); target.pathname=path; target.search=url.search;
  try {
   const upstream = await fetch(target,{method,headers,body,redirect:"manual",signal:AbortSignal.timeout(25000)});
   if(upstream.status>=300 && upstream.status<400) return deny(502,"Store returned unexpected redirect");
   const out=new Headers();
   for(const k of ["content-type","content-security-policy","x-content-type-options","referrer-policy","x-frame-options","cache-control","etag","last-modified","x-robots-tag"]){const v=upstream.headers.get(k);if(v)out.set(k,v);}
   if(path.startsWith("/api/") || write) out.set("cache-control","no-store");
   out.set("x-content-type-options","nosniff");
   if(method==="GET"&&upstream.ok&&path==="/"&&out.get("content-type")?.includes("text/html")){
    let html=await upstream.text();
    // Keep product noindex decisions; only rewrite canonical/social metadata for this public alias.
    html=html.replace(/<link\b[^>]*rel=["']canonical["'][^>]*>/gi,tag=>tag.replaceAll(UPSTREAM,PRIMARY)).replace(/<meta\b[^>]*property=["']og:(?:url|image)["'][^>]*>/gi,tag=>tag.replaceAll(UPSTREAM,PRIMARY));
    if(!url.searchParams.has("product")&&!html.includes(VERIFY))html=html.replace(/<\/head>/i,VERIFY+"</head>");
    out.delete("etag");out.delete("last-modified");out.set("cache-control","no-store");
    return new Response(html,{status:upstream.status,headers:out});
   }
   if(method==="GET"&&upstream.ok&&path==="/sitemap.xml"){
    const xml=(await upstream.text()).replaceAll(UPSTREAM,PRIMARY);out.delete("etag");out.delete("last-modified");out.set("Content-Type","application/xml; charset=utf-8");
    return new Response(xml,{status:upstream.status,headers:out});
   }
   return new Response(method==="HEAD"?null:upstream.body,{status:upstream.status,headers:out});
  } catch {return deny(503,"Store temporarily unavailable. Please retry or contact the shop.");}
 }
};

