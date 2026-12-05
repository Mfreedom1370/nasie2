// nasie-release:34
Store.load();
function storageError(e){const error=e.error||e.reason;if(!error?.storeError)return;e.preventDefault();render();toast(error.message);clearTimeout(toast.h);toast.h=setTimeout(()=>$('#toast').hidden=true,10000)}
addEventListener('error',storageError);addEventListener('unhandledrejection',storageError);

const $=s=>document.querySelector(s),esc=s=>{const d=document.createElement('div');d.textContent=s??'';return d.innerHTML.replace(/"/g,'&quot;').replace(/'/g,'&#39;')};
const fmt=n=>Math.abs(Math.round(n)).toLocaleString('fa-IR'),dt=ts=>new Date(ts).toLocaleDateString('fa-IR'),tm=ts=>new Date(ts).toLocaleTimeString('fa-IR',{hour:'2-digit',minute:'2-digit'});
const lim=c=>c.limit||Store.d.set.limit,dys=c=>c.days||Store.d.set.days,find=id=>Store.d.customers.find(x=>x.id===id);
let tab='dash',pending=null,qv='',ld=new Date().setHours(0,0,0,0),entryDay=null;
function entryTime(){if(entryDay===null)return Date.now();const now=new Date(),date=new Date(entryDay);date.setHours(now.getHours(),now.getMinutes(),now.getSeconds(),now.getMilliseconds());return date.getTime()}
const an=c=>Ledger.analyze(c.id),age=c=>an(c).daysSinceOldestDebt||0;
const TYPE={credit:'نسیه',payment:'پرداخت',adjustment:'تعدیل'},SRC={manual:'✍️ دستی',voice:'🎤 صوتی',barcode:'📦 بارکد',import:'📥 انتقالی'};
function dueLbl(c){const a=an(c);if(a.overdueDays>0)return[`${fmt(a.overdueDays)} روز دیرکرد`,'warn'];if(a.todayDue)return['امروز سررسید','warn'];if(a.nextDue)return[`سررسید ${fmt(a.nextDue.daysLeft)} روز دیگر`,''];return['','']}
const dsLbl=d=>d.state==='overdue'?`${fmt(d.overdueDays)} روز دیرکرد`:d.state==='today'?'امروز سررسید':d.state==='notdue'?`${fmt(d.daysLeft)} روز تا سررسید`:'بدون سررسید';
const st=(c,b)=>b<=0?'ok':b>lim(c)?'bad':an(c).overdue.length?'warn':'';
const sumTx=(id,f)=>Ledger.entries(id).reduce((sum,t)=>sum+(f(t)?Math.abs(t.amt):0),0);
const LT={'c+':e=>`➕ مشتری جدید: ${e.n}`,'c~':e=>`✏️ ویرایش پروفایل: ${e.n}`,'c-':e=>`🗑 حذف مشتری: ${e.n}`,tx:e=>`${e.a>0?'🔴 نسیه':'🟢 پرداخت'} ${fmt(e.a)} — ${e.n}`,'tx~':e=>`ویرایش ثبت ${e.n} · ${fmt(e.a)} تومان`,'tx-':e=>`🗑 حذف ثبت ${fmt(e.a)} — ${e.n}`,rs:e=>`♻️ بازیابی: ${e.n}`};
const logText=e=>(LT[e.t]||(()=>e.t))(e);
function toast(m){const t=$('#toast');t.textContent=m;t.hidden=false;clearTimeout(toast.h);toast.h=setTimeout(()=>t.hidden=true,3000)}
function sheet(h){hideCmdSuggestions();if(cmd)cmd.open=false;$('#sheet').innerHTML=`<div class="sh"><div class="xrow"><button class="x" onclick="dismiss()" aria-label="بستن">✕</button></div><div class="box">${h}</div></div>`;$('#sheet').hidden=false}
function dismiss(){if(cmd&&cmd.open)cancelCmd();else closeSheet()}
function closeSheet(refresh=true){if(cmd)cmd.open=false;LL=null;$('#sheet').hidden=true;if(refresh)render()}
function openLocalHesabdar(){dismiss();HesabdarLocal.reset();tab='hesabdar';render()}
function render(){document.body.dataset.tab=tab;
 const storageMessage=Store.blocked||(!Store.writeAllowed?(Store.guardMessage||'ثبت فعلاً متوقف است'):Store.backupWarning);
 $('#storage-status').innerHTML=storageMessage?`<div class="bk">${esc(storageMessage)} <button onclick="tab='set';render()">بکاپ و بازیابی</button>${!Store.writeAllowed&&Store.acquireWriter?'<button onclick="Store.acquireWriter()">فعال‌کردن ثبت</button>':''}</div>`:'';
$('#total').innerHTML=`<span class="tl">جمع بدهی‌ها</span><b>${fmt(Ledger.total())}</b><span class="tl">تومان</span>`;
 document.querySelectorAll('nav button').forEach(b=>b.classList.toggle('on',b.dataset.t===tab));
 const open=tab==='set'?[...document.querySelectorAll('[data-settings-section][open]')].map(section=>section.dataset.settingsSection):[];
 $('#view').innerHTML=({dash:vDash,list:vList,log:vLog,ai:vAI,set:vSet,hesabdar:HesabdarLocal.view})[tab]();
 if(open.length)document.querySelectorAll('[data-settings-section]').forEach(section=>{section.open=open.includes(section.dataset.settingsSection)});
 document.body.classList.toggle('ai',tab==='ai')}
// ---------- داشبورد ----------
let dashboardPeriod=null;
function monthBounds(year,month){
 return [J.ts([year,month,1],0),J.ts(month===12?[year+1,1,1]:[year,month+1,1],0)];
}
function monthTransactions(year,month,live=Store.live()){
 const [start,end]=monthBounds(year,month);
 return live.filter(tx=>tx.date>=start&&tx.date<end&&tx.source!=='import');
}
function changeDashboardPeriod(){
 const yearInput=$('#dash-year'),raw=norm(yearInput.value),year=Number(raw),month=Number($('#dash-month').value);
 if(!/^\d{4}$/.test(raw)||year<1200||year>1600){
  yearInput.value=(dashboardPeriod??J.today())[0];
  return toast('سال شمسی را بین ۱۲۰۰ و ۱۶۰۰ وارد کن.');
 }
 dashboardPeriod=[year,month];
 $('#dash-monthly-metrics').innerHTML=dashboardMonthlyMetrics();
}
function dashboardMonthlyMetrics(){
 const entries=monthTransactions(...(dashboardPeriod??J.today().slice(0,2)));
 const metric=(label,type,target,icon,tone)=>{
  const total=entries.reduce((sum,tx)=>sum+(tx.type===type?tx.amount:0),0);
  return `<button class="metric ${tone}" onclick="listBy('${target}')"><span>${uiIcon(icon)}${label}</span><b>${fmt(total)}</b><small>تومان</small></button>`;
 };
 return metric('نسیهٔ ماه','credit','mDebt','wallet','bad')+metric('دریافتی ماه','payment','mPay','arrow','ok');
}
function months(){const out=[],today=J.today(),live=Store.live();
 for(let i=5;i>=0;i--){let y=today[0],m=today[1]-i;while(m<1){m+=12;y--}
  const [s,e]=monthBounds(y,m),t=monthTransactions(y,m,live);
  out.push({l:new Date(s).toLocaleDateString('fa-IR',{month:'short'}),d:t.filter(x=>x.amt>0).reduce((a,x)=>a+x.amt,0),p:-t.filter(x=>x.amt<0).reduce((a,x)=>a+x.amt,0),net:live.filter(x=>x.ts<e).reduce((a,x)=>a+x.amt,0)})}return out}
function uiIcon(name){
 const paths={home:'M3 10l9-7 9 7v10H3z M9 20v-7h6v7',people:'M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2 M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8 M17 4a4 4 0 0 1 0 8 M22 21v-2a4 4 0 0 0-3-4',chart:'M4 20V10 M10 20V4 M16 20v-7 M22 20H2',spark:'M12 3l2.5 6.5L21 12l-6.5 2.5L12 21l-2.5-6.5L3 12l6.5-2.5z',settings:'M4 7h16 M4 17h16 M8 4v6 M16 14v6',clock:'M12 8v5l3 2 M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0',arrow:'M7 17L17 7 M7 7h10v10',wallet:'M3 6h18v14H3z M3 6V3h15v3 M16 11h5v5h-5z'};
 return '<svg class="ui-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+(paths[name]||paths.chart)+'"/></svg>';
}
function vDash(){
 const cs=Store.d.customers.map(c=>({c,b:Ledger.balance(c.id)})),db=cs.filter(x=>x.b>0),over=db.filter(x=>x.b>lim(x.c));
 const late=db.filter(x=>!x.c.guest&&an(x.c).overdue.length).sort((a,b)=>an(b.c).overdueDays-an(a.c).overdueDays);
 const gs=cs.filter(x=>x.c.guest).sort((a,b)=>b.b-a.b||a.c.name.localeCompare(b.c.name,'fa')),ms=months(),top=[...db].sort((a,b)=>b.b-a.b).slice(0,5),mx=top[0]?.b||1;
 const [year,month]=dashboardPeriod??J.today();
 const maximum=Math.max(...ms.flatMap(x=>[x.d,x.p]),1);
 const bars=ms.map((x,i)=>`<rect x="${i*48+8}" y="${95-x.d/maximum*80}" width="16" height="${x.d/maximum*80}" rx="4" fill="var(--bad)"/><rect x="${i*48+26}" y="${95-x.p/maximum*80}" width="16" height="${x.p/maximum*80}" rx="4" fill="var(--ok)"/><text x="${i*48+24}" y="114" text-anchor="middle" font-size="10" fill="var(--mut)">${x.l}</text>`).join('');

 return `<div class="dashboard-layout">
 <section class="dash-story">
 <div class="hero-balance"><small>جمع بدهی‌ها</small><b>${fmt(Ledger.total())}</b><span>تومان</span></div>
 <section class="temporary-customers glass-panel"><div class="panel-heading"><h3>مشتری‌های موقت</h3><small>${fmt(gs.length)} مشتری</small></div><div class="temporary-list">${gs.map(x=>`<button onclick="profile('${x.c.id}')"><span>${esc(x.c.name)}<small>${x.b>0?(dueLbl(x.c)[0]||'حساب باز'):x.b<0?'بستانکار':'تسویه‌شده'}</small></span><b class="${st(x.c,x.b)}">${x.b<0?'−':''}${fmt(x.b)}<small>تومان</small></b></button>`).join('')||'<small>مشتری موقتی ثبت نشده.</small>'}</div></section>
 </section>
 <section class="forecast-panel glass-panel"><div class="panel-heading"><div><small>شش ماه اخیر</small><h3>روند ماندهٔ حساب‌ها</h3></div>${uiIcon('chart')}</div>${trend(ms)}<small>ماندهٔ پایان هر ماه · تومان</small></section>
 <aside class="dash-rail"><div class="glass-panel today-card"><small>${new Date().toLocaleDateString('fa-IR',{weekday:'long',day:'numeric',month:'long'})}</small><h3>نمای حساب‌ها</h3>
 <div class="rail-total"><b>${fmt(db.length)}</b><span>مشتری بدهکار</span></div><div class="rail-stats"><button onclick="listBy('late')"><b>${fmt(late.length)}</b><small>عقب‌افتاده</small></button><button onclick="listBy('over')"><b>${fmt(over.length)}</b><small>بالای حد مجاز</small></button></div></div>
 <div class="dash-period glass-panel"><label>ماه<select id="dash-month" onchange="changeDashboardPeriod()">${JM.map((name,i)=>`<option value="${i+1}" ${month===i+1?'selected':''}>${name}</option>`).join('')}</select></label><label>سال شمسی<input id="dash-year" inputmode="numeric" maxlength="4" enterkeyhint="done" value="${J.fad(year)}" onchange="changeDashboardPeriod()" onkeydown="if(event.key==='Enter'){event.preventDefault();this.blur()}"></label></div>
 <div id="dash-monthly-metrics" class="dash-monthly-metrics" aria-live="polite">${dashboardMonthlyMetrics()}</div></aside>
 <div class="dash-details"><section class="box2 glass-panel"><div class="panel-heading"><h3>نسیه و دریافتی ماهانه</h3>${uiIcon('chart')}</div><svg class="sv" viewBox="0 0 290 126" role="img" aria-label="نسیه و دریافتی شش ماه اخیر">${bars}</svg><div class="lg"><span><i style="background:var(--bad)"></i>نسیه</span><span><i style="background:var(--ok)"></i>دریافتی</span></div></section>
 <section class="box2 glass-panel"><h3>بیشترین بدهکاران</h3>${top.map(x=>`<button class="debt-row" onclick="profile('${x.c.id}')"><span>${esc(x.c.name)}</span><b>${fmt(x.b)}</b><i style="--progress:${x.b/mx*100}%"></i></button>`).join('')||'<p class="empty">هنوز بدهکاری ثبت نشده.</p>'}</section>
 ${riskBox()}<section class="box2 glass-panel"><h3>عقب‌افتاده‌ها</h3>${late.slice(0,6).map(x=>`<div class="lr" onclick="profile('${x.c.id}')"><span>${esc(x.c.name)}<small>${dueLbl(x.c)[0]}</small></span><b class="warn">${fmt(x.b)}</b></div>`).join('')||'<small>حساب عقب‌افتاده‌ای نیست.</small>'}</section>
 </div></div>`;
}
let LL=null;
function riskSet(){return Store.d.customers.filter(c=>Ledger.balance(c.id)>0||c.prevLoan||Ledger.entries(c.id).length).map(c=>({c,b:Ledger.balance(c.id),r:Ledger.risk(c.id)}))}
function riskBox(){const all=riskSet(),n=l=>all.filter(x=>x.r.level===l).length,H=n('high'),M=n('mid'),L=n('low'),T=H+M+L||1;
 return`<div class="box2"><h3>⚖️ ریسک مشتریان</h3><div class="rb"><i style="width:${H/T*100}%;background:var(--bad)"></i><i style="width:${M/T*100}%;background:var(--warn)"></i><i style="width:${L/T*100}%;background:var(--ok)"></i></div>
 <div class="kpis" style="margin:10px 0 6px"><div class="k-bad" onclick="listBy('risk-high')"><small>پرریسک</small><b>${fmt(H)}</b></div><div class="k-warn" onclick="listBy('risk-mid')"><small>متوسط</small><b>${fmt(M)}</b></div><div class="k-ok" onclick="listBy('risk-low')"><small>کم‌ریسک</small><b>${fmt(L)}</b></div></div>
 <small>امتیاز ریسک (۰ تا ۱۰۰) از دیرکرد، نسبت مانده به حد مجاز و سابقه‌ی پرداخت حساب می‌شود.</small></div>`}
const RL={high:'پرریسک',mid:'ریسک متوسط',low:'کم‌ریسک'};
function listBy(k){LL=k;
 if(k.startsWith('risk-')){const lv=k.slice(5),L=riskSet().filter(x=>x.r.level===lv).sort((a,b)=>b.r.score-a.r.score||b.b-a.b);
  return sheet(`<h2>${RL[lv]} <small>(${fmt(L.length)} نفر)</small></h2>${L.slice(0,150).map(x=>`<div class="card" onclick="profile('${x.c.id}')"><div><b>${esc(x.c.name)}</b> <span class="tag rk-${lv}">${fmt(x.r.score)}</span><small>${esc(x.r.reasons.join(' · '))}</small></div><div class="amt ${st(x.c,x.b)}">${fmt(x.b)}<small>تومان</small></div></div>`).join('')||'<p class="empty">موردی نیست</p>'}`)}
 if(k==='mDebt'||k==='mPay'){
  const [year,month]=dashboardPeriod??J.today(),type=k==='mDebt'?'credit':'payment';
  const T=monthTransactions(year,month).filter(tx=>tx.type===type).sort((a,b)=>b.date-a.date);
  return sheet(`<h2>${k==='mDebt'?'نسیه‌ها':'دریافتی‌ها'} · ${JM[month-1]} ${J.fad(year)} <small>(${fmt(T.length)} مورد)</small></h2>${T.map(t=>`<div class="card" onclick="profile('${t.cid}')"><div><b>${esc(Store.nm(t.cid))}</b><small>${dt(t.ts)} ${esc(t.note)}</small></div><div class="amt ${t.amt<0?'ok':'bad'}">${fmt(t.amt)}<small>تومان</small></div></div>`).join('')||'<p class="empty">موردی نیست</p>'}<div class="row"><button onclick="closeSheet()">بستن</button></div>`)}
 const db=Store.d.customers.map(c=>({c,b:Ledger.balance(c.id)})).filter(x=>x.b>0);
 const m={debtors:['بدهکاران',db.sort((a,b)=>b.b-a.b)],late:['عقب‌افتاده‌ها (سررسید گذشته)',db.filter(x=>!x.c.guest&&an(x.c).overdue.length).sort((a,b)=>an(b.c).overdueDays-an(a.c).overdueDays)],over:['بالای حد مجاز',db.filter(x=>x.b>lim(x.c)).sort((a,b)=>b.b-a.b)]},[t,L]=m[k];
 sheet(`<h2>${t} <small>(${fmt(L.length)} نفر)</small></h2>${L.map(x=>`<div class="card" onclick="profile('${x.c.id}')"><div><b>${esc(x.c.name)}</b>${x.c.guest?' <span class="tag gt">مهمان</span>':''}<small>${dueLbl(x.c)[0]||fmt(age(x.c))+' روز از قدیمی‌ترین بدهی'}${x.c.alias?' · «'+esc(x.c.alias)+'»':''}</small></div><div class="amt ${st(x.c,x.b)}">${fmt(x.b)}<small>تومان</small></div></div>`).join('')||'<p class="empty">موردی نیست</p>'}<div class="row"><button onclick="closeSheet()">بستن</button></div>`)}
function trend(ms){
 const values=ms.map(p=>p.net),lo=Math.min(0,...values),hi=Math.max(1,...values),span=hi-lo||1;
 const pts=ms.map((p,i)=>[24+i*68,145-(p.net-lo)/span*112]);
 const path=pts.reduce((d,p,i)=>i?d+' C'+(pts[i-1][0]+34)+','+pts[i-1][1]+' '+(p[0]-34)+','+p[1]+' '+p.join(','):'M'+p.join(','),'');
 return `<svg class="wave-chart" viewBox="0 0 388 200" role="img" aria-label="روند مانده کل در شش ماه اخیر"><defs><linearGradient id="balance-fill" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#e7f7ff" stop-opacity=".32"/><stop offset="1" stop-color="#e7f7ff" stop-opacity="0"/></linearGradient></defs><path class="wave-area" d="${path} L364,164 L24,164Z" fill="url(#balance-fill)"/><path class="wave-line" pathLength="1" d="${path}" fill="none" stroke="currentColor" stroke-width="2.4"/>${pts.map((p,i)=>`<circle cx="${p[0]}" cy="${p[1]}" r="3.5" fill="currentColor"/><text x="${p[0]}" y="185" text-anchor="middle" fill="currentColor" font-size="11">${esc(ms[i].l)}</text>`).join('')}</svg>`;
}
// ---------- مشتریان ----------
function vList(){return`<div class="srow"><input class="sr" placeholder="جستجوی نام یا اسم مستعار…" value="${esc(qv)}" oninput="qv=this.value;$('#lst').innerHTML=rows()"><button class="pri addb" onclick="editForm(null)">＋ مشتری</button></div><div id="lst">${rows()}</div>`}
function rows(){const q=norm(qv),cs=Store.d.customers.filter(c=>norm(c.name+' '+(c.alias||'')).includes(q)).map(c=>({c,b:Ledger.balance(c.id)})).sort((a,b)=>b.b-a.b).slice(0,150);
 if(!cs.length)return'<p class="empty">مشتری‌ای پیدا نشد.</p>';
 return cs.map(({c,b})=>`<div class="card" onclick="profile('${c.id}')"><div><b>${esc(c.name)}</b>${c.guest?' <span class="tag gt">مهمان</span>':''}<small>${c.alias?'«'+esc(c.alias)+'» · ':''}${c.phone?esc(c.phone):''}</small></div><div class="amt ${st(c,b)}">${fmt(b)}<small>تومان${b<0?' (بستانکار)':''}</small></div></div>`).join('')}
function moneyInputValue(value){
 const text=String(value).replace(/[۰-۹]/g,d=>'۰۱۲۳۴۵۶۷۸۹'.indexOf(d)).replace(/[٠-٩]/g,d=>'٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(/[,٬،]/g,'');
 return /^-?\d*$/.test(text)?text.replace(/\B(?=(\d{3})+(?!\d))/g,','):String(value);
}
function formatMoneyInput(input){
 const before=input.value,caret=input.selectionStart,next=moneyInputValue(before);
 if(next===before)return;
 const offset=caret==null?null:before.slice(0,caret).replace(/[,٬،]/g,'').length;
 input.value=next;
 if(offset!==null){let pos=0,count=0;while(pos<next.length&&count<offset){if(next[pos]!==',')count++;pos++}input.setSelectionRange?.(pos,pos)}
}
const PROFILE_PAGE=10;
function historyMonth(date){
 const [year,month]=logJalali(date);
 return {key:year*100+month,label:`${JM[month-1]} ${year.toLocaleString('fa-IR',{useGrouping:false})}`};
}
function customerHistory(id){
 const groups=new Map();
 const entries=Ledger.entries(id).slice().reverse().sort((a,b)=>b.date-a.date||b.createdAt-a.createdAt);
 for(const entry of entries){
  const {key,label}=historyMonth(entry.date);
  if(!groups.has(key))groups.set(key,{label,entries:[]});
  groups.get(key).entries.push(entry);
 }
 return groups;
}
function historyRows(entries){
 return entries.map(t=>`<div class="tx history-row"><div class="counter-tx-description">${dt(t.date)} · ${TYPE[t.type]} <small>${esc(t.description)}${t.meta?.revisions?.length?' · ویرایش‌شده':''}</small>${CounterPhotos.linked(t.id)}</div><b class="${t.amt<0?'ok':''}">${t.amt<0?'−':'+'}${fmt(t.amt)}</b><button type="button" aria-label="حذف ثبت" onclick="delTx('${t.id}','${t.customerId}')">🗑</button></div>`).join('');
}
function fillCustomerHistory(panel,reset){
 const entries=panel.months.get(+panel.querySelector('select').value)?.entries??[];
 const scroll=panel.querySelector('.history-scroll');
 if(reset){panel.shown=0;scroll.innerHTML='';scroll.scrollTop=0;}
 if(panel.shown>=entries.length)return;
 scroll.insertAdjacentHTML('beforeend',historyRows(entries.slice(panel.shown,panel.shown+PROFILE_PAGE)));
 panel.shown+=PROFILE_PAGE;
}
function scrollCustomerHistory(scroll){
 if(scroll.scrollTop+scroll.clientHeight>=scroll.scrollHeight-48)fillCustomerHistory(scroll.closest('.customer-history'),false);
}
function mountCustomerHistory(box,months,selected){
 const panel=box?.querySelector?.('.customer-history');
 if(!panel||!months.size)return;
 panel.months=months;
 const select=panel.querySelector('select');
 if(months.has(+selected))select.value=selected;
 fillCustomerHistory(panel,true);
}
function profile(id,existingBox){const c=find(id),b=Ledger.balance(id);if(!c)return;
 const months=customerHistory(id),selected=existingBox?.querySelector?.('.customer-history select')?.value;
 const content=`<div class="ph customer-header"><div class="av">${esc(c.name[0]||'؟')}</div><div class="customer-identity"><h2>${esc(c.name)}</h2><small>${c.alias?'«'+esc(c.alias)+'» · ':''}${c.guest?'مشتری موقت · ':''}${c.phone?`<a href="tel:${esc(c.phone)}">${esc(c.phone)}</a>`:'بدون شماره'}</small></div><div class="amt header-balance ${st(c,b)}"><b>${fmt(b)}</b><small>تومان${b<0?' (بستانکار)':''}</small></div></div>
 <section class="customer-entry"><h3>ثبت نسیه و پرداخت <small>${dt(entryTime())}</small></h3>
 <div class="row"><input id="ma" type="text" inputmode="numeric" oninput="formatMoneyInput(this)" placeholder="مبلغ (تومان)" aria-label="مبلغ"><input id="mn" placeholder="توضیح" aria-label="توضیح"></div>
 <div class="row"><input id="md" type="number" inputmode="numeric" placeholder="مهلت (روز) — خالی = ${fmt(dys(c))}" aria-label="مهلت پرداخت"></div>
 <div class="row"><button class="pri" onclick="manual('${id}',1,this)">+ نسیه</button><button onclick="manual('${id}',-1,this)">− پرداخت</button></div></section>
 <section class="customer-history"><header><h3>تاریخچه</h3>${months.size?`<select aria-label="ماه تاریخچه" onchange="fillCustomerHistory(this.closest('.customer-history'),true)">${[...months].map(([key,m])=>`<option value="${key}">${m.label}</option>`).join('')}</select>`:''}</header><div class="history-scroll" tabindex="0" onscroll="scrollCustomerHistory(this)">${months.size?'':'<small>هنوز ثبتی نیست</small>'}</div></section>
 <div class="row">${DebtInvoice.button(id,'ledger')}${CounterPhotos.button(id)}${LL?'<button onclick="listBy(LL)">بازگشت به لیست</button>':''}<button onclick="editForm('${id}')">ویرایش پروفایل</button></div>
 <details class="customer-details"><summary>جزئیات حساب</summary><small>کل نسیه ${fmt(sumTx(id,t=>t.amt>0)+(c.prevLoan||0))} · کل پرداخت ${fmt(sumTx(id,t=>t.amt<0)+(c.prevPay||0))}</small><small>حد بدهی ${fmt(lim(c))} · مهلت پیش‌فرض ${fmt(dys(c))} روز</small>${c.note?`<p>${esc(c.note)}</p>`:''}</details>`;
 if(existingBox){const position=existingBox.scrollTop;existingBox.innerHTML=content;mountCustomerHistory(existingBox,months,selected);existingBox.scrollTop=position;}
 else {sheet(content);$('#sheet .sh')?.classList.add('customer-sheet');mountCustomerHistory($('#sheet .box'),months);}
}

let manualPending=false;
function manual(id,sg,button){if(manualPending)return;const a=Number(norm($('#ma').value));if(!Number.isSafeInteger(a)||a<=0)return toast('مبلغ صحیح و بیشتر از صفر وارد کن');
 const due=sg>0?$('#md').value.trim():'',dd=Number(due);if(due&&(!Number.isSafeInteger(dd)||dd<=0))return toast('مهلت باید تعداد روز صحیح و مثبت باشد');const now=entryTime();
 const transaction={customerId:id,type:sg>0?'credit':'payment',amount:a,date:now,dueDate:sg>0?now+(dd||dys(find(id)))*DAY:null,description:$('#mn').value,source:'manual'};
 const box=button?.closest('.box');
 const save=()=>{
  try {
   Store.addTransaction(transaction);
   if(!button||box?.isConnected&&!$('#sheet').hidden){
    if(LL){render();listBy(LL)}else closeSheet();
   }else render();
   if(button)toast(sg>0?'نسیه ثبت شد':'پرداخت ثبت شد');
  } finally {
   manualPending=false;
   button?.removeAttribute('aria-busy');
  }
 };
 if(!button)return save();
 manualPending=true;
 button.setAttribute('aria-busy','true');
 // Let the pressed state paint before the synchronous storage commit.
 requestAnimationFrame(()=>setTimeout(save,0));
}
function editForm(id,pre){const c=id?find(id):(pre||{});
 sheet(`${id?`<div class="customer-header"><h2>${esc(c.name)}</h2><small>ویرایش پروفایل مشتری</small></div>`:'<h2>مشتری جدید</h2>'}<label>نام</label><input id="en" value="${esc(c.name||'')}"><label>اسم مستعار (برای کسانی که نمی‌شناسی، مثلاً «آقای عینکی»)</label><input id="ea" value="${esc(c.alias||'')}">
 <label>شماره تماس</label><input id="ep" type="tel" value="${esc(c.phone||'')}"><label>یادداشت / آدرس</label><textarea id="eo" rows="2">${esc(c.note||'')}</textarea>
 <label>حد بدهی (تومان) — خالی = پیش‌فرض</label><input id="el" type="number" value="${c.limit||''}"><label>مهلت پرداخت (روز) — خالی = پیش‌فرض</label><input id="ed" type="number" value="${c.days||''}">
 <label class="opt"><input type="checkbox" id="eg" ${c.guest?'checked':''}> مشتری موقت (مهمان) — در ستون ویژه‌ی داشبورد دیده می‌شود</label>
 <div class="row"><button class="pri" onclick="saveC(${id?`'${id}'`:'null'})">ذخیره</button><button onclick="${id?`profile('${id}')`:'closeSheet()'}">انصراف</button></div>
 ${id?`<div class="row"><button class="dng" onclick="delC('${id}')">انتقال به سطل زباله</button></div>`:''}`)}
function saveC(id){const n=$('#en').value.trim(),a=$('#ea').value.trim();if(!n&&!a)return toast('نام یا اسم مستعار را وارد کن');
 const f={name:n||a,alias:a,phone:$('#ep').value.trim(),note:$('#eo').value.trim(),limit:+$('#el').value||0,days:+$('#ed').value||0,guest:$('#eg').checked};
 let c;if(id){c=find(id);Object.assign(c,f);Store.log('c~',c.name);Store.save()}else c=Store.addC(f.name,f);profile(c.id)}
function delC(id){if(!confirm('مشتری با تمام ثبت‌هایش به سطل زباله برود؟'))return;Store.delC(id);closeSheet()}
function delTx(tid,id){Store.delTx(tid);toast('به سطل زباله رفت');profile(id)}
// ---------- تغییرات روزانه ----------
let logMonth=null,logPage=0,logFrame=null;
const LOG_PAGE_SIZE=100,JM=['فروردین','اردیبهشت','خرداد','تیر','مرداد','شهریور','مهر','آبان','آذر','دی','بهمن','اسفند'];
function localDay(ts){const d=new Date(ts);return d.setHours(0,0,0,0)}
function followingDay(ts){const d=new Date(ts);d.setDate(d.getDate()+1);return d.setHours(0,0,0,0)}
function logJalali(ts=ld){const d=new Date(ts);return J.g2j(d.getFullYear(),d.getMonth()+1,d.getDate())}
function queueLogRender(){if(logFrame!==null)return;logFrame=requestAnimationFrame(()=>{logFrame=null;if(tab==='log')$('#view').innerHTML=vLog()})}
function selectLogDay(ts){const value=localDay(ts);if(!Number.isFinite(value))return toast('تاریخ معتبر نیست');
 const y=logJalali(value)[0];if(y<1200||y>1600)return toast('سال باید بین ۱۲۰۰ و ۱۶۰۰ باشد');
 ld=value;entryDay=value===localDay(Date.now())?null:value;logMonth=null;logPage=0;queueLogRender()}
function shiftLogDay(step){const d=new Date(ld);d.setDate(d.getDate()+step);selectLogDay(d.getTime())}
function changeLogMonth(year,month){const num=s=>Number(String(s).replace(/[۰-۹]/g,d=>'۰۱۲۳۴۵۶۷۸۹'.indexOf(d)).replace(/[٠-٩]/g,d=>'٠١٢٣٤٥٦٧٨٩'.indexOf(d)));
 const y=num(year),m=num(month);if(!Number.isInteger(y)||y<1200||y>1600||!Number.isInteger(m)||m<1||m>12){toast('سال یا ماه معتبر نیست');queueLogRender();return}
 logMonth=[y,m];queueLogRender()}
function shiftLogMonth(step){let [y,m]=logMonth||logJalali().slice(0,2);m+=step;if(m<1){m=12;y--}if(m>12){m=1;y++}changeLogMonth(y,m)}
function pageLog(step){logPage=Math.max(0,logPage+step);queueLogRender()}
function logCalendar(){const [y,m]=logMonth||logJalali().slice(0,2),start=J.ts([y,m,1],0),end=J.ts(m===12?[y+1,1,1]:[y,m+1,1],0);
 const days=Math.round((end-start)/864e5),offset=(new Date(start).getDay()+1)%7,today=localDay(Date.now());
 const cells=Array.from({length:offset},()=>'<span aria-hidden="true"></span>');
 for(let day=1;day<=days;day++){const ts=J.ts([y,m,day],0);cells.push(`<button type="button" class="${ts===ld?'selected ':''}${ts===today?'today':''}" aria-label="${J.fa([y,m,day])}" aria-pressed="${ts===ld}" onclick="selectLogDay(${ts})">${fmt(day)}</button>`)}
 return`<section class="log-calendar box2" aria-label="تقویم شمسی"><div class="calendar-heading"><b>تقویم شمسی</b><small>برای دیدن تغییرات، روز را انتخاب کن</small></div>
 <div class="calendar-controls"><button onclick="shiftLogMonth(-1)" aria-label="ماه قبل">‹</button><select id="log-calendar-month" aria-label="ماه" onchange="changeLogMonth($('#log-calendar-year').value,this.value)">${JM.map((name,i)=>`<option value="${i+1}" ${i+1===m?'selected':''}>${name}</option>`).join('')}</select><input id="log-calendar-year" inputmode="numeric" aria-label="سال شمسی" value="${y}" onchange="changeLogMonth(this.value,$('#log-calendar-month').value)"><button onclick="shiftLogMonth(1)" aria-label="ماه بعد">›</button></div>
 <div class="calendar-grid calendar-weekdays">${['ش','ی','د','س','چ','پ','ج'].map(x=>`<span>${x}</span>`).join('')}</div><div class="calendar-grid">${cells.join('')}</div></section>`}
function logTransaction(event,byId,dayEntries){
 if(event.t!=='tx'&&event.t!=='tx~')return null;
 if(event.txId)return byId.get(event.txId)??null;
 const candidates=dayEntries.filter(tx=>tx.date===(event.entryDate??event.ts)&&tx.amt===event.a&&Store.nm(tx.customerId)===event.n);
 if(candidates.length===1)return candidates[0];
 const exact=candidates.filter(tx=>tx.createdAt===event.ts);
 return exact.length===1?exact[0]:null;
}
function correctedTransactionDate(value,original){
 const date=String(value).trim().replace(/[۰-۹٠-٩]/g,d=>String(d.charCodeAt(0)-(d>='۰'?0x6f0:0x660))).match(/^(\d{4})[/-](\d{1,2})[/-](\d{1,2})$/);
 if(!date)return null;
 const [year,month,day]=date.slice(1).map(Number);
 if(year<1200||year>1600||month<1||month>12||day<1||day>31)return null;
 const key=[year,month,day].join('/');
 if(logJalali(original).join('/')===key)return original;
 const old=new Date(original),next=new Date(J.ts([year,month,day],old.getHours(),old.getMinutes()));
 if(logJalali(+next).join('/')!==key)return null;
 return next.setSeconds(old.getSeconds(),old.getMilliseconds());
}
function editLogTransaction(index){
 const entries=Store.live(),event=Store.d.log[index];
 if(!event)return;
 const tx=logTransaction(event,new Map(entries.map(t=>[t.id,t])),entries.filter(t=>localDay(t.date)===ld));
 if(!tx||tx.type==='adjustment')return toast('این ثبت برای ویرایش در دسترس نیست.');
 sheet(`<form class="edit-log-form" id="edit-log-form"><h2>ویرایش ${TYPE[tx.type]}</h2><p>${esc(Store.nm(tx.customerId))} · ${dt(tx.date)}</p>
 <label>مبلغ (تومان)<input name="amount" inputmode="numeric" required value="${fmt(tx.amount)}" oninput="formatMoneyInput(this)"></label>
 <label>تاریخ شمسی<input name="date" dir="ltr" required value="${J.fa(logJalali(tx.date))}" placeholder="۱۴۰۵/۰۹/۰۶" maxlength="10"></label>
 <label>توضیح<input name="description" value="${esc(tx.description)}" maxlength="5000"></label>
 <div class="row"><button class="pri">ذخیرهٔ اصلاح</button><button type="button" onclick="closeSheet()">انصراف</button></div></form>`);
 $('#edit-log-form').onsubmit=event=>{
  event.preventDefault();
  const fields=new FormData(event.currentTarget),amount=Number(norm(String(fields.get('amount'))));
  if(!Number.isSafeInteger(amount)||amount<=0)return toast('مبلغ صحیح و بیشتر از صفر وارد کن.');
  try{
   const date=correctedTransactionDate(fields.get('date'),tx.date);
   if(date===null)return toast('تاریخ شمسی معتبر وارد کن. نمونه: ۱۴۰۵/۰۹/۰۶');
   const moved=localDay(date)!==localDay(tx.date);
   Store.reviseTransaction(tx.id,amount,String(fields.get('description')).trim(),index,date);
   closeSheet();toast(moved?'ثبت به '+dt(date)+' منتقل شد.':'اصلاح ذخیره شد.');
  }catch(error){toast(error.message);}
 };
}

function vLog(){
 const end=followingDay(ld), sameDay=ts=>ts>=ld&&ts<end;
 const dayEntries=Store.live().filter(tx=>sameDay(tx.date)),byId=new Map(dayEntries.map(tx=>[tx.id,tx]));
 const L=Store.d.log.map((event,index)=>({event,index})).filter(({event})=>sameDay(event.entryDate??event.ts)).sort((a,b)=>b.event.ts-a.event.ts);
 const sum=type=>dayEntries.reduce((amount,t)=>amount+(t.type===type?t.amount:0),0);
 const entryRow=({event,index})=>{
  const tx=logTransaction(event,byId,dayEntries);
  const financial=['tx','tx~','tx-'].includes(event.t)&&Number.isFinite(event.a);
  const name=tx?Store.nm(tx.customerId):event.n,amount=tx?.amt??event.a;
  const kind=event.t==='tx~'?'اصلاح':event.t==='tx-'?'حذف':amount>0?'نسیه':amount<0?'پرداخت':'تعدیل';
  const description=financial?`${kind} ${name} · ${fmt(amount)} تومان`:logText(event);
  const content=`<time>${tm(event.ts)}</time>${financial?`<span class="log-name" title="${esc(name)}"><small>${kind}</small> ${esc(name)}</span><b class="log-amount ${amount>0?'bad':amount<0?'ok':''}">${fmt(amount)}</b>`:`<span class="log-name" title="${esc(description)}">${esc(description)}</span>`}`;
  return tx&&tx.type!=='adjustment'?`<button type="button" class="lgr log-entry-link" aria-label="${esc(description)}، ویرایش" onclick="editLogTransaction(${index})">${content}<span class="log-edit" aria-hidden="true">✎</span></button>`:`<div class="lgr" aria-label="${esc(description)}">${content}</div>`;
 };

 const pages=Math.max(1,Math.ceil(L.length/LOG_PAGE_SIZE));logPage=Math.min(logPage,pages-1);const rows=L.slice(logPage*LOG_PAGE_SIZE,(logPage+1)*LOG_PAGE_SIZE);
 return`${logCalendar()}<div class="row log-day-controls"><button onclick="shiftLogDay(-1)">◀ روز قبل</button><button onclick="selectLogDay(Date.now())">امروز</button><button onclick="shiftLogDay(1)">روز بعد ▶</button></div>
 <h3 class="dayh">${new Date(ld).toLocaleDateString('fa-IR',{weekday:'long',year:'numeric',month:'long',day:'numeric'})}</h3>
 <div class="kpis"><div><small>تعداد تغییرات</small><b>${fmt(L.length)}</b></div><div class="k-bad"><small>نسیه‌ی روز</small><b>${fmt(sum('credit'))}</b></div><div class="k-ok"><small>دریافتی روز</small><b>${fmt(sum('payment'))}</b></div></div>
 <div class="box2 log-entries">${rows.map(entryRow).join('')||'<small>در این روز تغییری ثبت نشده</small>'}</div>${pages>1?`<div class="row log-pagination"><button onclick="pageLog(-1)" ${logPage===0?'disabled':''}>قبلی</button><small>صفحهٔ ${fmt(logPage+1)} از ${fmt(pages)}</small><button onclick="pageLog(1)" ${logPage===pages-1?'disabled':''}>بعدی</button></div>`:''}`}
// ---------- سطل زباله ----------
function trashView(){const T=[...Store.d.trash].sort((a,b)=>b.ts-a.ts);
 sheet(`<h2>🗑 سطل زباله</h2><small>هر چیزی که حذف کنی اول اینجا می‌آید و قابل بازیابی است.</small>
 ${T.map(i=>`<div class="tx"><span>${i.k==='c'?'👤':'🧾'} ${esc(i.label)}<small>${dt(i.ts)}</small></span><span><button onclick="restoreT('${i.id}')">♻️</button> <button onclick="purgeT('${i.id}')">✕</button></span></div>`).join('')||'<p class="empty">سطل زباله خالی است</p>'}
 <div class="row">${T.length?'<button class="dng" onclick="if(confirm(\'همه برای همیشه پاک شوند؟\')){Store.d.trash=[];Store.save();trashView()}">خالی کردن</button>':''}<button onclick="closeSheet()">بستن</button></div>`)}
function restoreT(id){toast(Store.restore(id)?'بازیابی شد':'مشتری این ثبت در دسترس نیست؛ اول مشتری را بازیابی کن');trashView()}
function purgeT(id){if(confirm('برای همیشه پاک شود؟')){Store.purge(id);trashView()}}
// ---------- تنظیمات و بکاپ ----------
function settingsSection(id,title,body){
 return `<details class="settings-section" data-settings-section="${id}" ${id==='nightly'?'ontoggle="if(this.open)refreshBackupStatus()"':''}><summary>${title}</summary><div class="settings-body">${body}</div></details>`;
}
function refreshBackupStatus(){
 const native=window.NasieAndroid,target=$('#nightly-backup-status');
 if(!native?.cloudStatus||!target)return;
 const state=native.cloudStatus();
 target.textContent=`${state.status} · فایل‌های در صف: ${fmt(state.pending||0)} · آخرین تلگرام: ${J.fad(state.telegram||'—')} · آخرین درایو: ${J.fad(state.drive||'—')}`;
}
function refreshDriveIdentity(){
 const identity=window.NasieAndroid?.appIdentity();
 if(identity)$('#backup-drive-identity').textContent=`Package: ${identity.package||'—'} · SHA-1: ${identity.sha1||'—'}`;
}
function requestOfflineVoice(){
 if(window.NasieAndroid?.downloadOfflineModel)return window.NasieAndroid.downloadOfflineModel();
 toast('برای گفتار آفلاین فارسی از نسخهٔ اندروید استفاده کن.');
}
function settingsSecret(key,saved){
 return `<input type="password" autocomplete="off" placeholder="${saved?'ذخیره شده است':'وارد کنید'}" onchange="if(this.value){setv('${key}',this.value);this.value='';this.placeholder='ذخیره شده است'}" dir="ltr">${saved?`<button type="button" onclick="setv('${key}','');render()">حذف مقدار ذخیره‌شده</button>`:''}`;
}
function refreshLocalRecovery(target){
 if(target.dataset.loaded)return;
 target.dataset.loaded='1';
 const entries=Store.localBackups();
 target.querySelector('[data-recovery-actions]').innerHTML=`<div class="row">${Store.hasRecovery('previous')?`<button onclick="recoverLocal('previous')">آخرین وضعیت سالم</button>`:''}${Store.hasRecovery('before')?`<button onclick="recoverLocal('before')">قبل از آخرین بازیابی</button>`:''}</div>
 ${entries.map((b,i)=>`<div class="row"><span>${dt(b.ts)} ${tm(b.ts)}</span><button onclick="downloadLocal(${i})">دانلود</button><button onclick="recoverLocal('${i}')">بازیابی</button></div>`).join('')}
 ${Store.hasInternalBackup()?`<button onclick="if(confirm('حساب‌ها به نسخهٔ قبل از ارتقا برگردند؟')&&Store.restoreInternalBackup())location.reload()">بازگردانی نسخهٔ قبل از ارتقا</button>`:''}`;
}
function vSet(){
 const s=Store.d.set,native=window.NasieAndroid;
 const check=(key,label,checked)=>`<label class="opt"><input type="checkbox" ${checked?'checked':''} onchange="setv('${key}',this.checked)">${label}</label>`;
 const voice=`<label>روش تشخیص صدا<select onchange="setv('voiceMode',this.value)"><option value="offline" ${s.voiceMode!=='online'?'selected':''}>فارسی آفلاین</option><option value="online" ${s.voiceMode==='online'?'selected':''}>سرویس آنلاین گوشی</option></select></label>
 <button type="button" onclick="requestOfflineVoice()">بررسی آمادگی مدل فارسی</button><small id="offline-model-status">${esc(native?.lastModelStatus||'مدل فارسی همراه نسخهٔ اندروید است.')}</small>`;
 const api=`<label>سرویس هوش مصنوعی<select onchange="aiPreset(this.value)">${[['openai','OpenAI'],['gemini','Google Gemini'],['openrouter','OpenRouter'],['custom','سفارشی']].map(([v,l])=>`<option value="${v}" ${(AIP[v]||[])[0]===s.aiUrl?'selected':''}>${l}</option>`).join('')}</select></label>
 <label>نشانی API<input value="${esc(s.aiUrl)}" onchange="setv('aiUrl',this.value)" dir="ltr"></label>
 <label>کلید API${settingsSecret('aiKey',s.aiKey)}</label>
 <label>مدل<input value="${esc(s.aiModel)}" onchange="setv('aiModel',this.value)" dir="ltr"></label>
 ${check('aiAnon','جایگزینی نام مشتری با کد در درخواست‌ها',s.aiAnon)}`;
 const telegram=`<label>توکن ربات${settingsSecret('token',s.token)}</label>
 <label>Chat ID${settingsSecret('chat',s.chat)}</label>
 <button type="button" onclick="tg('✅ پیام آزمایشی دفتر نسیه').then(ok=>toast(ok?'ارسال شد':'ارسال نشد؛ توکن و Chat ID را بررسی کن'))">تست تلگرام</button>`;
 const nightly=native?.cloudStatus?`${check('autoBackup','بکاپ خودکار ساعت ۲۲',s.autoBackup)}
 ${check('backupTelegram','ارسال به ربات تلگرام',s.backupTelegram!==false)}
 ${check('backupDrive','ذخیره در گوگل‌درایو',s.backupDrive!==false)}
 <p id="nightly-backup-status" role="status"></p><div class="row"><button onclick="NasieAndroid.retryCloudBackup();toast('تلاش مجدد در صف قرار گرفت')">تلاش مجدد</button><button onclick="refreshBackupStatus()">تازه‌سازی وضعیت</button></div>
 <details ontoggle="if(this.open)refreshDriveIdentity()"><summary>اتصال گوگل‌درایو</summary><button onclick="NasieAndroid.connectDrive()">اتصال / مجوز درایو</button><small id="backup-drive-identity" dir="ltr"></small></details>`
 :'<p>بکاپ شبانه در نسخهٔ اندروید انجام می‌شود. در مرورگر، بکاپ دستی در دسترس است.</p>';
 const backupRestore=`<div class="row"><button class="pri" onclick="backup()">دریافت بکاپ JSON</button><button onclick="$('#imp').click()">بازیابی JSON</button></div>
 <small>آخرین بکاپ دستی: ${s.lastBk&&Number.isFinite(Date.parse(s.lastBk))?dt(Date.parse(s.lastBk)):'—'}</small><details ontoggle="if(this.open)refreshLocalRecovery(this)"><summary>نسخه‌های محلی و ابزارهای بازیابی</summary><div data-recovery-actions></div>
 ${native?'':`<button onclick="persistStorage()">درخواست ذخیره‌سازی ماندگار مرورگر</button>`}</details>`;
 const accountDefaults=`<label>سقف بدهی پیش‌فرض (تومان)<input type="number" value="${s.limit}" onchange="setv('limit',+this.value)"></label>
 <label>مهلت پیش‌فرض پرداخت (روز)<input type="number" value="${s.days}" onchange="setv('days',+this.value)"></label>
 <div class="row"><button onclick="excelBackup()">گزارش اکسل</button><button onclick="trashView()">سطل زباله</button></div>
 <details ontoggle="if(this.open)HesabdarSync.restoreSettings()"><summary>اتصال به حسابدار وب</summary><form id="hesabdar-sync-form" onsubmit="HesabdarSync.configure(event)"><label>نشانی اصلی HTTPS<input name="primary" type="url" dir="ltr" required></label><label>نشانی HTTPS روی وای‌فای مشترک<input name="lan" type="url" dir="ltr"></label><label>کلید اتصال<input name="syncKey" type="password" autocomplete="off" dir="ltr"></label><button>ذخیره و همگام‌سازی</button><button type="button" onclick="HesabdarSync.pause()">توقف ارسال به وب</button><p id="hesabdar-sync-status" role="status"></p></form></details>`;
 return `<section class="settings-grid"><h2>تنظیمات</h2>
 ${settingsSection('voice','دستیار صوتی',voice)}
 ${settingsSection('api','سرویس و کلید API',api)}
 ${settingsSection('telegram','ربات تلگرام',telegram)}
 ${settingsSection('nightly','بکاپ شبانه',nightly)}
 ${settingsSection('restore','بکاپ و بازیابی',backupRestore)}
 ${settingsSection('other','حساب‌ها و ابزارهای دیگر',accountDefaults+"<details ontoggle=\"if(this.open)NasieEmployeeOwner.restore()\"><summary>همگام‌سازی با برنامهٔ شاگرد</summary><p>فقط نام و ماندهٔ دفترِ مشتری‌ها و قیمت و تاریخ قبلی و جدید کالاها ارسال می‌شود.</p><form id=\"employee-owner-form\" onsubmit=\"NasieEmployeeOwner.configure(event)\"><label>نشانی امن سرور<input name=\"endpoint\" type=\"url\" dir=\"ltr\" required autocomplete=\"off\" placeholder=\"https://…/functions/v1/nasie-readonly\"></label><label>کلید مخصوص گوشی مالک<input name=\"token\" type=\"password\" autocomplete=\"off\" dir=\"ltr\" maxlength=\"43\"></label><button type=\"submit\">فعال کردن همگام‌سازی</button><button type=\"button\" onclick=\"NasieEmployeeOwner.send()\">ارسال الآن</button><button type=\"button\" onclick=\"NasieEmployeeOwner.pause()\">توقف ارسال</button><p id=\"employee-owner-status\" role=\"status\"></p></form></details>")}
 <input type="file" id="imp" accept=".json" hidden onchange="importBackup(this)"></section>`;
}

async function importBackup(input){const file=input.files?.[0];input.value='';if(!file)return;
 try{const data=Store.prepare(await file.text());if(!confirm(`بازیابی ${data.customers.length} مشتری و ${data.tx.length} تراکنش، حساب‌های فعلی را جایگزین می‌کند. نسخه برگشت نیز نگه داشته می‌شود. ادامه؟`))return;
 Store.replacePrepared(data);render();toast('بازیابی و ذخیره کامل شد')}catch(e){toast(e.storeError?e.message:'فایل قابل خواندن نیست؛ بازیابی انجام نشد')}}
function recoverLocal(kind){try{const raw=Store.recoveryText(kind);if(!raw)return toast('نسخه موجود نیست');const data=Store.prepare(raw);
 if(!confirm(`این نسخه شامل ${data.customers.length} مشتری و ${data.tx.length} تراکنش است. جایگزین حساب‌های فعلی شود؟`))return;
 Store.replacePrepared(data);render();toast('بازیابی کامل شد')}catch(e){toast(e.message)}}
function downloadLocal(index){const b=Store.localBackups()[index];if(b)Store.download(b.raw,'nasie-local-'+J.fileDate(b.ts,true)+'.json')}
async function persistStorage(){const ok=await Store.requestPersistence();toast(ok?'ذخیره‌سازی ماندگار فعال شد؛ بکاپ خارج از گوشی همچنان لازم است':'مرورگر دسترسی ماندگار نداد؛ بکاپ خارج از گوشی نگه دار')}
function setv(k,v){const s=Store.d.set;if(s.autoBackup&&v===false&&((k==='backupTelegram'&&s.backupDrive===false)||(k==='backupDrive'&&s.backupTelegram===false))){toast('برای خاموش کردن هر دو مقصد، اول بکاپ خودکار را خاموش کن');render();return;}if(k==='autoBackup'&&v&&s.backupTelegram===false&&s.backupDrive===false)return toast('حداقل یک مقصد بکاپ را انتخاب کن');s[k]=v;enableNightlyTelegram();Store.save()}
const loadX=()=>window.XLSX?Promise.resolve():new Promise((ok,no)=>{const s=document.createElement('script');s.src='js/vendor/xlsx.full.min.js';s.onload=ok;s.onerror=()=>{s.remove();const f=document.createElement('script');f.src='https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js';f.onload=ok;f.onerror=no;document.head.appendChild(f)};document.head.appendChild(s)});
async function excelBackup(){try{await loadX()}catch(e){return toast('برای ساخت اکسل یک‌بار اتصال اینترنت لازم است')}
 const D=Store.d,U=XLSX.utils,wb=U.book_new(),add=(r,n)=>U.book_append_sheet(wb,U.json_to_sheet(r),n);
 add(D.customers.map(c=>({نام:c.name,'اسم مستعار':c.alias||'',تلفن:c.phone||'',نوع:c.guest?'مهمان':'مشتری',مانده:Ledger.balance(c.id)})),'مشتریان');
 add(D.tx.map(t=>({تاریخ:dt(t.date),مشتری:Store.nm(t.customerId),مبلغ:t.amt,نوع:TYPE[t.type],سررسید:t.dueDate?dt(t.dueDate):'',منبع:t.source,وضعیت:t.status,توضیح:t.description})),'ثبت‌ها');
 add(D.log.map(e=>({زمان:dt(e.ts)+' '+tm(e.ts),شرح:logText(e)})),'تغییرات');
 add(HesabdarLocal.priceHistory().map(p=>({
  'تاریخ شمسی':p.day,'زمان ثبت (UTC)':new Date(p.at).toISOString(),'کلید کالا':p.key,
  'نام کالا':p.name,'کد یا بارکد':p.code??'','واحد':p.unit??'',
  'قیمت پیشین (تومان)':p.before??'','قیمت ثبت‌شده (تومان)':p.after
 })),'تاریخچه قیمت کالا');
 const name=`nasie-${J.fileDate(Date.now(),true)}.xlsx`,blob=new Blob([XLSX.write(wb,{type:'array',bookType:'xlsx'})],{type:'application/octet-stream'}),a=document.createElement('a');
 if(window.NasieAndroid)await window.NasieAndroid.exportBlob(blob,name);else{const downloadUrl=URL.createObjectURL(blob);a.href=downloadUrl;a.download=name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(downloadUrl),60000)}
 const s=D.set;if(s.token&&s.chat){const f=new FormData();f.append('chat_id',s.chat);f.append('document',blob,name);
  try{const r=await fetch(`https://api.telegram.org/bot${s.token}/sendDocument`,{method:'POST',body:f});toast(r.ok?'گزارش به تلگرام ارسال شد؛ دانلود گوشی را هم بررسی کن':'دانلود گزارش درخواست شد؛ ارسال تلگرام ناموفق بود')}catch(e){toast('دانلود گزارش درخواست شد؛ تلگرام در دسترس نیست')}}else toast('دانلود گزارش اکسل درخواست شد؛ وجود فایل را بررسی کن');render()}
// ---------- دستیار هوشمند (سازگار با OpenAI) ----------
let chat=[];
async function backup(){try{Store.exportJson();if(!window.NasieAndroid&&Store.writeAllowed&&!Store.blocked)setv('lastBk',new Date().toDateString());toast(window.NasieAndroid?'محل ذخیرهٔ JSON را انتخاب کن؛ منتظر پیام ذخیرهٔ فایل بمان':'دانلود JSON درخواست شد؛ وجود فایل را بررسی کن');render()}catch(e){toast(e.message)}}
function vAI(){const s=Store.d.set;if(!s.aiKey)return'<p class="empty">برای فعال شدن، در «تنظیمات» کلید API را وارد کن.</p>';
 return`<div id="chat">${chat.map(m=>`<div class="msg ${m.r}">${esc(m.c)}</div>`).join('')||'<p class="empty">از دستیار درباره‌ی بدهی‌ها، دیرکردها و روند حساب‌ها بپرس.</p>'}</div>
 <div class="aibar"><input id="aq" placeholder="مثلا: کدام بدهکارها پرریسک‌ترند؟" onkeydown="if(event.key==='Enter')askAI()"><button class="pri" onclick="askAI()">بپرس</button></div>`}
const codeOf=c=>Store.d.set.aiAnon?'C'+(Store.d.customers.indexOf(c)+1):c.name+(c.alias?' ('+c.alias+')':'');
function anonText(t){let o=t;[...Store.d.customers].sort((a,b)=>b.name.length-a.name.length).forEach(c=>{const code='C'+(Store.d.customers.indexOf(c)+1);for(const nm of[c.name,c.alias])if(nm&&nm.length>1)o=o.split(nm).join(code)});return o}
const deAnon=t=>t.replace(/\bC(\d+)\b/g,(m,n)=>(Store.d.customers[+n-1]||{}).name||m);
function ctx(q){const cs=Store.d.customers.map(c=>({c,b:Ledger.balance(c.id)})),db=cs.filter(x=>x.b>0).sort((a,b)=>b.b-a.b),nq=norm(q),
 row=x=>`${codeOf(x.c)}${x.c.guest?' [مهمان]':''}: ${Math.round(x.b)} تومان، ${age(x.c)} روز از قدیمی‌ترین بدهی، ${an(x.c).overdueDays?an(x.c).overdueDays+' روز دیرکرد':'بدون دیرکرد'}`;
 let t=`امروز: ${dt(Date.now())}\nجمع بدهی: ${Math.round(Ledger.total())} تومان\nتعداد مشتری: ${cs.length}، بدهکار: ${db.length}\nحد پیش‌فرض: ${lim({})} تومان، مهلت پیش‌فرض: ${dys({})} روز\n۲۰ بدهکار اول:\n${db.slice(0,20).map(row).join('\n')}\nمهمان‌های بدهکار:\n${db.filter(x=>x.c.guest).map(row).join('\n')||'—'}\nپرریسک‌ترین‌ها (امتیاز ۰ تا ۱۰۰):\n${riskSet().sort((a,b)=>b.r.score-a.r.score).slice(0,8).map(x=>`${codeOf(x.c)}: ${x.r.score} (${x.r.reasons.join('، ')})`).join('\n')}\nماهانه (نسیه/دریافتی): ${months().map(m=>`${m.l}:${m.d}/${m.p}`).join(' ، ')}`;
 for(const x of cs.filter(x=>nq.includes(norm(x.c.name))||(x.c.alias&&nq.includes(norm(x.c.alias)))).slice(0,3))
  t+=`\nجزئیات ${codeOf(x.c)} (حد ${lim(x.c)}، مهلت ${dys(x.c)} روز): `+Ledger.entries(x.c.id).slice().sort((a,b)=>b.ts-a.ts).slice(0,15).map(y=>`${dt(y.date)} ${TYPE[y.type]} ${y.amount}${y.dueDate?' سررسید '+dt(y.dueDate):''}`).join('، ');
 return t}
async function askAI(){const q=$('#aq').value.trim(),s=Store.d.set;if(!q)return;chat.push({r:'user',c:q},{r:'assistant',c:'…'});render();
 const A=t=>s.aiAnon?anonText(t):t,sys='تو دستیار حسابداری یک فروشگاه هستی. فقط بر اساس داده‌ی زیر و گفت‌وگو پاسخ بده، هرگز عدد یا نام از خودت نساز، اگر داده کافی نیست بگو. فارسی، کوتاه و روشن جواب بده. مبالغ به تومان است.'+(s.aiAnon?' نام مشتری‌ها با کد (مثل C12) آمده؛ در پاسخ دقیقاً همان کد را بنویس.':'')+'\n\n'+ctx(q);
 try{const r=await fetch(s.aiUrl.replace(/\/$/,'')+'/chat/completions',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+s.aiKey},
  body:JSON.stringify({model:s.aiModel,temperature:.3,messages:[{role:'system',content:sys},...chat.slice(0,-1).slice(-8).map(m=>({role:m.r,content:A(m.c)}))]})});
  const j=await r.json();chat[chat.length-1].c=r.ok?(s.aiAnon?deAnon(j.choices[0].message.content):j.choices[0].message.content):'خطا: '+(j.error?.message||r.status)}
 catch(e){chat[chat.length-1].c='اتصال به سرویس برقرار نشد؛ اینترنت/VPN را بررسی کن یا سرویس دیگری انتخاب کن.'}
 render();$('#screen').scrollTop=$('#screen').scrollHeight}
const AIP={openai:['https://api.openai.com/v1','gpt-4o-mini'],gemini:['https://generativelanguage.googleapis.com/v1beta/openai','gemini-2.5-flash'],openrouter:['https://openrouter.ai/api/v1','openrouter/free']};
function aiPreset(k){if(AIP[k]){setv('aiUrl',AIP[k][0]);setv('aiModel',AIP[k][1]);render()}}
// ---------- دستور صوتی/متنی ----------
let liveCmdMatches=[],commandChoice=-1,voiceSelection=null;
function hideCmdSuggestions(){
 const box=$('#cmd-suggestions');if(box)box.hidden=true;
 $('#cmd').setAttribute('aria-expanded','false');$('#cmd').removeAttribute?.('aria-activedescendant');commandChoice=-1;
}
function updateCmdSuggestions(){
 const text=$('#cmd').value;liveCmdMatches=customerSuggestions(text,on||text===voiceText);
 const box=$('#cmd-suggestions');if(!box)return;
 if(!liveCmdMatches.length)return hideCmdSuggestions();
 box.hidden=false;commandChoice=-1;$('#cmd').setAttribute('aria-expanded','true');
 box.innerHTML=`<div class="suggestion-heading"><span>مشتری‌های مرتبط${on?' · در حال شنیدن':''}</span><button type="button" onclick="hideCmdSuggestions()" aria-label="بستن پیشنهادها">×</button></div><div role="listbox" aria-label="مشتری‌های مرتبط">${liveCmdMatches.map((c,i)=>`<button id="cmd-option-${i}" class="cmd-option" role="option" aria-selected="false" ${on?'disabled':''} onclick="selectCmdCustomer('${c.id}')"><span><b>${esc(c.name)}</b>${c.alias?`<small>${esc(c.alias)}</small>`:''}</span><small>${fmt(Ledger.balance(c.id))} تومان</small></button>`).join('')}</div>`;
}
function selectCmdCustomer(id){
 if(on)return;const c=find(id);if(!c)return toast('این مشتری دیگر در فهرست نیست');
 const text=$('#cmd').value,source=voiceText&&text===voiceText?'voice':'manual',r=parseCmd(text,{source});
 hideCmdSuggestions();if(r.intent==='tx')run(text,{source,customerId:id});else profile(id);
}
function cmdKeyDown(e){
 const box=$('#cmd-suggestions'),open=box&&!box.hidden;
 if(open&&['ArrowDown','ArrowUp'].includes(e.key)){
  e.preventDefault();commandChoice=commandChoice<0?(e.key==='ArrowDown'?0:liveCmdMatches.length-1):(commandChoice+(e.key==='ArrowDown'?1:-1)+liveCmdMatches.length)%liveCmdMatches.length;
  document.querySelectorAll('.cmd-option').forEach((b,i)=>{b.classList.toggle('highlight',i===commandChoice);b.setAttribute('aria-selected',String(i===commandChoice))});
  $('#cmd').setAttribute('aria-activedescendant','cmd-option-'+commandChoice);return;
 }
 if(e.key==='Escape'){hideCmdSuggestions();return}
 if(e.key==='Enter'){e.preventDefault();if(open&&commandChoice>=0&&!on)selectCmdCustomer(liveCmdMatches[commandChoice].id);else submitCmd()}
}
function customerChoiceRows(list,handler){
 return list.map((c,i)=>`<button class="customer-choice" onclick="${handler}('${c.id}')"><span><b>${esc(c.name)}</b><small>${i===0?'نزدیک‌ترین پیشنهاد':'پیشنهاد دیگر'}${c.alias?' · '+esc(c.alias):''}</small></span><span>${fmt(Ledger.balance(c.id))}<small>تومان</small></span></button>`).join('');
}
function chooseVoiceCustomer(text,o={}){
 voiceSelection={text,o};const list=customerSuggestions(text,true);
 sheet(`<h2>اول مشتری را انتخاب کن</h2><small>«${esc(text)}»</small>${customerChoiceRows(list,'acceptVoiceCustomer')||'<p class="empty">نام مرتبط پیدا نشد؛ متن را اصلاح کن.</p>'}<div class="row"><button onclick="voiceSelection=null;closeSheet()">لغو</button><button onclick="acceptVoiceCustomer('')">مشتری جدید / اصلاح نام</button></div>`);
}
function acceptVoiceCustomer(id){
 const choice=voiceSelection;if(!choice)return;voiceSelection=null;closeSheet(false);
 run(choice.text,{...choice.o,customerId:id||undefined,customerChosen:true});
}
function run(text,o={}){if(!text.trim())return;const r=parseCmd(text,o);
 const selected=o.customerId?find(o.customerId):null;
 if(o.customerId&&!selected)return toast('مشتری انتخاب‌شده دیگر وجود ندارد');
 if(selected&&['ask','tx'].includes(r.intent)){
  r.candidates=[{id:selected.id,name:selected.name,alias:selected.alias||'',score:1},...r.candidates.filter(c=>c.id!==selected.id)];
  r.customerId=selected.id;r.customerName=selected.name;
  if(r.reasons)r.reasons=r.reasons.filter(reason=>!/(مشتری با این نام|نام مشتری|چند مشتری)/.test(reason));
 }
 if(o.source==='voice'&&!o.customerChosen&&!selected&&['ask','tx'].includes(r.intent))return chooseVoiceCustomer(text,o);
 if(r.intent==='nav'){if(r.to==='trash')return trashView();if(r.to==='backup')return backup();tab=r.to;return render()}
 if(r.intent==='total')return toast('جمع بدهی‌ها: '+fmt(Ledger.total())+' تومان');
 if(r.intent==='today'){const L=Store.d.log.filter(x=>x.ts>=new Date().setHours(0,0,0,0)&&x.t==='tx');return toast(`امروز: نسیه ${fmt(L.filter(x=>x.a>0).reduce((a,x)=>a+x.a,0))} · دریافتی ${fmt(L.filter(x=>x.a<0).reduce((a,x)=>a+x.a,0))} تومان`)}
 if(r.intent==='undo'){const t=[...Store.live()].sort((a,b)=>b.createdAt-a.createdAt)[0];if(!t)return toast('ثبتی نیست');
  return sheet(`<h2>حذف آخرین ثبت؟</h2><p>${TYPE[t.type]} <b>${fmt(t.amount)}</b> — ${esc(Store.nm(t.customerId))}</p><div class="row"><button class="pri" onclick="Store.delTx('${t.id}');closeSheet();toast('به سطل زباله رفت')">بله، حذف</button><button onclick="closeSheet()">لغو</button></div>`)}
 if(r.intent==='newc')return editForm(null,{name:r.name,guest:r.guest});
 if(r.intent==='ask'){const cs=r.candidates;if(!cs.length)return toast('مشتری پیدا نشد: '+(r.name||''));if(cs.length==1||cs[0].score-cs[1].score>=.06)return profile(cs[0].id);
  return sheet(`<h2>منظورتان کدام است؟</h2>${cs.map(x=>`<div class="card" onclick="profile('${x.id}')"><b>${esc(x.name)}</b><span class="amt">${fmt(Ledger.balance(x.id))}</span></div>`).join('')}`)}
 if(!r.name&&!r.candidates.length)return toast('نام مشتری تشخیص داده نشد');
 cmd=r;r.entryDate=entryTime();r.vid=Store.vlog({rawText:r.rawText,type:r.type,amount:r.amount,customer:r.customerName,confidence:r.confidence,source:r.source,result:'pending'});
 const cs=r.candidates,sure=!!r.customerId,one=cs.length===1&&!sure;
 sheet(`<div class="cf"><small id="entry-confirm-date">تاریخ ثبت: ${dt(r.entryDate)}</small><h2>تایید ثبت ${r.source==='voice'?'🎤':''}</h2><small>«${esc(r.rawText)}» · اطمینان ${fmt(r.confidence*100)}٪</small>
 ${r.needsConfirmation?`<div class="bk" style="background:var(--warn)">نیاز به بررسی: ${esc(r.reasons.join(' · ')||'لطفا موارد را بررسی کن')}</div>`:''}
 <div class="seg"><label class="s-credit"><input type="radio" name="ty" value="credit" ${r.type==='credit'?'checked':''}><span>نسیه</span></label><label class="s-pay"><input type="radio" name="ty" value="payment" ${r.type==='payment'?'checked':''}><span>پرداخت</span></label></div>
 <label for="voice-amount">مبلغ به تومان (قابل اصلاح)</label><input id="voice-amount" inputmode="numeric" oninput="formatMoneyInput(this)" value="${moneyInputValue(r.amount)}">
 ${r.colloquial?`<label class="opt"><input type="checkbox" id="kk" checked> «${fmt(r.amountRaw)} تومن» یعنی ${fmt(r.amountRaw*1000)} تومان</label>`:''}
 <label>${one?`منظورتان «${esc(cs[0].name)}» است؟`:cs.length&&!sure?'منظورتان کدام است؟':'مشتری'}</label>
 ${cs.map((x,i)=>`<label class="opt"><input type="radio" name="cs" value="${i}" ${sure&&i==0?'checked':''}> ${esc(x.name)}${x.alias?' «'+esc(x.alias)+'»':''} <small>مانده ${fmt(Ledger.balance(x.id))}</small></label>`).join('')}
 <label class="opt"><input type="radio" name="cs" value="new" ${cs.length?'':'checked'}> مشتری جدید</label>
 <input id="nn" placeholder="نام" value="${esc(cs.length?'':r.name)}"><input id="na" placeholder="اسم مستعار (اختیاری)" style="margin-top:6px">
 <label class="opt"><input type="checkbox" id="ng" ${r.guest?'checked':''}> مشتری موقت (مهمان)</label>
 <input id="dd" type="number" inputmode="numeric" placeholder="مهلت پرداخت (روز) — خالی = پیش‌فرض" value="${r.dueDays||''}">
 </div><div class="cf-foot"><button class="glass" onclick="cancelCmd()">لغو</button><button class="pri" onclick="okCmd()">تایید</button></div>`);cmd.open=true}
let cmd=null;
function cancelCmd(){try{if(cmd&&Store.writeAllowed&&!Store.blocked)Store.vset(cmd.vid,'cancelled')}catch(e){if(!e.storeError)throw e}closeSheet()}
function okCmd(){const r=cmd;if(!r||!r.open)return;
 const v=document.querySelector('input[name=cs]:checked')?.value,ty=document.querySelector('input[name=ty]:checked').value;
 if(v===undefined)return toast('مشتری را انتخاب کن');
 let amt=Number(norm($('#voice-amount').value));if($('#kk')&&!$('#kk').checked&&amt===r.amount)amt=r.amountRaw;
 if(!Number.isSafeInteger(amt)||amt<=0)return toast('مبلغ صحیح و بیشتر از صفر وارد کن');
 const due=$('#dd').value.trim(),dd=Number(due);if(due&&(!Number.isSafeInteger(dd)||dd<=0))return toast('مهلت باید تعداد روز صحیح و مثبت باشد');
 if(v==='new'&&!$('#nn').value.trim()&&!$('#na').value.trim())return toast('نام یا اسم مستعار را وارد کن');
 let c;const saved=Store.batch(()=>{if(v==='new'){const n=$('#nn').value.trim(),a=$('#na').value.trim();if(!n&&!a)return toast('نام یا اسم مستعار را وارد کن');c=Store.addC(n||a,{alias:a,guest:$('#ng').checked})}else c=find(r.candidates[+v]?.id);
 if(!c){toast('مشتری پیدا نشد؛ دوباره انتخاب کن');return false}const now=r.entryDate||entryTime();
 Store.addTransaction({customerId:c.id,type:ty,amount:amt,date:now,dueDate:ty==='credit'?now+(dd||dys(c))*DAY:null,description:'',items:r.items||[],source:r.source,meta:{rawText:r.rawText,confidence:r.confidence,confirmed:true}});
 Store.vset(r.vid,'confirmed');return true});if(!saved)return;$('#cmd').value='';voiceText='';closeSheet()}
$('#sheet').addEventListener('click',e=>{if(e.target.id==='sheet')dismiss()});
document.querySelectorAll('nav button').forEach(b=>b.onclick=()=>{if(tab===b.dataset.t)return;if(b.dataset.t==='hesabdar')HesabdarLocal.reset();tab=b.dataset.t;render()});
function submitCmd(){if(on&&rec){rec.stop();return}const text=$('#cmd').value;run(text,{source:voiceText&&text===voiceText?'voice':'manual'})}
$('#go').onclick=submitCmd;$('#cmd').onkeydown=cmdKeyDown;$('#cmd').oninput=updateCmdSuggestions;$('#cmd').onfocus=updateCmdSuggestions;
document.addEventListener('pointerdown',e=>{if(!e.target.closest('.cmd'))hideCmdSuggestions()});
const SR=window.SpeechRecognition||window.webkitSpeechRecognition,score=r=>r.intent==='tx'?r.confidence:r.intent==='ask'?(r.candidates.length?.9:.3):.95;
let rec=null,on=false,voiceDraft=[],voiceText='';
function speechChoices(results){let choices=[{text:'',confidence:0,count:0}];
 for(let i=0;i<results.length;i++){const result=results[i];if(!result.isFinal)continue;const next=[];
  for(const prior of choices)for(let j=0;j<Math.min(result.length,3);j++){const a=result[j];next.push({text:(prior.text+' '+a.transcript).trim(),confidence:prior.confidence+(a.confidence||0),count:prior.count+1})}
  choices=next.slice(0,12)}
 return choices.filter(x=>x.text).map(x=>({text:x.text,confidence:x.count?x.confidence/x.count:0}))
  .filter((x,i,a)=>a.findIndex(y=>y.text===x.text)===i)}
function updateVoiceReview(){const list=customerSuggestions($('#voice-edit').value,true);$('#voice-matches').innerHTML=customerChoiceRows(list,'acceptVoiceReview')||'<p class="empty">نام مرتبط پیدا نشد؛ متن را اصلاح کن.</p>'}
function acceptVoiceReview(id){const text=$('#voice-edit').value.trim();if(!text)return;const selected=voiceDraft.find(x=>x.text===text);voiceText=text;$('#cmd').value=text;closeSheet(false);run(text,{source:'voice',stt:selected?selected.confidence:0,customerId:id,customerChosen:true})}
function reviewVoice(){if(!voiceDraft.length)return;
 sheet(`<h2>اول مشتری را انتخاب کن</h2><p>پیشنهادهای نزدیک به دستور صوتی؛ پس از انتخاب، مبلغ و نوع ثبت را بررسی می‌کنی.</p><div id="voice-matches">${customerChoiceRows(customerSuggestions(voiceDraft[0].text,true),'acceptVoiceReview')||'<p class="empty">نام مرتبط پیدا نشد؛ متن را اصلاح کن.</p>'}</div>
 <label for="voice-edit">متن قابل اصلاح</label><textarea id="voice-edit" oninput="updateVoiceReview()" rows="3" style="width:100%;font:inherit;padding:12px;border-radius:12px">${esc(voiceDraft[0].text)}</textarea>
 ${voiceDraft.length>1?`<label>برداشت‌های دیگر از صدا</label>${voiceDraft.map((x,i)=>`<label class="opt"><input type="radio" name="voice-choice" value="${i}" ${i===0?'checked':''} onchange="document.querySelector('#voice-edit').value=voiceDraft[+this.value].text;updateVoiceReview()"> ${esc(x.text)}</label>`).join('')}`:''}
 <div class="row"><button onclick="closeSheet();listen()">دوباره بگو</button><button class="pri" onclick="useVoice()">بررسی دستور</button></div>`)}
function useVoice(){const text=$('#voice-edit').value.trim();if(!text)return toast('متن دستور را وارد کن');
 const selected=voiceDraft.find(x=>x.text===text);voiceText=text;$('#cmd').value=text;closeSheet(false);run(text,{source:'voice',stt:selected?selected.confidence:0})}
function micState(active){on=active;$('#mic').classList.toggle('on',active);$('#mic').setAttribute('aria-pressed',String(active));$('#mic').setAttribute('aria-label',active?'پایان ضبط':'شروع دستور صوتی');$('#mic').textContent=active?'⏹':'🎤';$('#cmd').readOnly=active;updateCmdSuggestions()}
function listen(){if(on)return;if(!SR)return toast('از میکروفون کیبورد برای نوشتن دستور استفاده کن');
 if(window.isSecureContext===false)return toast('میکروفون به آدرس HTTPS نیاز دارد');
 let r;try{r=new SR()}catch(e){return toast('میکروفون آماده نشد؛ دوباره امتحان کن')}
 rec=r;voiceDraft=[];let heard=false,failed=false,timer=null,previous=$('#cmd').value;
 r.lang='fa-IR';r.continuous=true;r.interimResults=true;r.maxAlternatives=5;micState(true);
 r.onstart=()=>{if(rec!==r)return;toast('صحبت کن؛ برای پایان، دوباره میکروفون را بزن');timer=setTimeout(()=>{if(rec===r)r.stop()},30000)};
 r.onmode=e=>{if(rec!==r)return;toast(e.mode==='offline'?'تشخیص فارسی آفلاین فعال شد؛ صحبت کن':'تشخیص گفتار آنلاین فارسی فعال شد')};
 r.onfallback=()=>{if(rec===r)clearTimeout(timer)};
 r.onend=()=>{if(rec!==r)return;clearTimeout(timer);rec=null;micState(false);
  if(voiceDraft.length){$('#cmd').value=voiceDraft[0].text;voiceText=voiceDraft[0].text;reviewVoice()}
  else {if(!heard)$('#cmd').value=previous;if(!failed)toast(heard?'متن نهایی دریافت نشد؛ متن را اصلاح کن و ثبت را بزن':'صدایی شنیده نشد؛ دوباره امتحان کن')}};
 r.onerror=e=>{if(rec!==r)return;failed=true;clearTimeout(timer);
  if(e.error==='offline-unavailable')return toast('مدل فارسی آفلاین روی گوشی آماده نیست؛ از تنظیمات «بررسی آمادگی مدل فارسی» را بزن. فعلاً متن را دستی وارد کن.');
  const messages={network:'سرویس تشخیص گفتار در دسترس نیست؛ اتصال اینترنت را بررسی کن یا از میکروفون کیبورد استفاده کن.','service-not-allowed':'سرویس گفتار در این مرورگر فعال نیست؛ از میکروفون کیبورد استفاده کن.','not-allowed':'دسترسی میکروفون را در تنظیمات گوشی و مرورگر فعال کن.','audio-capture':'میکروفون در دسترس نیست؛ برنامه‌های ضبط دیگر را ببند.','no-speech':'صدایی شنیده نشد؛ نزدیک‌تر به میکروفون صحبت کن.','language-not-supported':window.NasieAndroid?'تشخیص فارسی در سرویس فعلی آماده نیست؛ از تنظیمات، مدل آفلاین را بررسی کن یا سرویس گفتار گوشی را به‌روز کن.':'سرویس صوتی فعلی فارسی را پشتیبانی نمی‌کند؛ زبان گفتار کیبورد را فارسی تنظیم کن.'};
  if(e.error!=='aborted')toast(messages[e.error]||'تشخیص صدا متوقف شد؛ دوباره امتحان کن.')};
 r.onresult=e=>{if(rec!==r)return;heard=true;voiceDraft=speechChoices(e.results);
  $('#cmd').value=Array.from(e.results,x=>x[0].transcript).join(' ').trim();
  // متن موقت هرگز عملیات حسابداری اجرا نمی‌کند.
  voiceText=$('#cmd').value;updateCmdSuggestions()};
 try{r.start()}catch(e){rec=null;micState(false);$('#cmd').value=previous;toast('شروع ضبط ممکن نشد؛ دوباره امتحان کن')} }
$('#mic').setAttribute('aria-label','شروع دستور صوتی');$('#mic').setAttribute('aria-pressed','false');
if(!SR)$('#mic').onclick=()=>toast('از میکروفون کیبورد برای نوشتن دستور استفاده کن');
else $('#mic').onclick=()=>{if(on&&rec){rec.stop();return}listen()};

function enableNightlyTelegram(){
 const s=Store.d.set;
 if(!window.NasieAndroid||s.nightlyTelegramConfigured||!s.token.trim()||!s.chat.trim())return false;
 s.nightlyTelegramConfigured=true;
 s.autoBackup=true;
 s.backupTelegram=true;
 s.backupDrive??=false;
 s.bkHour=22;
 return true;
}
render();Store.startGuard(()=>{
 if(Store.writeAllowed&&!Store.blocked&&enableNightlyTelegram())Store.save();
 if(document.visibilityState!=='hidden')render();
});setInterval(()=>{if(document.visibilityState!=='hidden'&&Store.writeAllowed&&!Store.blocked){Store.checkpoint()}},60000);
