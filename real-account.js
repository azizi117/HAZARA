'use strict';
(()=> {
 const demo=$('fxDemoTrading'),real=$('fxRealAccount'),demoTab=$('fxDemoTab'),realTab=$('fxRealTab');
 if(!demo||!real||!demoTab||!realTab)return;
 function show(mode){
  const isReal=mode==='real';
  demo.hidden=isReal;real.hidden=!isReal;
  demoTab.classList.toggle('active',!isReal);realTab.classList.toggle('active',isReal);
  demoTab.setAttribute('aria-pressed',String(!isReal));realTab.setAttribute('aria-pressed',String(isReal));
 }
 demoTab.addEventListener('click',()=>show('demo'));
 realTab.addEventListener('click',()=>show('real'));
 const info=document.getElementById('fxRealConnectInfo');
 if(info)info.addEventListener('click',()=>{
  const exchange=document.getElementById('fxRealExchange')?.selectedOptions?.[0]?.textContent||'صرافی انتخاب‌شده';
  alert('برای اتصال واقعی '+exchange+' ابتدا باید سرور امن و مسیر مجاز API راه‌اندازی شود. فعلاً اتصال و ارسال سفارش واقعی فعال نیست. کلید API یا رمز خود را در این صفحه وارد نکن.');
 });
 show('demo');
})();
function $(id){return document.getElementById(id)}
