'use strict';
(()=> {
 const $=id=>document.getElementById(id);
 if(!$('fxDemoTrading'))return;
 const KEY='hazara_demo_account_v1';
 const ids={BTC:'bitcoin',ETH:'ethereum',TON:'the-open-network',TRX:'tron',DOGE:'dogecoin',USDT:'tether',GOLD:'pax-gold',SILVER:'kinesis-silver'};
 let fx={},coins={},binance={},account=load();
 function load(){
  try{
   const x=JSON.parse(localStorage.getItem(KEY)||'null');
   if(x&&Number.isFinite(x.cash)&&Array.isArray(x.trades)&&x.positions){
    x.openTrades=Array.isArray(x.openTrades)?x.openTrades:[];x.realized=Number(x.realized)||0;
    // Convert any experimental short positions back to available USDT; this is a spot-only account.
    x.openTrades.forEach(t=>{if(t.side==='short'&&t.status==='open'){x.cash+=(Number(t.margin)||0);t.remaining=0;t.status='closed';t.closedAt=Date.now();t.migratedToSpot=true;}});
    x.openTrades=x.openTrades.filter(t=>t.side!=='short'||t.migratedToSpot);
    x.openTrades=x.openTrades.filter(t=>t.status==='open'&&t.remaining>1e-10);
    if(!x.openTrades.length)for(const [asset,p] of Object.entries(x.positions))if(p.qty>1e-10)x.openTrades.push({id:'legacy-'+asset,asset,side:'long',qty:p.qty,remaining:p.qty,entry:p.avg,margin:p.qty*p.avg,openedAt:Date.now(),status:'open'});
    x.openTrades.forEach(t=>{t.side=t.side==='short'?'short':'long';if(!Number.isFinite(t.margin)||t.margin<=0)t.margin=t.entry*t.remaining;});
    x.positions={};
    return x;
   }
  }catch(_){}
  return {cash:1000,realized:0,positions:{},trades:[],openTrades:[]};
 }
 function save(){localStorage.setItem(KEY,JSON.stringify(account))}
 const n=(v,d=2)=>new Intl.NumberFormat('en-US',{maximumFractionDigits:d}).format(Number(v)||0);
 const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 function price(code){
  if(code==='USDT')return 1;
  if(ids[code])return Number(coins[ids[code]]?.usd)||Number(binance[code])||0;
  if(!fx.USD)return 0;const a=code.slice(0,3),b=code.slice(3,6),aUsd=a==='USD'?1:(fx[a]?1/fx[a]:0),bUsd=b==='USD'?1:(fx[b]?1/fx[b]:0);return aUsd&&bUsd?aUsd/bUsd:0;
 }
 function pnl(t,px){return (t.side==='short'?t.entry-px:px-t.entry)*t.remaining}
 function equity(){return account.cash+account.openTrades.filter(t=>t.status==='open').reduce((s,t)=>s+(Number(t.margin)||0)+pnl(t,price(t.asset)),0)}
 function closeQty(t,qty,px){
  qty=Math.min(qty,t.remaining);if(qty<=1e-10)return 0;
  const fraction=qty/t.remaining,margin=Number(t.margin||0)*fraction,profit=(t.side==='short'?t.entry-px:px-t.entry)*qty;
  t.margin=Math.max(0,Number(t.margin||0)-margin);account.cash+=margin+profit;account.realized+=profit;t.remaining-=qty;
  if(t.remaining<1e-10){t.remaining=0;t.status='closed';t.closedAt=Date.now();t.exit=px;}
  account.trades.unshift({side:t.side==='short'?'بستن فروش (Short)':'بستن خرید (Long)',asset:t.asset,value:margin+profit,pnl:profit,qty,price:px,at:Date.now()});
  return qty;
 }
 function closeOne(id){const t=account.openTrades.find(x=>x.id===id&&x.status==='open');if(!t)return;const px=price(t.asset);if(!px){alert('قیمت فعلی دریافت نشده؛ کمی بعد دوباره تلاش کن.');return}closeQty(t,t.remaining,px);save();render()}
 function render(){
  const eq=equity(),total=eq-1000;
  $('fxDemoCash').textContent=n(account.cash)+' USDT';$('fxDemoEquity').textContent=n(eq)+' USDT';
  $('fxDemoPnl').textContent=(total>=0?'+':'-')+n(Math.abs(total))+' USDT';$('fxDemoPnl').style.color=total>=0?'#80e1b5':'#ff8292';
  const holdings=account.openTrades.filter(t=>t.status==='open'&&t.remaining>1e-10);
  $('fxDemoPositions').innerHTML=holdings.length?holdings.map(t=>{const u=pnl(t,price(t.asset));return '<div class="fx-demo-row"><div><b>'+esc(t.asset)+' · '+(t.side==='short'?'Short':'Long')+'</b><small>'+n(t.remaining,6)+' واحد · وثیقه '+n(t.margin,2)+' USDT</small></div><b class="'+(u>=0?'demo-profit':'demo-loss')+'">'+(u>=0?'+':'-')+n(Math.abs(u))+' USDT</b></div>'}).join(''):'هنوز معامله بازی نداری.';
  const open=account.openTrades.filter(t=>t.status==='open'&&t.remaining>1e-10);
  $('fxDemoOpenTrades').innerHTML=open.length?open.map(t=>{const px=price(t.asset),u=pnl(t,px);return '<div class="fx-demo-row fx-demo-trade"><div><b>'+esc(t.asset)+' · خرید اسپات</b><small>ورود '+n(t.entry,6)+' USDT · '+n(t.remaining,6)+' واحد · '+new Date(t.openedAt).toLocaleString('fa-IR')+'</small><small>قیمت فعلی '+n(px,6)+' USDT · <strong class="'+(u>=0?'demo-profit':'demo-loss')+'">سود/زیان: '+(u>=0?'+':'-')+n(Math.abs(u))+' USDT</strong></small></div><button class="btn demo-close" data-close="'+esc(t.id)+'">فروش / بستن</button></div>'}).join(''):'هیچ معامله بازی وجود ندارد.';
  $('fxDemoHistory').innerHTML=account.trades.slice(0,50).map(t=>'<div class="fx-demo-row"><div><b>'+esc(t.side)+' · '+esc(t.asset)+'</b><small>'+new Date(t.at).toLocaleString('fa-IR')+(t.qty?' · '+n(t.qty,6)+' واحد':'')+'</small></div><b class="'+(Number(t.pnl)>=0?'demo-profit':'demo-loss')+'">'+(t.pnl===undefined?n(t.value)+' USDT':(t.pnl>=0?'+':'-')+n(Math.abs(t.pnl))+' USDT')+'</b></div>').join('')||'هنوز معامله‌ای انجام نشده.';
  $('fxDemoRealized').textContent=(account.realized>=0?'+':'-')+n(Math.abs(account.realized))+' USDT';
  const openPnl=open.reduce((s,t)=>s+pnl(t,price(t.asset)),0);
  $('fxDemoOpenPnl').textContent=(openPnl>=0?'+':'-')+n(Math.abs(openPnl))+' USDT';
  $('fxDemoOpenTrades').querySelectorAll('[data-close]').forEach(b=>b.addEventListener('click',()=>closeOne(b.dataset.close)));
  updateQuote();
 }
 function updateQuote(){const code=$('fxDemoAsset').value,px=price(code),amount=Number($('fxDemoAmount').value)||0;$('fxDemoPrice').textContent=px?n(px,px<1?7:5)+' USDT':'قیمت در دسترس نیست';$('fxDemoUnits').textContent=px&&amount?'مقدار تقریبی: '+n(amount/px,6)+' '+code:'—'}
 function trade(action){
  const asset=$('fxDemoAsset').value,px=price(asset),usdt=Number($('fxDemoAmount').value);
  if(!px||!Number.isFinite(usdt)||usdt<=0){alert('قیمت این دارایی هنوز دریافت نشده است.');return}
  if(usdt>account.cash+1e-8){alert('موجودی آزاد تتر کافی نیست.');return}
  const side=action==='sell'?'short':'long',qty=usdt/px;
  account.cash-=usdt;
  account.openTrades.unshift({id:'futures-'+Date.now()+'-'+Math.random().toString(36).slice(2,8),asset,side,qty,remaining:qty,entry:px,margin:usdt,openedAt:Date.now(),status:'open'});
  account.trades.unshift({side:side==='short'?'بازکردن فروش (Short)':'بازکردن خرید (Long)',asset,value:usdt,qty,price:px,at:Date.now()});
  account.trades=account.trades.slice(0,150);save();render();
 }
 async function refresh(){
  try{const r=await fetch('https://api.coingecko.com/api/v3/simple/price?ids=bitcoin,ethereum,the-open-network,tron,dogecoin,tether,pax-gold,kinesis-silver&vs_currencies=usd',{cache:'no-store'});if(r.ok)coins=await r.json()}catch(_){}
  const symbols={BTC:'BTCUSDT',ETH:'ETHUSDT',TON:'TONUSDT',TRX:'TRXUSDT',DOGE:'DOGEUSDT',GOLD:'PAXGUSDT'};
  await Promise.all(Object.entries(symbols).map(async([asset,symbol])=>{
   if(Number(coins[ids[asset]]?.usd)>0)return;
   try{const r=await fetch('https://api.binance.com/api/v3/ticker/price?symbol='+symbol,{cache:'no-store'});if(r.ok){const d=await r.json();if(Number(d.price)>0)binance[asset]=Number(d.price)}}catch(_){}
  }));
  try{const r=await fetch('https://open.er-api.com/v6/latest/USD',{cache:'no-store'});if(r.ok){const d=await r.json();if(d.result==='success')fx=d.rates||{}}}catch(_){}
  render();
 }
 $('fxDemoBuy').addEventListener('click',()=>trade('buy'));$('fxDemoSell').addEventListener('click',()=>trade('sell'));
 $('fxDemoAsset').addEventListener('change',updateQuote);$('fxDemoAmount').addEventListener('input',updateQuote);
 $('fxDemoReset').addEventListener('click',()=>{if(confirm('حساب فیوچرز دمو و تاریخچه پاک و سرمایه به ۱۰۰۰ USDT برگردانده شود؟')){account={cash:1000,realized:0,positions:{},trades:[],openTrades:[]};save();render()}});
 refresh();setInterval(refresh,60000);
})();