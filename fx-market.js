'use strict';
(()=> {
 const $=id=>document.getElementById(id);
 const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const fmt=(n,d=4)=>new Intl.NumberFormat('en-US',{maximumFractionDigits:d}).format(Number(n));
 const toast=m=>{const t=$('toast');if(t){t.textContent=m;t.style.display='block';clearTimeout(window.hazaraFxToast);window.hazaraFxToast=setTimeout(()=>t.style.display='none',3200)}};
 let rates={},cryptoRates={},lastRateAt=null,orders=[],currentUser=null;
 const currencies=['AFN','USD','EUR','GBP','IRR','PKR','AED','SAR','TRY','CAD','AUD','INR','CNY','JPY','CHF','NOK','SEK','DKK','BDT','LKR','NPR','RUB','ZAR','BRL','MXN','SGD','MYR','THB','KRW','NZD'];
 async function loadRates(){
  const root=$('fxRates');if(!root)return;
  try{
   const r=await fetch('https://open.er-api.com/v6/latest/USD',{cache:'no-store'});
   if(!r.ok)throw new Error('سرویس نرخ ارز پاسخ نداد');
   const d=await r.json();if(d.result!=='success'||!d.rates)throw new Error('داده نرخ معتبر نیست');
   rates=d.rates;lastRateAt=d.time_last_update_utc||new Date().toISOString();
   try{const cr=await fetch('https://api.coingecko.com/api/v3/simple/price?ids=bitcoin,ethereum,tether&vs_currencies=usd',{cache:'no-store'});if(cr.ok)cryptoRates=await cr.json()}catch(_){cryptoRates={}}
   $('fxUsdAfn').textContent=rates.AFN?fmt(rates.AFN,2)+' AFN':'—';
   $('fxUpdated').textContent=new Date(d.time_last_update_unix*1000).toLocaleString('fa-IR');
   renderRates();
  }catch(e){root.innerHTML='<div class="empty">دریافت نرخ ارز فعلاً ممکن نشد. اتصال اینترنت را بررسی و دوباره تلاش کن.</div>';console.warn('FX rates:',e)}
 }
 function renderRates(){
  const root=$('fxRates'),q=($('fxSearch')?.value||'').trim().toUpperCase();
  const names={AFN:'افغانی',USD:'دالر آمریکا',EUR:'یورو',GBP:'پوند',IRR:'ریال ایران',PKR:'روپیه پاکستان',AED:'درهم امارات',SAR:'ریال سعودی',TRY:'لیر ترکیه',CAD:'دالر کانادا',AUD:'دالر استرالیا',INR:'روپیه هند',CNY:'یوان چین',JPY:'ین جاپان',CHF:'فرانک سوییس',NOK:'کرون ناروی',SEK:'کرون سویدن',DKK:'کرون دانمارک',BDT:'تاکای بنگلادش',LKR:'روپیه سریلانکا',NPR:'روپیه نیپال',RUB:'روبل روسیه',ZAR:'رند آفریقای جنوبی',BRL:'رئال برزیل',MXN:'پزوی مکزیک',SGD:'دالر سنگاپور',MYR:'رینگیت مالزی',THB:'بات تایلند',KRW:'وون کوریای جنوبی',NZD:'دالر نیوزیلند'};
  const fiat=Object.keys(rates).filter(c=>(!q||c.includes(q)||String(names[c]||'').includes(q))).sort((a,b)=>a.localeCompare(b)).map(c=>'<div class="fx-rate"><b>'+c+'<br><small>'+esc(names[c]||c)+'</small></b><span>'+fmt(rates[c],c==='IRR'?2:4)+'</span></div>').join('');
  const crypto=[['BTC','بیت‌کوین',cryptoRates.bitcoin?.usd],['ETH','اتریوم',cryptoRates.ethereum?.usd],['USDT','تتر',cryptoRates.tether?.usd]].filter(x=>x[2]&&(!q||x[0].includes(q)||x[1].includes(q))).map(x=>'<div class="fx-rate"><b>'+x[0]+'<br><small>'+x[1]+'</small></b><span>
 }
 async function refreshUser(){const {data}=await sb.auth.getSession();currentUser=data.session?.user||null}
 function renderOrders(){
  const root=$('fxOrders');if(!root)return;
  const asset=$('fxOrderAsset').value,side=$('fxOrderSide').value;
  const list=orders.filter(o=>(!asset||o.asset_code===asset)&&(!side||o.side===side));
  root.innerHTML=list.length?list.map(o=>{
   const mine=currentUser?.id===o.user_id;
   return '<article class="fx-order"><div class="fx-order-top"><b class="'+(o.side==='buy'?'fx-side-buy':'fx-side-sell')+'">'+(o.side==='buy'?'خریدار':'فروشنده')+' · '+esc(o.asset_code)+'</b><small>'+new Date(o.created_at).toLocaleDateString('fa-IR')+'</small></div><div class="fx-order-price">'+fmt(o.amount,8)+' '+esc(o.asset_code)+' <small>با قیمت '+fmt(o.unit_price,6)+' '+esc(o.quote_currency)+' برای هر واحد</small></div><div class="fx-order-meta">مجموع: '+fmt(Number(o.amount)*Number(o.unit_price),4)+' '+esc(o.quote_currency)+'<br>موقعیت: '+esc(o.location||'اعلام نشده')+'<br>'+esc(o.note||'')+'</div><div class="fx-order-actions">'+(mine?'<button class="btn danger" data-fx-action="cancel" data-id="'+o.id+'">لغو سفارش من</button>':'<button class="btn" data-fx-action="contact" data-id="'+o.id+'">درخواست ارتباط با طرف معامله</button>')+'</div></article>';
  }).join(''):'<div class="empty">سفارش بازی وجود ندارد.</div>';
 }
 async function loadOrders(){
  const root=$('fxOrders');if(!root)return;root.innerHTML='<div class="empty">در حال بارگذاری دفتر سفارش…</div>';
  const {data,error}=await sb.from('fx_market_orders').select('*').eq('status','open').order('created_at',{ascending:false}).limit(100);
  if(error){root.innerHTML='<div class="empty">برای فعال‌کردن دفتر سفارش، فایل fx-market-schema.sql را در Supabase اجرا کن.<br>'+esc(error.message)+'</div>';return}
  orders=data||[];renderOrders();
 }
 async function submitOrder(){
  await refreshUser();if(!currentUser){toast('برای ثبت سفارش وارد حساب شو');document.querySelector('[data-page="account"]')?.click();return}
  const amount=Number($('fxAmount').value),price=Number($('fxPrice').value);
  if(!Number.isFinite(amount)||amount<=0||!Number.isFinite(price)||price<=0){toast('مقدار و قیمت باید بزرگ‌تر از صفر باشد');return}
  const btn=$('fxSubmit');btn.disabled=true;btn.textContent='در حال ثبت…';
  try{
   const payload={user_id:currentUser.id,side:$('fxSide').value,asset_code:$('fxAsset').value,amount,quote_currency:$('fxQuote').value,unit_price:price,location:$('fxLocation').value.trim(),contact:$('fxContact').value.trim(),note:$('fxNote').value.trim()};
   const {error}=await sb.from('fx_market_orders').insert(payload);if(error)throw error;
   ['fxAmount','fxPrice','fxLocation','fxContact','fxNote'].forEach(id=>$(id).value='');toast('پیشنهاد در دفتر سفارش ثبت شد');await loadOrders();
  }catch(e){toast('ثبت سفارش ناموفق: '+(e.message||e))}
  finally{btn.disabled=false;btn.textContent='ثبت پیشنهاد در دفتر سفارش'}
 }
 document.addEventListener('click',async e=>{
  if(e.target.closest('#fxRefresh'))loadRates();
  if(e.target.closest('#fxOrdersRefresh'))loadOrders();
  const b=e.target.closest('[data-fx-action]');if(!b)return;
  const o=orders.find(x=>x.id===b.dataset.id);if(!o)return;
  if(b.dataset.fxAction==='cancel'){
   const {error}=await sb.from('fx_market_orders').update({status:'cancelled'}).eq('id',o.id).eq('user_id',currentUser?.id);
   if(error)toast('لغو سفارش ناموفق: '+error.message);else{toast('سفارش لغو شد');await loadOrders()}
  }else if(b.dataset.fxAction==='contact'){
   if(o.contact){try{await navigator.clipboard.writeText(o.contact);toast('راه تماس کپی شد: '+o.contact)}catch(_){toast('راه تماس: '+o.contact)}}
   else toast('طرف معامله راه تماس ثبت نکرده است');
  }
 });
 $('fxSearch')?.addEventListener('input',renderRates);
 $('fxSubmit')?.addEventListener('click',submitOrder);
 $('fxOrderAsset')?.addEventListener('change',renderOrders);$('fxOrderSide')?.addEventListener('change',renderOrders);
 document.querySelectorAll('[data-page="market"]').forEach(b=>b.addEventListener('click',()=>{loadRates();refreshUser().then(loadOrders)}));
 sb.auth.onAuthStateChange((_e,s)=>{currentUser=s?.user||null;if($('page-market')?.classList.contains('active'))loadOrders()});
 loadRates();refreshUser().then(loadOrders);
 setInterval(loadRates,300000);
})();+fmt(x[2],4)+'</span></div>').join('');
  root.innerHTML=(crypto+fiat)||'<div class="empty">ارزی پیدا نشد.</div>';
 }
 async function refreshUser(){const {data}=await sb.auth.getSession();currentUser=data.session?.user||null}
 function renderOrders(){
  const root=$('fxOrders');if(!root)return;
  const asset=$('fxOrderAsset').value,side=$('fxOrderSide').value;
  const list=orders.filter(o=>(!asset||o.asset_code===asset)&&(!side||o.side===side));
  root.innerHTML=list.length?list.map(o=>{
   const mine=currentUser?.id===o.user_id;
   return '<article class="fx-order"><div class="fx-order-top"><b class="'+(o.side==='buy'?'fx-side-buy':'fx-side-sell')+'">'+(o.side==='buy'?'خریدار':'فروشنده')+' · '+esc(o.asset_code)+'</b><small>'+new Date(o.created_at).toLocaleDateString('fa-IR')+'</small></div><div class="fx-order-price">'+fmt(o.amount,8)+' '+esc(o.asset_code)+' <small>با قیمت '+fmt(o.unit_price,6)+' '+esc(o.quote_currency)+' برای هر واحد</small></div><div class="fx-order-meta">مجموع: '+fmt(Number(o.amount)*Number(o.unit_price),4)+' '+esc(o.quote_currency)+'<br>موقعیت: '+esc(o.location||'اعلام نشده')+'<br>'+esc(o.note||'')+'</div><div class="fx-order-actions">'+(mine?'<button class="btn danger" data-fx-action="cancel" data-id="'+o.id+'">لغو سفارش من</button>':'<button class="btn" data-fx-action="contact" data-id="'+o.id+'">درخواست ارتباط با طرف معامله</button>')+'</div></article>';
  }).join(''):'<div class="empty">سفارش بازی وجود ندارد.</div>';
 }
 async function loadOrders(){
  const root=$('fxOrders');if(!root)return;root.innerHTML='<div class="empty">در حال بارگذاری دفتر سفارش…</div>';
  const {data,error}=await sb.from('fx_market_orders').select('*').eq('status','open').order('created_at',{ascending:false}).limit(100);
  if(error){root.innerHTML='<div class="empty">برای فعال‌کردن دفتر سفارش، فایل fx-market-schema.sql را در Supabase اجرا کن.<br>'+esc(error.message)+'</div>';return}
  orders=data||[];renderOrders();
 }
 async function submitOrder(){
  await refreshUser();if(!currentUser){toast('برای ثبت سفارش وارد حساب شو');document.querySelector('[data-page="account"]')?.click();return}
  const amount=Number($('fxAmount').value),price=Number($('fxPrice').value);
  if(!Number.isFinite(amount)||amount<=0||!Number.isFinite(price)||price<=0){toast('مقدار و قیمت باید بزرگ‌تر از صفر باشد');return}
  const btn=$('fxSubmit');btn.disabled=true;btn.textContent='در حال ثبت…';
  try{
   const payload={user_id:currentUser.id,side:$('fxSide').value,asset_code:$('fxAsset').value,amount,quote_currency:$('fxQuote').value,unit_price:price,location:$('fxLocation').value.trim(),contact:$('fxContact').value.trim(),note:$('fxNote').value.trim()};
   const {error}=await sb.from('fx_market_orders').insert(payload);if(error)throw error;
   ['fxAmount','fxPrice','fxLocation','fxContact','fxNote'].forEach(id=>$(id).value='');toast('پیشنهاد در دفتر سفارش ثبت شد');await loadOrders();
  }catch(e){toast('ثبت سفارش ناموفق: '+(e.message||e))}
  finally{btn.disabled=false;btn.textContent='ثبت پیشنهاد در دفتر سفارش'}
 }
 document.addEventListener('click',async e=>{
  if(e.target.closest('#fxRefresh'))loadRates();
  if(e.target.closest('#fxOrdersRefresh'))loadOrders();
  const b=e.target.closest('[data-fx-action]');if(!b)return;
  const o=orders.find(x=>x.id===b.dataset.id);if(!o)return;
  if(b.dataset.fxAction==='cancel'){
   const {error}=await sb.from('fx_market_orders').update({status:'cancelled'}).eq('id',o.id).eq('user_id',currentUser?.id);
   if(error)toast('لغو سفارش ناموفق: '+error.message);else{toast('سفارش لغو شد');await loadOrders()}
  }else if(b.dataset.fxAction==='contact'){
   if(o.contact){try{await navigator.clipboard.writeText(o.contact);toast('راه تماس کپی شد: '+o.contact)}catch(_){toast('راه تماس: '+o.contact)}}
   else toast('طرف معامله راه تماس ثبت نکرده است');
  }
 });
 $('fxSearch')?.addEventListener('input',renderRates);
 $('fxSubmit')?.addEventListener('click',submitOrder);
 $('fxOrderAsset')?.addEventListener('change',renderOrders);$('fxOrderSide')?.addEventListener('change',renderOrders);
 document.querySelectorAll('[data-page="market"]').forEach(b=>b.addEventListener('click',()=>{loadRates();refreshUser().then(loadOrders)}));
 sb.auth.onAuthStateChange((_e,s)=>{currentUser=s?.user||null;if($('page-market')?.classList.contains('active'))loadOrders()});
 loadRates();refreshUser().then(loadOrders);
 setInterval(loadRates,300000);
})();