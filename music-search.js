// Search YouTube and Aparat, render playable results inside HAZARA.
(function(){
 'use strict';
 const $=id=>document.getElementById(id);
 const box=$('musicPlayer');
 if(!box)return;
 const panel=box.parentElement;
 const oldUrl=$('musicUrl'), oldPlay=$('playMusic');
 if(oldUrl)oldUrl.remove();
 if(oldPlay)oldPlay.remove();
 box.insertAdjacentHTML('beforebegin','<div id="musicResults" class="music-results" aria-live="polite"></div>');
 const results=$('musicResults');
 const instances=['https://inv.nadeko.net','https://invidious.nerdvpn.de','https://yt.chocolatemoo53.com','https://invidious.tiekoetter.com'];
 const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 function status(s){results.innerHTML='<div class="empty">'+esc(s)+'</div>'}
 async function timedFetch(url,ms=9000){const c=new AbortController(),t=setTimeout(()=>c.abort(),ms);try{return await fetch(url,{signal:c.signal,mode:'cors'})}finally{clearTimeout(t)}}
 async function youtubeSearch(q){
  let last;
  for(const base of instances){try{const r=await timedFetch(base+'/api/v1/search?q='+encodeURIComponent(q)+'&type=video');if(!r.ok)throw Error('HTTP '+r.status);const data=await r.json();if(Array.isArray(data)&&data.length)return data.filter(x=>x.type==='video'||x.videoId).slice(0,18).map(x=>({provider:'youtube',id:x.videoId,title:x.title,author:x.author,thumb:(x.videoThumbnails||[]).sort((a,b)=>(b.width||0)-(a.width||0))[0]?.url||'https://i.ytimg.com/vi/'+x.videoId+'/hqdefault.jpg',duration:x.lengthSeconds}));}catch(e){last=e}}
  throw last||Error('جست‌وجوی یوتیوب در دسترس نیست');
 }
 async function aparatSearch(q){
  const urls=[
   'https://www.aparat.com/api/fa/v1/video/video/search/text/'+encodeURIComponent(q)+'?pr=1&sort=mostview',
   'https://www.aparat.com/api/fa/v1/video/video/search/text/'+encodeURIComponent(q)
  ];
  let last;
  for(const url of urls){try{const r=await timedFetch(url);if(!r.ok)throw Error('HTTP '+r.status);const json=await r.json();const arr=Array.isArray(json)?json:(json.data?.videos||json.data?.video||json.videos||json.data||[]);if(Array.isArray(arr)&&arr.length)return arr.slice(0,18).map(x=>{const v=x.attributes||x;return {provider:'aparat',id:v.uid||v.hash_id||v.video_hash||v.id,title:v.title||v.name,author:v.username||v.profile?.username||v.owner?.username,thumb:v.big_poster||v.poster||v.thumbnail||v.cover,frame:v.frame||null,url:v.url||v.link}}).filter(x=>x.id); }catch(e){last=e}}
  throw last||Error('جست‌وجوی آپارات در دسترس نیست');
 }
 function render(items){
  if(!items.length){status('نتیجه‌ای پیدا نشد.');return}
  results.innerHTML='<div class="music-results-grid">'+items.map((v,i)=>'<button class="music-result" data-result="'+i+'"><img src="'+esc(v.thumb||'')+'" alt="" loading="lazy"><span class="music-result-title">'+esc(v.title||'ویدئو')+'</span><small>'+esc(v.provider==='youtube'?'YouTube':'Aparat')+' · '+esc(v.author||'')+'</small></button>').join('')+'</div>';
  results._items=items;
 }
 async function search(provider){
  const q=($('musicQuery').value||'').trim();if(q.length<2){$('musicQuery').focus();status('نام آهنگ یا فیلم را وارد کن.');return}
  status('در حال جست‌وجو در '+(provider==='youtube'?'یوتیوب':'آپارات')+'…');
  try{const items=provider==='youtube'?await youtubeSearch(q):await aparatSearch(q);render(items)}catch(e){console.error(e);status('فعلاً جست‌وجو وصل نشد. اتصال اینترنت یا دسترسی سرویس را بررسی کن.')}
 }
 function play(v){
  const src=v.provider==='youtube'?'https://www.youtube-nocookie.com/embed/'+encodeURIComponent(v.id)+'?autoplay=1':'https://www.aparat.com/video/video/embed/videohash/'+encodeURIComponent(v.id)+'/vt/frame';
  box.innerHTML='<iframe src="'+src+'" title="'+esc(v.title)+'" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" allowfullscreen loading="eager"></iframe>';
  box.scrollIntoView({behavior:'smooth',block:'center'});
 }
 $('youtubeSearch')?.addEventListener('click',()=>search('youtube'));
 $('aparatSearch')?.addEventListener('click',()=>search('aparat'));
 $('musicQuery')?.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();search('youtube')}});
 results.addEventListener('click',e=>{const b=e.target.closest('[data-result]');if(!b)return;const v=results._items?.[Number(b.dataset.result)];if(v)play(v)});
})();
