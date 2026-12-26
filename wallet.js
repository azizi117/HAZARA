'use strict';
(()=> {
 const $=id=>document.getElementById(id);
 let evmAddress='',tronAddress='';
 const short=a=>a&&a.length>18?a.slice(0,10)+'…'+a.slice(-7):a||'';
 const setText=(id,value)=>{const e=$(id);if(e)e.textContent=value};
 function setEvm(a){evmAddress=a||'';setText('walletEvmAddress',evmAddress||'هنوز متصل نشده');const b=$('walletCopyEvm');if(b)b.disabled=!evmAddress;setText('walletEvmStatus',evmAddress?'اتصال فعال · ERC20 و BEP20':'MetaMask یا کیف پول سازگار')}
 function setTron(a){tronAddress=a||'';setText('walletTronAddress',tronAddress||'هنوز متصل نشده');const b=$('walletCopyTron');if(b)b.disabled=!tronAddress;setText('walletTronStatus',tronAddress?'اتصال فعال · TRC20':'نیازمند افزونه یا اپ TronLink')}
 async function persist(){
  if(!session?.user?.id){setText('walletLoginHint','برای ذخیره آدرس‌ها ابتدا وارد حساب هزاره‌جات شو.');return}
  const payload={user_id:session.user.id,evm_address:evmAddress||null,tron_address:tronAddress||null,updated_at:new Date().toISOString()};
  const {error}=await sb.from('hazara_wallet_addresses').upsert(payload,{onConflict:'user_id'});
  if(error){console.error(error);toast('آدرس وصل شد، اما ذخیره نشد. ابتدا SQL کیف پول را اجرا کن: '+error.message);return}
  setText('walletLoginHint','آدرس‌های عمومی به حساب هزاره‌جات متصل و ذخیره شدند.');
 }
 async function connectEvm(){
  try{
   if(!window.ethereum)throw new Error('کیف پول سازگار مانند MetaMask نصب نیست.');
   const accounts=await window.ethereum.request({method:'eth_requestAccounts'});
   if(!accounts?.[0])throw new Error('حسابی انتخاب نشد.');
   setEvm(accounts[0]);await persist();
  }catch(e){toast(e.message||'اتصال کیف پول انجام نشد.')}
 }
 async function connectTron(){
  try{
   if(!window.tronLink&&!window.tronWeb)throw new Error('TronLink را نصب یا باز کن و دوباره تلاش کن.');
   if(window.tronLink?.request)await window.tronLink.request({method:'tron_requestAccounts'});
   const a=window.tronWeb?.defaultAddress?.base58||window.tronLink?.tronWeb?.defaultAddress?.base58;
   if(!a)throw new Error('حساب ترون در TronLink انتخاب نشده است.');
   setTron(a);await persist();
  }catch(e){toast(e.message||'اتصال TronLink انجام نشد.')}
 }
 async function copy(a){if(!a)return;try{await navigator.clipboard.writeText(a);toast('آدرس کپی شد')}catch(e){toast('کپی خودکار ممکن نیست؛ آدرس را انتخاب و کپی کن.')}}
 async function refresh(){
  const signed=!!session?.user?.id;
  const hint=$('walletLoginHint');if(hint)hint.textContent=signed?'کیف پول‌های متصل‌شده به این حساب نمایش داده می‌شوند.':'برای ذخیره آدرس‌ها در حساب هزاره‌جات، ابتدا وارد حساب کاربری شو.';
  if(!signed){setEvm('');setTron('');return}
  try{
   const {data,error}=await sb.from('hazara_wallet_addresses').select('evm_address,tron_address').eq('user_id',session.user.id).maybeSingle();
   if(error){if(error.code!=='42P01'&&error.code!=='PGRST205')console.warn(error);return}
   if(data){setEvm(data.evm_address||'');setTron(data.tron_address||'')}
  }catch(e){console.warn('Wallet address load:',e)}
 }
 function init(){
  $('walletConnectEvm')?.addEventListener('click',connectEvm);
  $('walletConnectTron')?.addEventListener('click',connectTron);
  $('walletCopyEvm')?.addEventListener('click',()=>copy(evmAddress));
  $('walletCopyTron')?.addEventListener('click',()=>copy(tronAddress));
  if(window.ethereum?.on)window.ethereum.on('accountsChanged',accounts=>{setEvm(accounts?.[0]||'');if(session?.user?.id)persist()});
  refresh();
 }
 window.hazaraWalletRefresh=refresh;
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
})();