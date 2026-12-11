// Deploy as an Apps Script web app executing as the owner. Set ALERT_SIGNING_SECRET
// (random 256-bit value) in Script Properties, and use the same secret on the Site.
// The script sends only to the owner's fixed mailbox, and never accepts recipient/content input.
function doPost(e) {
  const reply = data => ContentService.createTextOutput(JSON.stringify(data)).setMimeType(ContentService.MimeType.JSON);
  try {
    const raw = e && e.postData && e.postData.contents;
    if (typeof raw !== 'string' || raw.length > 1024) return reply({ok:false});
    const {id, ts, sig} = JSON.parse(raw);
    if (typeof id !== 'string' || !/^DE-[A-F0-9]{32}$/.test(id) || !Number.isSafeInteger(ts) || Math.abs(Date.now()-ts)>300000 || typeof sig!=='string' || !/^[a-f0-9]{64}$/.test(sig)) return reply({ok:false});
    const secret=PropertiesService.getScriptProperties().getProperty('ALERT_SIGNING_SECRET');
    if (!secret || secret.length<32) return reply({ok:false});
    const expected=Utilities.computeHmacSha256Signature(id+'|'+ts,secret).map(b=>('0'+((b+256)%256).toString(16)).slice(-2)).join('');
    let diff=0;for(let i=0;i<expected.length;i++) diff |= expected.charCodeAt(i)^sig.charCodeAt(i);
    if(diff!==0) return reply({ok:false});
    const lock=LockService.getScriptLock();
    if(!lock.tryLock(10000))return reply({ok:false});
    try {
      const cache=CacheService.getScriptCache();
      const previous=cache.get(id);if(previous)return reply({ok:previous==='sent',duplicate:true});
      if(MailApp.getRemainingDailyQuota()<1)return reply({ok:false});
      cache.put(id,'sending',21600);
      MailApp.sendEmail('krahul70248@gmail.com','Diksha Enterprises: New order request','New order request '+id+'. Sign in to your owner dashboard: https://diksha-enterprises-kunauli.rahul-kumar-5568.chatgpt.site/admin');
      cache.put(id,'sent',21600);
      return reply({ok:true});
    } finally {lock.releaseLock();}
  } catch (_) {return reply({ok:false});}
}
