(() => {
'use strict';
const $=id=>document.getElementById(id), box=$('musicPlayer'), q=$('musicQuery'), actions=document.querySelector('.music-search-actions');
if(!box||!q||!actions)return;
$('musicUrl')?.remove();$('playMusic')?.remove();
let results=$('musicResults');
if(!results){results=document.createElement('div');results.id='musicResults';results.className='music-results';actions.insertAdjacentElement('afterend',results);}
const base='https://vnxieyyzkbwiznlptgio.supabase.co/functions/v1/media-search';
const key='sb_publishable_pwHt4HLIEA0p0XYfLMOrMA_AefsjM-C';
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const status=s=>results.innerHTML='<div class="empty">'+esc(s)+'</div>';
async function search(provider){
 const term=q.value.trim();if(term.length<2){status('نام آهنگ یا فیلم را وارد کن.');q.focus();return;}
 status('در حال جست‌وجو…');actions.querySelectorAll('button').forEach(b=>b.disabled=true);
 try{
  const r=await fetch(base+'?provider='+provider+'&q='+encodeURIComponent(term),{headers:{apikey:key,Authorization:'Bearer '+key}});
  const data=await r.json();if(!r.ok)throw Error(data.error||'خطای '+r.status);
  const items=data.items||[];if(!items.length){status('نتیجه‌ای پیدا نشد.');return;}
  results._items=items;
  results.innerHTML='<div class="music-results-grid">'+items.map((v,i)=>'<button type="button" class="music-result" data-result="'+i+'"><img src="'+esc(v.thumbnail)+'" alt="" loading="lazy"><span class="music-result-title">'+esc(v.title)+'</span><small>'+provider+'</small></button>').join('')+'</div>';
 }catch(e){console.error(e);status('خطا: '+e.message);}
 finally{actions.querySelectorAll('button').forEach(b=>b.disabled=false);}
}
$('youtubeSearch')?.addEventListener('click',()=>search('youtube'));
$('aparatSearch')?.addEventListener('click',()=>search('aparat'));
q.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();search('youtube');}});
results.addEventListener('click',e=>{const b=e.target.closest('[data-result]');if(!b)return;const v=results._items?.[+b.dataset.result];if(!v)return;const src=v.provider==='youtube'?'https://www.youtube-nocookie.com/embed/'+encodeURIComponent(v.id)+'?autoplay=1':'https://www.aparat.com/video/video/embed/videohash/'+encodeURIComponent(v.id)+'/vt/frame';box.innerHTML='<iframe src="'+src+'" title="'+esc(v.title)+'" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen></iframe>';box.scrollIntoView({behavior:'smooth',block:'center'});});
status('نام آهنگ یا فیلم را وارد کن و سرویس را انتخاب کن.');
})();