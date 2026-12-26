'use strict';
(()=>{
 const $=id=>document.getElementById(id);
 const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 let user=null,items=[],profiles={};
 const toast=t=>{const el=$('toast');if(el){el.textContent=t;el.style.display='block';clearTimeout(window.hazaraMarketToast);window.hazaraMarketToast=setTimeout(()=>el.style.display='none',3000)}};
 const money=x=>new Intl.NumberFormat('en-US',{maximumFractionDigits:2}).format(Number(x||0));
 async function refreshUser(){const {data}=await sb.auth.getSession();user=data.session?.user||null}
 function render(){
  const q=($('marketSearch')?.value||'').trim().toLocaleLowerCase();
  const cat=$('marketFilter')?.value||'';
  const list=items.filter(x=>(!cat||x.category===cat)&&(!q||[x.title,x.description,x.city,x.category].join(' ').toLocaleLowerCase().includes(q)));
  $('marketListings').innerHTML=list.length?list.map(x=>{
   const p=profiles[x.user_id]||{};
   const mine=user?.id===x.user_id;
   const photo=x.image_url?'<img loading="lazy" src="'+esc(x.image_url)+'" alt="'+esc(x.title)+'">':'<div class="market-no-image">▧</div>';
   const sold=x.status==='sold';
   return '<article class="market-card">'+photo+'<div class="market-card-body"><h4>'+esc(x.title)+'</h4><div class="market-price">'+money(x.price)+' '+esc(x.currency)+'</div><div class="market-meta">'+esc(x.category)+' · '+esc(x.item_condition)+'<br>📍 '+esc(x.city||'موقعیت مشخص نشده')+'</div><div class="market-desc">'+esc(x.description||'بدون توضیحات')+'</div><div class="market-owner">فروشنده: '+esc(p.name||'کاربر هزاره‌جات')+(p.handle?' · @'+esc(p.handle):'')+'</div>'+(sold?'<span class="market-sold">فروخته شد</span>':'')+'<div class="market-actions">'+(mine?'<button class="btn secondary" data-market-action="sold" data-id="'+x.id+'">'+(sold?'فعال‌سازی':'علامت فروش')+'</button><button class="btn danger" data-market-action="delete" data-id="'+x.id+'">حذف</button>':'<button class="btn" data-market-action="contact" data-id="'+x.id+'">تماس با فروشنده</button>')+'</div></div></article>';
  }).join(''):'<div class="empty">آگهی‌ای پیدا نشد. اولین آگهی را ثبت کن.</div>';
 }
 async function load(){
  const root=$('marketListings');if(!root)return;
  root.innerHTML='<div class="empty">در حال دریافت آگهی‌ها...</div>';
  const {data,error}=await sb.from('market_listings').select('*').order('created_at',{ascending:false}).limit(100);
  if(error){root.innerHTML='<div class="empty">بازار هنوز به پایگاه داده وصل نشده. فایل market-schema.sql را در SQL Editor اجرا کن.<br>'+esc(error.message)+'</div>';return}
  items=data||[];
  const ids=[...new Set(items.map(x=>x.user_id))];
  profiles={};
  if(ids.length){const p=await sb.from('profiles').select('id,name,handle').in('id',ids);if(!p.error)(p.data||[]).forEach(x=>profiles[x.id]=x)}
  render();
 }
 async function publish(){
  await refreshUser();
  if(!user){toast('برای ثبت آگهی اول وارد حساب شو');document.querySelector('[data-page="account"]')?.click();return}
  const title=$('marketTitle').value.trim(),description=$('marketDescription').value.trim(),price=Number($('marketPrice').value||0),file=$('marketImage').files?.[0];
  if(title.length<3){toast('نام آگهی حداقل ۳ حرف باشد');return}
  if(!Number.isFinite(price)||price<0){toast('قیمت معتبر وارد کن');return}
  if(file&&(!/^image\/(jpeg|png|webp)$/.test(file.type)||file.size>5*1024*1024)){toast('عکس باید JPG، PNG یا WebP و حداکثر ۵ مگابایت باشد');return}
  const btn=$('marketPublish');btn.disabled=true;btn.textContent='در حال ثبت...';
  try{
   let image_url=null;
   if(file){const ext=file.type==='image/png'?'png':file.type==='image/webp'?'webp':'jpg';const path=user.id+'/market-'+Date.now()+'-'+Math.random().toString(36).slice(2)+'.'+ext;const up=await sb.storage.from('hazara-media').upload(path,file,{upsert:false,contentType:file.type,cacheControl:'3600'});if(up.error)throw up.error;image_url=sb.storage.from('hazara-media').getPublicUrl(path).data.publicUrl}
   const payload={user_id:user.id,title,description,category:$('marketCategory').value,item_condition:$('marketCondition').value,price,currency:$('marketCurrency').value,city:$('marketCity').value.trim(),contact:$('marketContact').value.trim(),image_url};
   const {error}=await sb.from('market_listings').insert(payload);if(error)throw error;
   ['marketTitle','marketDescription','marketPrice','marketCity','marketContact','marketImage'].forEach(id=>$(id).value='');$('marketImageName').textContent='';toast('آگهی با موفقیت ثبت شد');await load();
  }catch(e){toast('ثبت آگهی ناموفق: '+(e.message||e))}
  finally{btn.disabled=false;btn.textContent='انتشار آگهی'}
 }
 document.addEventListener('click',async e=>{
  const b=e.target.closest('[data-market-action]');if(!b)return;
  const item=items.find(x=>x.id===b.dataset.id);if(!item)return;
  if(b.dataset.marketAction==='contact'){
   if(item.contact){if(/^(https?:|mailto:|tel:)/i.test(item.contact))location.href=item.contact;else{try{await navigator.clipboard.writeText(item.contact);toast('راه تماس کپی شد')}catch(_){toast('راه تماس فروشنده: '+item.contact)}}}
   else{toast('فروشنده راه تماس ثبت نکرده است')}
  }
  if(b.dataset.marketAction==='sold'){
   const status=item.status==='sold'?'active':'sold';const {error}=await sb.from('market_listings').update({status,updated_at:new Date().toISOString()}).eq('id',item.id).eq('user_id',user.id);if(error)toast(error.message);else await load();
  }
  if(b.dataset.marketAction==='delete'){
   if(!confirm('این آگهی حذف شود؟'))return;const {error}=await sb.from('market_listings').delete().eq('id',item.id).eq('user_id',user.id);if(error)toast(error.message);else await load();
  }
 });
 $('marketPublish')?.addEventListener('click',publish);
 $('marketSearch')?.addEventListener('input',render);
 $('marketFilter')?.addEventListener('change',render);
 $('marketImage')?.addEventListener('change',e=>{$('marketImageName').textContent=e.target.files?.[0]?.name||''});
 document.querySelectorAll('[data-page="market"]').forEach(b=>b.addEventListener('click',()=>{refreshUser().then(load)}));
 sb.auth.onAuthStateChange((_event,s)=>{user=s?.user||null;if(document.getElementById('page-market')?.classList.contains('active'))load()});
 refreshUser().then(load);
})();