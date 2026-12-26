'use strict';
(()=> {
 const $=id=>document.getElementById(id);
 if(!$('fxDemoTrading'))return;
 const KEY='hazara_demo_account_v1';
 const ids={BTC:'bitcoin',ETH:'ethereum',TON:'the-open-network',TRX:'tron',DOGE:'dogecoin',USDT:'tether',GOLD:'pax-gold',SILVER:'kinesis-silver'};
 let fx={},coins={},account=load();
 function load(){
  try{
   const x=JSON.parse(localStorage.getItem(KEY)||'null');
   if(x&&Number.isFinite(x.cash)&&Array.isArray(x.trades)&&x.positions){
    x.openTrades=Array.isArray(x.openTrades)?x.openTrades:[];
    x.realized=Number(x.realized)||0;
    // Upgrade previously purchased balances into closeable demo positions.
    if(!x.openTrades.length)for(const [asset,p] of Object.entries(x.positions))if(p.qty>1e-10)x.openTrades.push({id:'legacy-'+asset,asset,qty:p.qty,remaining:p.qty,entry:p.avg,openedAt:Date.now(),status:'open'});
    return x;
   }
  }catch(_){}
  return {cash:1000,realized:0,positions:{},trades:[],openTrades:[]};
 }
 function save(){localStorage.setItem(KEY,JSON.stringify(account))}
 const n=(v,d=2)=>new Intl.NumberFormat('en-US',{maximumFractionDigits:d}).format(Number(v)||0);
 const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 function price(code){
  if(ids[code])return Number(coins[ids[code]]?.usd)||({USDT:1}[code]||0);
  if(!fx.USD)return 0;
  const a=code.slice(0,3),b=code.slice(3,6),aUsd=a==='USD'?1:(fx[a]?1/fx[a]:0),bUsd=b==='USD'?1:(fx[b]?1/fx[b]:0);
  return aUsd&&bUsd?aUsd/bUsd:0;
 }
 function equity(){let v=account.cash;for(const [k,p] of Object.entries(account.positions))v+=p.qty*price(k);return v}
 function closeQty(lot,qty,px){
  qty=Math.min(qty,Number(lot.remaining)||0);if(qty<=0)return 0;
  const proceeds=qty*px,cost=qty*lot.entry,pnl=proceeds-cost;
  account.cash+=proceeds;account.realized+=pnl;lot.remaining-=qty;
  if(lot.remaining<1e-10){lot.remaining=0;lot.status='closed';lot.closedAt=Date.now();lot.exit=px;lot.realizedPnl=(lot.realizedPnl||0)+pnl}
  const p=account.positions[lot.asset];if(p){p.qty-=qty;if(p.qty<1e-10)delete account.positions[lot.asset]}
  account.trades.unshift({side:'بستن معامله',asset:lot.asset,value:proceeds,pnl,qty,at:Date.now()});
  return qty;
 }
 function closeOne(id){
  const lot=account.openTrades.find(t=>t.id===id&&t.status==='open');
  if(!lot)return;
  const px=price(lot.asset);if(!px){alert('قیمت فعلی دریافت نشده؛ کمی بعد دوباره تلاش کن.');return}
  closeQty(lot,lot.remaining,px);save();render();
 }
 function render(){
  const cash=account.cash,eq=equity(),pnl=eq-1000;
  $('fxDemoCash').textContent='$'+n(cash);$('fxDemoEquity').textContent='$'+n(eq);
  $('fxDemoPnl').textContent=(pnl>=0?'+$':'-$')+n(Math.abs(pnl));
  $('fxDemoPnl').style.color=pnl>=0?'#80e1b5':'#ff8292';
  const positions=Object.entries(account.positions).filter(([,p])=>p.qty>1e-10);
  $('fxDemoPositions').innerHTML=positions.length?positions.map(([k,p])=>{const px=price(k),unreal=(px-p.avg)*p.qty;return '<div class="fx-demo-row"><div><b>'+esc(k)+'</b><small>'+n(p.qty,6)+' واحد · میانگین ورود $'+n(p.avg,5)+'</small></div><b class="'+(unreal>=0?'demo-profit':'demo-loss')+'">'+(unreal>=0?'+':'-')+'$'+n(Math.abs(unreal))+'</b></div>'}).join(''):'هنوز معامله بازی نداری.';
  const open=account.openTrades.filter(t=>t.status==='open'&&t.remaining>1e-10);
  $('fxDemoOpenTrades').innerHTML=open.length?open.map(t=>{const px=price(t.asset),u=(px-t.entry)*t.remaining;return '<div class="fx-demo-row fx-demo-trade"><div><b>'+esc(t.asset)+' · خرید</b><small>ورود $'+n(t.entry,6)+' · '+n(t.remaining,6)+' واحد · '+new Date(t.openedAt).toLocaleString('fa-IR')+'</small><small>قیمت فعلی $'+n(px,6)+' · <strong class="'+(u>=0?'demo-profit':'demo-loss')+'">شناور: '+(u>=0?'+':'-')+'$'+n(Math.abs(u))+'</strong></small></div><button class="btn demo-close" data-close="'+esc(t.id)+'">بستن معامله</button></div>'}).join(''):'هیچ معامله بازی وجود ندارد.';
  const closed=account.openTrades.filter(t=>t.status==='closed').sort((a,b)=>(b.closedAt||0)-(a.closedAt||0));
  const history=account.trades.slice(0,50);
  $('fxDemoHistory').innerHTML=history.length?history.map(t=>'<div class="fx-demo-row"><div><b>'+esc(t.side)+' · '+esc(t.asset)+'</b><small>'+new Date(t.at).toLocaleString('fa-IR')+(t.qty?' · '+n(t.qty,6)+' واحد':'')+'</small></div><b class="'+(Number(t.pnl)>=0?'demo-profit':'demo-loss')+'">'+(t.pnl===undefined?'$'+n(t.value):(t.pnl>=0?'+$':'-$')+n(Math.abs(t.pnl)))+'</b></div>').join(''):'هنوز معامله‌ای انجام نشده.';
  $('fxDemoRealized').textContent=(account.realized>=0?'+$':'-$')+n(Math.abs(account.realized));
  $('fxDemoOpenPnl').textContent=(eq-account.cash-Object.values(account.positions).reduce((s,p)=>s+p.qty*p.avg,0)>=0?'+$':'-$')+n(Math.abs(eq-account.cash-Object.values(account.positions).reduce((s,p)=>s+p.qty*p.avg,0)));
  $('fxDemoOpenTrades').querySelectorAll('[data-close]').forEach(b=>b.addEventListener('click',()=>closeOne(b.dataset.close)));
  updateQuote();
 }
 function updateQuote(){const code=$('fxDemoAsset').value,px=price(code),amount=Number($('fxDemoAmount').value)||0;$('fxDemoPrice').textContent=px?'$'+n(px,px<1?6:5):'قیمت در دسترس نیست';$('fxDemoUnits').textContent=px&&amount?'مقدار تقریبی: '+n(amount/px,6)+' '+code:'—'}
 function trade(side){
  const code=$('fxDemoAsset').value,px=price(code),usd=Number($('fxDemoAmount').value);
  if(!px||!Number.isFinite(usd)||usd<=0){alert('قیمت یا مبلغ معامله معتبر نیست.');return}
  if(side==='buy'){
   if(usd>account.cash+1e-8){alert('موجودی دمو کافی نیست.');return}
   const qty=usd/px,p=account.positions[code]||{qty:0,avg:0};
   p.avg=(p.qty*p.avg+usd)/(p.qty+qty);p.qty+=qty;account.positions[code]=p;account.cash-=usd;
   account.openTrades.unshift({id:'demo-'+Date.now()+'-'+Math.random().toString(36).slice(2,8),asset:code,qty,remaining:qty,entry:px,openedAt:Date.now(),status:'open'});
   account.trades.unshift({side:'خرید',asset:code,value:usd,qty,price:px,at:Date.now()});
  }else{
   const lots=account.openTrades.filter(t=>t.asset===code&&t.status==='open'&&t.remaining>1e-10).sort((a,b)=>a.openedAt-b.openedAt);
   if(!lots.length){alert('برای بستن فروش، ابتدا باید همین دارایی را در حساب دمو بخری.');return}
   let remaining=Math.min(usd/px,lots.reduce((s,t)=>s+t.remaining,0));
   for(const lot of lots){if(remaining<=1e-10)break;remaining-=closeQty(lot,remaining,px)}
  }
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