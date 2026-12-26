'use strict';
(()=> {
 const $=id=>document.getElementById(id);
 if(!$('fxDemoTrading'))return;
 const KEY='hazara_demo_account_v1';
 const ids={BTC:'bitcoin',ETH:'ethereum',TON:'the-open-network',TRX:'tron',DOGE:'dogecoin',USDT:'tether',GOLD:'pax-gold',SILVER:'kinesis-silver'};
 let fx={},coins={},account=load();
 function load(){
  try{const x=JSON.parse(localStorage.getItem(KEY)||'null');if(x&&Number.isFinite(x.cash)&&Array.isArray(x.trades)&&x.positions){
   x.openTrades=Array.isArray(x.openTrades)?x.openTrades:[];x.realized=Number(x.realized)||0;
   if(!x.openTrades.length)for(const [asset,p] of Object.entries(x.positions))if(p.qty>1e-10)x.openTrades.push({id:'legacy-'+asset,asset,side:'long',qty:p.qty,remaining:p.qty,entry:p.avg,openedAt:Date.now(),status:'open'});
   x.openTrades.forEach(t=>{if(!t.side)t.side='long';if(!Number.isFinite(t.margin))t.margin=t.side==='short'?t.entry*(t.remaining||t.qty):0});
   return x;
  }}catch(_){}
  return {cash:1000,realized:0,positions:{},trades:[],openTrades:[]};
 }
 function save(){localStorage.setItem(KEY,JSON.stringify(account))}
 const n=(v,d=2)=>new Intl.NumberFormat('en-US',{maximumFractionDigits:d}).format(Number(v)||0);
 const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 function price(code){
  if(ids[code])return Number(coins[ids[code]]?.usd)||({USDT:1}[code]||0);
  if(!fx.USD)return 0;const a=code.slice(0,3),b=code.slice(3,6),aUsd=a==='USD'?1:(fx[a]?1/fx[a]:0),bUsd=b==='USD'?1:(fx[b]?1/fx[b]:0);return aUsd&&bUsd?aUsd/bUsd:0;
 }
 function lotPnl(t,px){return (t.side==='short'?t.entry-px:px-t.entry)*t.remaining}
 function equity(){
  let v=account.cash;
  for(const [k,p] of Object.entries(account.positions))v+=p.qty*price(k);
  for(const t of account.openTrades)if(t.status==='open'&&t.side==='short')v+=(Number(t.margin)||0)+lotPnl(t,price(t.asset));
  return v;
 }
 function recordClose(t,qty,px){
  qty=Math.min(qty,t.remaining);if(qty<=1e-10)return 0;
  const fraction=qty/t.remaining, pnl=(t.side==='short'?t.entry-px:px-t.entry)*qty;
  if(t.side==='short'){const released=(Number(t.margin)||0)*fraction;t.margin-=released;account.cash+=released+pnl;}
  else {account.cash+=qty*px;const p=account.positions[t.asset];if(p){p.qty-=qty;if(p.qty<1e-10)delete account.positions[t.asset]}}
  account.realized+=pnl;t.remaining-=qty;
  if(t.remaining<1e-10){t.remaining=0;t.status='closed';t.closedAt=Date.now();t.exit=px;}
  account.trades.unshift({side:t.side==='short'?'بستن فروش':'بستن خرید',asset:t.asset,value:qty*px,pnl,qty,price:px,at:Date.now()});
  return qty;
 }
 function openLot(side,asset,qty,px,usd){
  if(side==='long'){
   if(usd>account.cash+1e-8)return false;
   account.cash-=usd;const p=account.positions[asset]||{qty:0,avg:0};p.avg=(p.qty*p.avg+usd)/(p.qty+qty);p.qty+=qty;account.positions[asset]=p;
  }else{
   if(usd>account.cash+1e-8)return false;
   account.cash-=usd;
  }
  account.openTrades.unshift({id:'demo-'+Date.now()+'-'+Math.random().toString(36).slice(2,8),asset,side,qty,remaining:qty,entry:px,margin:side==='short'?usd:0,openedAt:Date.now(),status:'open'});
  account.trades.unshift({side:side==='long'?'خرید / بازکردن خرید':'فروش / بازکردن فروش',asset,value:usd,qty,price:px,at:Date.now()});
  return true;
 }
 function closeOne(id){
  const t=account.openTrades.find(x=>x.id===id&&x.status==='open');if(!t)return;
  const px=price(t.asset);if(!px){alert('قیمت فعلی دریافت نشده؛ کمی بعد دوباره تلاش کن.');return}
  recordClose(t,t.remaining,px);save();render();
 }
 function render(){
  const cash=account.cash,eq=equity(),pnl=eq-1000;
  $('fxDemoCash').textContent='$'+n(cash);$('fxDemoEquity').textContent='$'+n(eq);
  $('fxDemoPnl').textContent=(pnl>=0?'+$':'-$')+n(Math.abs(pnl));$('fxDemoPnl').style.color=pnl>=0?'#80e1b5':'#ff8292';
  const longs=Object.entries(account.positions).filter(([,p])=>p.qty>1e-10);
  $('fxDemoPositions').innerHTML=longs.length?longs.map(([k,p])=>{const u=(price(k)-p.avg)*p.qty;return '<div class="fx-demo-row"><div><b>'+esc(k)+'</b><small>'+n(p.qty,6)+' واحد · میانگین ورود $'+n(p.avg,5)+'</small></div><b class="'+(u>=0?'demo-profit':'demo-loss')+'">'+(u>=0?'+':'-')+'$'+n(Math.abs(u))+'</b></div>'}).join(''):'هنوز دارایی خریداری‌شده‌ای نداری.';
  const open=account.openTrades.filter(t=>t.status==='open'&&t.remaining>1e-10);
  $('fxDemoOpenTrades').innerHTML=open.length?open.map(t=>{const px=price(t.asset),u=lotPnl(t,px),label=t.side==='short'?'فروش (Short)':'خرید (Long)';return '<div class="fx-demo-row fx-demo-trade"><div><b>'+esc(t.asset)+' · '+label+'</b><small>ورود $'+n(t.entry,6)+' · '+n(t.remaining,6)+' واحد · '+new Date(t.openedAt).toLocaleString('fa-IR')+'</small><small>قیمت فعلی $'+n(px,6)+' · <strong class="'+(u>=0?'demo-profit':'demo-loss')+'">سود/زیان: '+(u>=0?'+':'-')+'$'+n(Math.abs(u))+'</strong></small></div><button class="btn demo-close" data-close="'+esc(t.id)+'">بستن معامله</button></div>'}).join(''):'هیچ معامله بازی وجود ندارد.';
  $('fxDemoHistory').innerHTML=account.trades.length?account.trades.slice(0,50).map(t=>'<div class="fx-demo-row"><div><b>'+esc(t.side)+' · '+esc(t.asset)+'</b><small>'+new Date(t.at).toLocaleString('fa-IR')+(t.qty?' · '+n(t.qty,6)+' واحد':'')+'</small></div><b class="'+(Number(t.pnl)>=0?'demo-profit':'demo-loss')+'">'+(t.pnl===undefined?'$'+n(t.value):(t.pnl>=0?'+$':'-$')+n(Math.abs(t.pnl)))+'</b></div>').join(''):'هنوز معامله‌ای انجام نشده.';
  $('fxDemoRealized').textContent=(account.realized>=0?'+$':'-$')+n(Math.abs(account.realized));
  const openPnl=open.reduce((s,t)=>s+lotPnl(t,price(t.asset)),0);
  $('fxDemoOpenPnl').textContent=(openPnl>=0?'+$':'-$')+n(Math.abs(openPnl));
  $('fxDemoOpenTrades').querySelectorAll('[data-close]').forEach(b=>b.addEventListener('click',()=>closeOne(b.dataset.close)));
  updateQuote();
 }
 function updateQuote(){const code=$('fxDemoAsset').value,px=price(code),amount=Number($('fxDemoAmount').value)||0;$('fxDemoPrice').textContent=px?'$'+n(px,px<1?6:5):'قیمت در دسترس نیست';$('fxDemoUnits').textContent=px&&amount?'مقدار تقریبی: '+n(amount/px,6)+' '+code:'—'}
 function trade(action){
  const asset=$('fxDemoAsset').value,px=price(asset),usd=Number($('fxDemoAmount').value);
  if(!px||!Number.isFinite(usd)||usd<=0){alert('قیمت یا مبلغ معامله معتبر نیست.');return}
  let qty=usd/px;
  const opposite=action==='buy'?'short':'long';
  const lots=account.openTrades.filter(t=>t.asset===asset&&t.side===opposite&&t.status==='open'&&t.remaining>1e-10).sort((a,b)=>a.openedAt-b.openedAt);
  for(const lot of lots){if(qty<=1e-10)break;qty-=recordClose(lot,qty,px)}
  if(qty>1e-10){const value=qty*px;if(value>account.cash+1e-8){alert('موجودی دمو کافی نیست؛ مبلغ را کاهش بده.');return}if(!openLot(action==='buy'?'long':'short',asset,qty,px,value)){alert('موجودی دمو کافی نیست.');return}}
  account.trades=account.trades.slice(0,150);save();render();
 }
 async function refresh(){
  try{const r=await fetch('https://api.coingecko.com/api/v3/simple/price?ids=bitcoin,ethereum,the-open-network,tron,dogecoin,tether,pax-gold,kinesis-silver&vs_currencies=usd',{cache:'no-store'});if(r.ok)coins=await r.json()}catch(_){}
  try{const r=await fetch('https://open.er-api.com/v6/latest/USD',{cache:'no-store'});if(r.ok){const d=await r.json();if(d.result==='success')fx=d.rates||{}}}catch(_){}
  render();
 }
 $('fxDemoBuy').addEventListener('click',()=>trade('buy'));$('fxDemoSell').addEventListener('click',()=>trade('sell'));
 $('fxDemoAsset').addEventListener('change',updateQuote);$('fxDemoAmount').addEventListener('input',updateQuote);
 $('fxDemoReset').addEventListener('click',()=>{if(confirm('حساب دمو و تاریخچه معاملات پاک و سرمایه به ۱۰۰۰ دلار برگردانده شود؟')){account={cash:1000,realized:0,positions:{},trades:[],openTrades:[]};save();render()}});
 refresh();setInterval(refresh,60000);
})();