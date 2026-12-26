'use strict';
(()=> {
 const $=id=>document.getElementById(id);
 const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const fmt=(n,d=2)=>new Intl.NumberFormat('en-US',{maximumFractionDigits:d}).format(Number(n)||0);
 const toast=m=>{const t=$('toast');if(t){t.textContent=m;t.style.display='block';clearTimeout(window.hazaraFxToast);window.hazaraFxToast=setTimeout(()=>t.style.display='none',3200)}};
 let rates={},cryptoRates={},lastRateAt=null,orders=[],currentUser=null,ws=null,wsRetry=null,cryptoPoll=null,showAllAssets=false;
 const currencies=['AFN','IRR','USD','EUR','GBP','PKR','AED','SAR','TRY','CAD','AUD','INR','CNY','JPY','CHF','NOK','SEK','DKK','BDT','LKR','NPR','RUB','ZAR','BRL','MXN','SGD','MYR','THB','KRW','NZD'];
 const names={AFN:'افغانی افغانستان',IRR:'ریال ایران',USD:'دالر آمریکا',EUR:'یورو',GBP:'پوند',PKR:'روپیه پاکستان',AED:'درهم امارات',SAR:'ریال سعودی',TRY:'لیر ترکیه',CAD:'دالر کانادا',AUD:'دالر استرالیا',INR:'روپیه هند',CNY:'یوان چین',JPY:'ین جاپان',CHF:'فرانک سوییس',NOK:'کرون ناروی',SEK:'کرون سویدن',DKK:'کرون دانمارک',BDT:'تاکای بنگلادش',LKR:'روپیه سریلانکا',NPR:'روپیه نیپال',RUB:'روبل روسیه',ZAR:'رند آفریقای جنوبی',BRL:'رئال برزیل',MXN:'پزوی مکزیک',SGD:'دالر سنگاپور',MYR:'رینگیت مالزی',THB:'بات تایلند',KRW:'وون کوریای جنوبی',NZD:'دالر نیوزیلند'};
 async function loadRates(){
  const root=$('fxRates');if(!root)return;
  try{
   const r=await fetch('https://open.er-api.com/v6/latest/USD',{cache:'no-store'});
   if(!r.ok)throw new Error('سرویس نرخ ارز پاسخ نداد');
   const d=await r.json();if(d.result!=='success'||!d.rates)throw new Error('داده نرخ معتبر نیست');
   rates=d.rates;lastRateAt=d.time_last_update_utc||new Date().toISOString();
   $('fxUsdIrr').textContent=rates.IRR?fmt(rates.IRR,0)+' IRR':'—';
   $('fxUpdated').textContent=new Date(d.time_last_update_unix*1000).toLocaleString('fa-IR');
   renderRates();
  }catch(e){if(!root.innerHTML||root.innerHTML.includes('در حال دریافت'))root.innerHTML='<div class="empty">دریافت نرخ ارز فعلاً ممکن نشد. اینترنت را بررسی کن.</div>';console.warn('FX rates:',e)}
 }
 function renderRates(){
  const root=$('fxRates');if(!root)return;
  const q=($('fxSearch')?.value||'').trim().toUpperCase();
  const showAll=showAllAssets||!!q;
  const coins=[['BTC','بیت‌کوین','bitcoin'],['ETH','اتریوم','ethereum'],['TON','تون','the-open-network'],['TRX','ترون','tron'],['DOGE','دوج‌کوین','dogecoin'],['USDT','تتر','tether'],['GOLD','طلا (توکن با پشتوانه طلا)','pax-gold'],['SILVER','نقره (توکن با پشتوانه نقره)','kinesis-silver']];
  const cryptoAll=coins.filter(x=>cryptoRates[x[2]]?.usd&&(!q||x[0].includes(q)||x[1].toUpperCase().includes(q)));
  const fiatAll=currencies.filter(c=>rates[c]&&(!q||c.includes(q)||String(names[c]||'').toUpperCase().includes(q)));
  const crypto=cryptoAll.slice(0,showAll?cryptoAll.length:8).map(x=>{
   const usd=Number(cryptoRates[x[2]].usd),irr=usd*(Number(rates.IRR)||0);
   return '<button type="button" class="fx-rate fx-crypto-rate" data-fx-pick="'+x[0]+'"><b>'+x[0]+'<small>'+x[1]+'</small></b><span><strong>$'+fmt(usd,2)+'</strong><small class="fx-irr-price">'+fmt(irr,0)+' ریال</small></span><i>انتخاب</i></button>';
  }).join('');
  const fiat=fiatAll.slice(0,showAll?fiatAll.length:6).map(c=>
   '<button type="button" class="fx-rate" data-fx-pick="'+c+'"><b>'+c+'<small>'+esc(names[c]||c)+'</small></b><span>'+fmt(rates[c],c==='IRR'?0:4)+' / USD</span><i>انتخاب</i></button>'
  ).join('');
  root.innerHTML='<div class="fx-market-subtitle">رمزارزها و فلزات دیجیتال</div>'+(crypto||'<div class="empty">قیمت رمزارزها در حال اتصال است…</div>')+'<div class="fx-market-subtitle">ارزهای رسمی جهان · ارزش هر واحد در برابر دالر</div>'+(fiat||'<div class="empty">ارزی پیدا نشد.</div>');
  const more=$('fxShowAll');if(more){more.textContent=showAll?'نمایش کمتر':'نمایش همه توکن‌ها';more.style.display=q?'none':'';}
 }
 function selectMarketAsset(code){
  const asset=$('fxAsset'),chart=$('fxChartAsset');
  const forexPairs=['EURUSD','GBPUSD','USDJPY','USDCHF','USDCAD','AUDUSD','NZDUSD','EURGBP','EURJPY','GBPJPY','USDCNH','USDTRY'];
  if(forexPairs.includes(code)){
   if(asset&&[...asset.options].some(o=>o.value===code))asset.value=code;
   if(chart&&[...chart.options].some(o=>o.value===code)&&chart.value!==code){chart.value=code;chart.dispatchEvent(new Event('change'))}
   const quote=code.slice(-3);if($('fxQuote')&&[...$('fxQuote').options].some(o=>o.value===quote))$('fxQuote').value=quote;
   if($('fxPrice'))$('fxPrice').value='';
   $('fxOrderAsset')&&($('fxOrderAsset').value=code);
   $('fxAmount')?.focus();return;
  }
  if(asset&&[...asset.options].some(o=>o.value===code))asset.value=code;
  if(chart&&[...chart.options].some(o=>o.value===code)){chart.value=code;chart.dispatchEvent(new Event('change'))}
  const quote=$('fxQuote')?.value||'IRR';
  const usdIrr=Number(rates.IRR)||0;
  const ids={BTC:'bitcoin',ETH:'ethereum',TON:'the-open-network',TRX:'tron',DOGE:'dogecoin',USDT:'tether',GOLD:'pax-gold',SILVER:'kinesis-silver'};
  let usd=ids[code]?Number(cryptoRates[ids[code]]?.usd):(['USD'].includes(code)?1:(Number(rates[code])?1/Number(rates[code]):0));
  if(code==='USDT')usd=1;
  const price=quote==='IRR'?usd*usdIrr:usd;
  if(price>0&&$('fxPrice'))$('fxPrice').value=Number(price.toPrecision(8));
  $('fxOrderAsset')&&($('fxOrderAsset').value=code);
  $('fxAmount')?.focus();
 }
 async function loadCryptoFallback(){
  try{
   const r=await fetch('https://api.coingecko.com/api/v3/simple/price?ids=bitcoin,ethereum,the-open-network,tron,dogecoin,tether,pax-gold,kinesis-silver&vs_currencies=usd',{cache:'no-store'});
   if(r.ok){cryptoRates=await r.json();renderRates()}
  }catch(e){console.warn('Crypto fallback:',e)}
 }
 function connectCryptoStream(){
  if(ws&&ws.readyState<=1)return;
  try{
   ws=new WebSocket('wss://stream.binance.com:9443/stream?streams=btcusdt@ticker/ethusdt@ticker/tonusdt@ticker/trxusdt@ticker/dogeusdt@ticker/paxgusdt@ticker');
   ws.onmessage=e=>{
    try{
     const p=JSON.parse(e.data).data,s=p.s,price=Number(p.c);
     if(!Number.isFinite(price))return;
     if(!cryptoRates.bitcoin)cryptoRates.bitcoin={};
     if(!cryptoRates.ethereum)cryptoRates.ethereum={};
     if(!cryptoRates['the-open-network'])cryptoRates['the-open-network']={};
     if(!cryptoRates.tron)cryptoRates.tron={};
     if(!cryptoRates.dogecoin)cryptoRates.dogecoin={};
     if(!cryptoRates['pax-gold'])cryptoRates['pax-gold']={};
     if(!cryptoRates.tether)cryptoRates.tether={usd:1};
     if(s==='BTCUSDT')cryptoRates.bitcoin.usd=price;
     if(s==='ETHUSDT')cryptoRates.ethereum.usd=price;
     if(s==='TONUSDT')cryptoRates['the-open-network'].usd=price;
     if(s==='TRXUSDT')cryptoRates.tron.usd=price;
     if(s==='DOGEUSDT')cryptoRates.dogecoin.usd=price;
     if(s==='PAXGUSDT')cryptoRates['pax-gold'].usd=price;
     if(s==='USDTUSDT')cryptoRates.tether.usd=price;
     renderRates();
    }catch(_){}
   };
   ws.onclose=()=>{ws=null;clearTimeout(wsRetry);wsRetry=setTimeout(connectCryptoStream,5000)};
   ws.onerror=()=>{try{ws.close()}catch(_){}};
  }catch(e){console.warn('Live stream unavailable',e)}
 }
 async function loadBinancePrices(){
  const symbols=['BTCUSDT','ETHUSDT','TONUSDT','TRXUSDT','DOGEUSDT','PAXGUSDT'];
  const url='https://api.binance.com/api/v3/ticker/price?symbols='+encodeURIComponent(JSON.stringify(symbols));
  try{
   let r=await fetch(url,{cache:'no-store'});
   if(!r.ok)r=await fetch('https://api1.binance.com/api/v3/ticker/price?symbols='+encodeURIComponent(JSON.stringify(symbols)),{cache:'no-store'});
   if(!r.ok)throw new Error('Binance price endpoint unavailable');
   const rows=await r.json();
   const ids={BTCUSDT:'bitcoin',ETHUSDT:'ethereum',TONUSDT:'the-open-network',TRXUSDT:'tron',DOGEUSDT:'dogecoin',PAXGUSDT:'pax-gold'};
   for(const row of rows){
    const id=ids[row.symbol],price=Number(row.price);
    if(!id||!Number.isFinite(price)||price<=0)continue;
    if(!cryptoRates[id])cryptoRates[id]={};
    cryptoRates[id].usd=price;
   }
   if(!cryptoRates.tether)cryptoRates.tether={};
   cryptoRates.tether.usd=1;
   renderRates();
  }catch(e){console.warn('Binance REST prices:',e)}
 }
 async function refreshUser(){try{const {data}=await sb.auth.getSession();currentUser=data.session?.user||null}catch(_){currentUser=null}}
 function renderOrders(){
  const root=$('fxOrders');if(!root)return;
  const asset=$('fxOrderAsset')?.value||'',side=$('fxOrderSide')?.value||'';
  const list=orders.filter(o=>(!asset||o.asset_code===asset)&&(!side||o.side===side));
  root.innerHTML=list.length?list.map(o=>{
   const mine=currentUser?.id===o.user_id;
   return '<article class="fx-order"><div class="fx-order-top"><b class="'+(o.side==='buy'?'fx-side-buy':'fx-side-sell')+'">'+(o.side==='buy'?'خریدار':'فروشنده')+' · '+esc(o.asset_code)+'</b><small>'+new Date(o.created_at).toLocaleDateString('fa-IR')+'</small></div><div class="fx-order-price">'+fmt(o.amount,8)+' '+esc(o.asset_code)+' <small>با قیمت '+fmt(o.unit_price,4)+' '+esc(o.quote_currency)+' برای هر واحد</small></div><div class="fx-order-meta">مجموع: '+fmt(Number(o.amount)*Number(o.unit_price),2)+' '+esc(o.quote_currency)+'<br>موقعیت: '+esc(o.location||'اعلام نشده')+'<br>'+esc(o.note||'')+'</div><div class="fx-order-actions">'+(mine?'<button class="btn danger" data-fx-action="cancel" data-id="'+o.id+'">لغو سفارش من</button>':'<button class="btn" data-fx-action="contact" data-id="'+o.id+'">درخواست ارتباط با طرف معامله</button>')+'</div></article>';
  }).join(''):'<div class="empty">سفارش بازی وجود ندارد.</div>';
 }
 async function loadOrders(){
  const root=$('fxOrders');if(!root)return;
  root.innerHTML='<div class="empty">در حال بارگذاری دفتر سفارش…</div>';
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
   ['fxAmount','fxPrice','fxLocation','fxContact','fxNote'].forEach(id=>$(id).value='');toast('پیشنهاد با واحد '+$('fxQuote').value+' ثبت شد');await loadOrders();
  }catch(e){toast('ثبت سفارش ناموفق: '+(e.message||e))}
  finally{btn.disabled=false;btn.textContent='ثبت پیشنهاد در دفتر سفارش'}
 }
 document.addEventListener('click',async e=>{
  const pick=e.target.closest('[data-fx-pick]');if(pick){selectMarketAsset(pick.dataset.fxPick);return}
  if(e.target.closest('#fxRefresh')){loadRates();loadCryptoFallback()}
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
 $('fxShowAll')?.addEventListener('click',()=>{showAllAssets=!showAllAssets;renderRates()});
 $('fxQuote')?.addEventListener('change',()=>selectMarketAsset($('fxAsset')?.value||'BTC'));
 $('fxAsset')?.addEventListener('change',()=>selectMarketAsset($('fxAsset').value));
 $('fxSubmit')?.addEventListener('click',submitOrder);
 $('fxOrderAsset')?.addEventListener('change',renderOrders);$('fxOrderSide')?.addEventListener('change',renderOrders);
 document.querySelectorAll('[data-page="market"]').forEach(b=>b.addEventListener('click',()=>{loadRates();refreshUser().then(loadOrders)}));
 sb.auth.onAuthStateChange((_e,s)=>{currentUser=s?.user||null;if($('page-market')?.classList.contains('active'))loadOrders()});
 loadRates();loadCryptoFallback();loadBinancePrices();connectCryptoStream();refreshUser().then(loadOrders);
 setInterval(loadRates,300000);
 cryptoPoll=setInterval(loadCryptoFallback,60000);
 setInterval(loadBinancePrices,15000);
})();