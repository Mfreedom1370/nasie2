(() => {
  'use strict';
  const META='nasie-employee-owner-meta-v1';
  const endpointPattern=/^https:\/\/[a-z0-9]{20}\.supabase\.co\/functions\/v1\/nasie-readonly$/;
  const tokenPattern=/^[A-Za-z0-9_-]{43}$/;
  const intPattern=/^-?(?:0|[1-9]\d{0,25})$/;
  const money=(v, signed=true)=>{
    if(typeof v==='number'&&!Number.isSafeInteger(v))throw Error('amount');
    const s=String(v);
    if(!intPattern.test(s)||(!signed&&s.startsWith('-')))throw Error('amount');
    return s==='-0'?'0':s;
  };
  const iso=v=>Number.isFinite(v)&&v>0?new Date(v).toISOString():null;
  const name=v=>{
    const s=String(v??'').trim();if(!s||s.length>200)throw Error('name');
    return s;
  };
  const browserStorage=window.localStorage;
  const parse=(s,fallback)=>{try{return JSON.parse(s||'null')??fallback}catch{return fallback}};
  const configVault=window.NasieNative;
  const loadConfig=()=>{try{return configVault?.employeeOwnerConfig?.()??''}catch{return ''}};
  let config=parse(loadConfig(),{}), meta=parse(browserStorage.getItem(META),{});
  if(!config||!endpointPattern.test(config.base)||!tokenPattern.test(config.token))config={};
  let timer,pending=false,changed=false,inflight=null,status='';
  function projection(){
    const {balances}=Ledger.index(), book=Store.d.hesabdarOffline??{};
    const customers=Store.d.customers.map(c=>({name:name(c.name),balance:money(balances.get(c.id)??0)}));
    const byKey=new Map();
    for(const [ordinal,row] of (book.history??[]).entries()){
      if(!row||!Number.isFinite(row.at)||row.at<=0)continue;
      if(!byKey.has(row.key))byKey.set(row.key,[]);
      byKey.get(row.key).push({...row,ordinal});
    }
    const products=Object.entries(book.products??{}).map(([key,p])=>{
      const currentPrice=money(p.price,false), history=(byKey.get(key)??[]).sort((a,b)=>b.at-a.at||b.ordinal-a.ordinal);
      const pricedAt=Number.isFinite(p.priceAt)&&p.priceAt>0?p.priceAt:null;
      let idx=history.findIndex(row=>row.at===pricedAt&&money(row.after,false)===currentPrice);
      if(idx<0)idx=history.findIndex(row=>money(row.after,false)===currentPrice);
      const latest=history[idx],at=pricedAt??latest?.at;
      const prior=latest?history[idx+1]:history.find(row=>row.at<at);
      const fallback=latest?.before;
      return {name:name(p.name),currentPrice,previousPrice:prior?money(prior.after,false):fallback==null?null:money(fallback,false),
        currentDate:iso(at),previousDate:iso(prior?.at)};
    });
    return {customers,products};
  }
  const text=n=>{status=n;const x=document.getElementById('employee-owner-status');if(x)x.textContent=n;};
  const digest=async str=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(str))),
    v=>v.toString(16).padStart(2,'0')).join('');
  const saveMeta=()=>browserStorage.setItem(META,JSON.stringify(meta));
  function schedule(ms=700){
    if(!config.enabled)return;
    clearTimeout(timer);timer=setTimeout(()=>void sync(),ms);
  }
  async function sync(){
    if(!config.enabled||Store.blocked||Store.writeAllowed===false||document.visibilityState==='hidden')return;
    if(pending){changed=true;return;}
    const selected=config;
    pending=true;changed=false;
    try{
      const data=projection();
      if(!data.customers.length&&!data.products.length){text('فهرست خالی ارسال نشد تا اطلاعات شاگرد پاک نشود.');return;}
      const hash=await digest(JSON.stringify(data));
      if(selected!==config)return;
      if(meta.sent===hash){if(!status)text('فهرست به‌روز است.');return;}
      if(meta.pending!==hash){
        meta={...meta,pending:hash,seq:Math.max(Date.now(),(Number(meta.seq)||0)+1)};
        saveMeta();
      }
      const payload=JSON.stringify({version:1,sourceAt:new Date(meta.seq).toISOString(),...data});
      const controller=new AbortController();inflight=controller;
      const timeout=setTimeout(()=>controller.abort(),12000);
      text('در حال به‌روزرسانی نمای شاگرد…');
      try {
        const response=await fetch(selected.base+'/snapshot',{method:'POST',cache:'no-store',redirect:'error',
          headers:{Authorization:'Bearer '+selected.token,'Content-Type':'application/json'},body:payload,signal:controller.signal});
        if(selected!==config)return;
        if(response.status===401||response.status===403){text('ارسال رد شد؛ کلید مخصوص گوشی مالک را بررسی کن.');return;}
        if(response.status===409){text('سرور فهرست تازه‌تری دارد؛ ساعت و منبع اصلی را بررسی کن.');return;}
        if(!response.ok)throw Error('push');
        meta={...meta,sent:hash};saveMeta();
        text('برای شاگرد به‌روز شد · '+new Date().toLocaleTimeString('fa-IR'));
      } finally{clearTimeout(timeout);inflight=null;}
    } catch {if(selected===config)text('ارسال انجام نشد. اطلاعات گوشی محفوظ است؛ بعداً دوباره تلاش می‌شود.');}
    finally {pending=false;if(changed||selected!==config)schedule();}
  }
  function restore(){
    const form=document.getElementById('employee-owner-form');if(!form)return;
    form.elements.endpoint.value=config.base||'';
    form.elements.token.value='';
    text(status||(config.enabled?'ارسال خودکار به نمای شاگرد روشن است.':'ارسال خاموش است.'));
  }
  function configure(event){
    event.preventDefault();
    const form=event.currentTarget;
    const base=form.elements.endpoint.value.trim().replace(/\/$/,'');
    const token=form.elements.token.value.trim()||(base===config.base?config.token:'');
    if(!endpointPattern.test(base)||!tokenPattern.test(token??'')){text('نشانی امن دفتر و کلید ۴۳ نویسه‌ای مالک را بررسی کن.');return;}
    if(!window.confirm('فقط نام و ماندهٔ مشتری‌ها و قیمت قبلی و فعلی کالاها برای دسترسی شاگرد به سرور ارسال می‌شود. ادامه می‌دهی؟'))return;
    try{
      const next={base,token,enabled:true};
      if(configVault?.setEmployeeOwnerConfig?.(JSON.stringify(next))!==true)throw Error('vault');
      const previousSeq=Number(meta.seq)||0;
      meta={seq:previousSeq};
      saveMeta();
      config=next;inflight?.abort();
      form.elements.token.value='';
      text('ارسال خودکار روشن شد.');schedule(0);
    }catch{text('ذخیرهٔ تنظیم ارسال انجام نشد.');}
  }
  function pause(){
    try{if(configVault?.setEmployeeOwnerConfig?.('')!==true)throw Error('vault');config={};clearTimeout(timer);inflight?.abort();restore();
      text('ارسال تازه متوقف شد؛ نسخهٔ قبلی روی سرور می‌ماند.');}
    catch{text('توقف ذخیره نشد؛ دوباره تلاش کن.');}
  }
  window.NasieEmployeeOwner={configure,restore,pause,send:()=>schedule(0)};
  window.addEventListener('nasie-ledger-saved',()=>{changed=true;schedule();});
  window.addEventListener('online',()=>schedule());
  document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')schedule();});
  setInterval(()=>{if(document.visibilityState==='visible')schedule();},30000);
  schedule();
})();