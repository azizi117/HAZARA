'use strict';
(()=> {
 const $=id=>document.getElementById(id);
 if(!$('fxDemoTrading'))return;
 const KEY='hazara_demo_account_v1';
 const ids={BTC:'bitcoin',ETH:'ethereum',TON:'the-open-network',TRX:'tron',DOGE:'dogecoin',USDT:'tether',GOLD:'pax-gold',SILVER:'kinesis-silver'};
 const pairs=['EURUSD','GBPUSD','USDJPY','USDCHF','USDCAD','AUDUSD','NZDUSD','EURGBP','EURJPY','GBPJPY','USDCNH','USDTRY'];
 let fx={},coins={},account=load();
 function load(){try{const x=JSON.parse(localStorage.getItem(KEY)||'null');if(x&&Number.isFinite(x.cash)&&Array.isArray(x.trades)&&x.positions)return x}catch(_){}return {cash:1000,realized:0,positions:{},trades:[]}}
 function save(){localStorage.setItem(KEY,JSON.stringify(account))}
 const n=(v,d=2)=>new Intl.NumberFormat('en-US',{maximumFractionDigits:d}).format(Number(v)||0);
 function price(code){
  if(ids[code])return Number(coins[ids[code]]?.usd)||({USDT:1}[code]||0);
  if(code==='GOLD')return Number(coins['pax-gold']?.usd)||0;
  if(code==='SILVER')return Number(coins['kinesis-silver']?.usd)||0;
  if(!fx.USD)return 0;
  const a=code.slice(0,3),b=code.slice(3,6);
  const aUsd=a==='USD'?1:(fx[a]?1/fx[a]:0),bUsd=b==='USD'?1:(fx[b]?1/fx[b]:0);
  return aUsd&&bUsd?aUsd/bUsd:0;
 }
 function equity(){let v=account.cash;for(const [k,p] of Object.entries(account.positions))v+=p.qty*price(k);return v}
 function render(){
  const cash=account.cash,eq=equity(),pnl=eq-1000;
  $('fxDemoCash').textContent='$'+n(cash);$('fxDemoEquity').textContent='$'+n(eq);
  $('fxDemoPnl').textContent=(pnl>=0?'+$':'-$')+n(Math.abs(pnl));
  $('fxDemoPnl').style.color=pnl>=0?'#80e1b5':'#ff8292';
  const positions=Object.entries(account.positions).filter(([,p])=>p.qty>1e-10);
  $('fxDemoPositions').innerHTML=positions.length?positions.map(([k,p])=>{const px=price(k),unreal=(px-p.avg)*p.qty;return '<div class="fx-demo-row"><div><b>'+k+'</b><small>'+n(p.qty,6)+' واحد · میانگین $'+n(p.avg,5)+'</small></div><b>'+(unreal>=0?'+':'-')+'$'+n(Math.abs(unreal))+'</b></div>'}).join(''):'هنوز دارایی‌ای نخریده‌ای.';
  $('fxDemoHistory').innerHTML=account.trades.length?account.trades.slice(0,30).map(t=>'<div class="fx-demo-row"><div><b>'+t.side+' · '+t.asset+'</b><small>'+new Date(t.at).toLocaleString('fa-IR')+'</small></div><b>$'+n(t.value)+'</b></div>').join(''):'هنوز معامله‌ای انجام نشده.';
  updateQuote();
 }
 function updateQuote(){const code=$('fxDemoAsset').value,px=price(code),amount=Number($('fxDemoAmount').value)||0;$('fxDemoPrice').textContent=px?'$'+n(px,px<1?6:5):'قیمت در دسترس نیست';$('fxDemoUnits').textContent=px&&amount?'مقدار تقریبی: '+n(amount/px,6)+' '+code:'—';}
 function trade(side){
  const code=$('fxDemoAsset').value,px=price(code),usd=Number($('fxDemoAmount').value);
  if(!px||!Number.isFinite(usd)||usd<=0){alert('قیمت یا مبلغ معامله معتبر نیست.');return}
  if(side==='buy'){
   if(usd>account.cash+1e-8){alert('موجودی دمو کافی نیست.');return}
   const qty=usd/px,p=account.positions[code]||{qty:0,avg:0};
   p.avg=(p.qty*p.avg+usd)/(p.qty+qty);p.qty+=qty;account.positions[code]=p;account.cash-=usd;
  }else{
   const p=account.positions[code];if(!p||p.qty<=0){alert('برای فروش، ابتدا باید این دارایی را در حساب دمو بخری.');return}
   const qty=Math.min(p.qty,usd/px),value=qty*px,cost=qty*p.avg;
   account.cash+=value;account.realized+=value-cost;p.qty-=qty;if(p.qty<1e-10)delete account.positions[code];
  }
  account.trades.unshift({side:side==='buy'?'خرید':'فروش',asset:code,value:usd,at:Date.now()});account.trades=account.trades.slice(0,100);save();render();
 }
 async function refresh(){
  try{const r=await fetch('https://api.coingecko.com/api/v3/simple/price?ids=bitcoin,ethereum,the-open-network,tron,dogecoin,tether,pax-gold,kinesis-silver&vs_currencies=usd',{cache:'no-store'});if(r.ok)coins=await r.json()}catch(_){}
  try{const r=await fetch('https://open.er-api.com/v6/latest/USD',{cache:'no-store'});if(r.ok){const d=await r.json();if(d.result==='success')fx=d.rates||{}}}catch(_){}
  render();
 }
 $('fxDemoBuy').addEventListener('click',()=>trade('buy'));$('fxDemoSell').addEventListener('click',()=>trade('sell'));
 $('fxDemoAsset').addEventListener('change',updateQuote);$('fxDemoAmount').addEventListener('input',updateQuote);
 $('fxDemoReset').addEventListener('click',()=>{if(confirm('حساب دمو و تاریخچه معاملات پاک و سرمایه به ۱۰۰۰ دلار برگردانده شود؟')){account={cash:1000,realized:0,positions:{},trades:[]};save();render()}});
 refresh();setInterval(refresh,60000);
})();