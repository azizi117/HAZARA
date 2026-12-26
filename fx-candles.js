'use strict';
(()=> {
 const $=id=>document.getElementById(id);
 const canvas=$('fxCandleCanvas');if(!canvas)return;
 const ctx=canvas.getContext('2d');
 let candles=[],busy=false,requestId=0,resizeObserver=null;
 const pairs={BTCUSDT:'BTC / USDT',ETHUSDT:'ETH / USDT',TONUSDT:'TON / USDT',TRXUSDT:'TRX / USDT',DOGEUSDT:'DOGE / USDT',PAXGUSDT:'GOLD / USDT'};
 const fmt=(n,d=2)=>new Intl.NumberFormat('en-US',{maximumFractionDigits:d}).format(Number(n)||0);
 function status(s){$('fxChartStatus').textContent=s}
 function draw(){
  const rect=canvas.getBoundingClientRect(),dpr=Math.min(window.devicePixelRatio||1,2),w=Math.max(300,rect.width),h=Math.max(180,rect.height);
  canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);ctx.setTransform(dpr,0,0,dpr,0,0);
  ctx.clearRect(0,0,w,h);ctx.fillStyle='#0a1019';ctx.fillRect(0,0,w,h);
  if(!candles.length){ctx.fillStyle='#9ba8ba';ctx.font='12px sans-serif';ctx.textAlign='center';ctx.fillText('داده کندل دریافت نشد',w/2,h/2);return}
  const pad={l:8,r:64,t:12,b:22},cw=w-pad.l-pad.r,ch=h-pad.t-pad.b;
  const vals=candles.flatMap(c=>[c.high,c.low]),min=Math.min(...vals),max=Math.max(...vals),range=max-min||Math.abs(max)*.01||1;
  const lo=min-range*.06,hi=max+range*.06, y=v=>pad.t+(hi-v)/(hi-lo)*ch;
  ctx.font='10px sans-serif';ctx.textAlign='left';ctx.strokeStyle='#253246';ctx.lineWidth=1;
  for(let i=0;i<=4;i++){const yy=pad.t+ch*i/4;ctx.beginPath();ctx.moveTo(pad.l,yy);ctx.lineTo(w-pad.r,yy);ctx.stroke();ctx.fillStyle='#9ba8ba';ctx.fillText(fmt(hi-(hi-lo)*i/4,hi>100?2:6),w-pad.r+5,yy+3)}
  const step=cw/candles.length,body=Math.max(2,Math.min(11,step*.66));
  candles.forEach((c,i)=>{const x=pad.l+step*(i+.5),up=c.close>=c.open;ctx.strokeStyle=up?'#24c78a':'#f05d72';ctx.fillStyle=ctx.strokeStyle;ctx.lineWidth=1.2;ctx.beginPath();ctx.moveTo(x,y(c.high));ctx.lineTo(x,y(c.low));ctx.stroke();const top=y(Math.max(c.open,c.close)),bottom=y(Math.min(c.open,c.close));ctx.fillRect(x-body/2,top,body,Math.max(1,bottom-top))});
  const last=candles[candles.length-1],yy=y(last.close);ctx.setLineDash([4,3]);ctx.strokeStyle=last.close>=last.open?'#24c78a':'#f05d72';ctx.beginPath();ctx.moveTo(pad.l,yy);ctx.lineTo(w-pad.r,yy);ctx.stroke();ctx.setLineDash([]);
  ctx.fillStyle=last.close>=last.open?'#126b50':'#8c3041';ctx.fillRect(w-pad.r+2,yy-9,pad.r-4,18);ctx.fillStyle='#fff';ctx.textAlign='center';ctx.fillText(fmt(last.close,last.close<1?6:2),w-pad.r/2,yy+3);
  const first=candles[0];ctx.fillStyle='#9ba8ba';ctx.textAlign='left';ctx.fillText(new Date(first.time).toLocaleTimeString('fa-IR',{hour:'2-digit',minute:'2-digit'}),pad.l,h-5);ctx.textAlign='right';ctx.fillText(new Date(last.time).toLocaleTimeString('fa-IR',{hour:'2-digit',minute:'2-digit'}),w-pad.r,h-5);
 }
 async function load(){
  const id=++requestId;if(busy)return;busy=true;
  const symbol=$('fxChartAsset').value,interval=$('fxChartInterval').value;
  $('fxChartPairLabel').textContent=pairs[symbol]||symbol;status('در حال دریافت کندل…');
  try{
   const url='https://api.binance.com/api/v3/klines?symbol='+encodeURIComponent(symbol)+'&interval='+encodeURIComponent(interval)+'&limit=100';
   const r=await fetch(url,{cache:'no-store'});if(!r.ok)throw new Error('سرویس نمودار پاسخ نداد ('+r.status+')');
   const data=await r.json();if(!Array.isArray(data)||!data.length)throw new Error('کندلی برای این جفت پیدا نشد');
   if(id!==requestId)return;
   candles=data.map(k=>({time:Number(k[0]),open:Number(k[1]),high:Number(k[2]),low:Number(k[3]),close:Number(k[4])}));
   const first=candles[0].open,last=candles[candles.length-1].close,change=first?(last-first)/first*100:0;
   $('fxChartLast').textContent=fmt(last,last<1?6:2)+' USDT';
   const ch=$('fxChartChange');ch.textContent=(change>=0?'+':'')+change.toFixed(2)+'%';ch.style.color=change>=0?'#24c78a':'#f05d72';
   status('به‌روز · '+candles.length+' کندل');draw();
  }catch(e){if(id===requestId){candles=[];draw();status('اتصال ناموفق');$('fxChartLast').textContent='—';$('fxChartChange').textContent=e.message;}}
  finally{busy=false}
 }
 $('fxChartAsset').addEventListener('change',load);$('fxChartInterval').addEventListener('change',load);
 if(typeof ResizeObserver!=='undefined'){resizeObserver=new ResizeObserver(draw);resizeObserver.observe(canvas.parentElement)}else window.addEventListener('resize',draw);
 load();setInterval(()=>{if(document.visibilityState==='visible')load()},30000);
})();
