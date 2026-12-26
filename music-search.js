
// Music and film search: open provider search, then play a selected public video inline.
(function(){
 const $=id=>document.getElementById(id);
 function query(){return ($('musicQuery')?.value||'').trim()}
 $('youtubeSearch')?.addEventListener('click',()=>{const q=query();if(!q){$('musicQuery').focus();return}window.open('https://www.youtube.com/results?search_query='+encodeURIComponent(q),'_blank','noopener')});
 $('aparatSearch')?.addEventListener('click',()=>{const q=query();if(!q){$('musicQuery').focus();return}window.open('https://www.aparat.com/result/'+encodeURIComponent(q),'_blank','noopener')});
 function embed(raw){let u;try{u=new URL(raw.trim())}catch(e){return null}const host=u.hostname.replace(/^www\\./,'').toLowerCase();let id='';
 if(host==='youtu.be'){id=u.pathname.split('/').filter(Boolean)[0]||'';return id?'https://www.youtube-nocookie.com/embed/'+encodeURIComponent(id):null}
 if(host.endsWith('youtube.com')){if(u.pathname==='/watch')id=u.searchParams.get('v')||'';else if(/^\\/(embed|shorts)\\//.test(u.pathname))id=u.pathname.split('/')[2]||'';return id?'https://www.youtube-nocookie.com/embed/'+encodeURIComponent(id):null}
 if(host.endsWith('aparat.com')){const m=u.pathname.match(/\\/(?:v|video)\\/([A-Za-z0-9_-]+)/);id=m?.[1]||'';return id?'https://www.aparat.com/video/video/embed/videohash/'+encodeURIComponent(id)+'/vt/frame':null}
 return null;
 }
 $('playMusic')?.addEventListener('click',()=>{const src=embed($('musicUrl').value);const box=$('musicPlayer');if(!src){box.innerHTML='<div class="empty">لینک معتبر یوتیوب یا آپارات وارد کن. برای پخش، لینک مستقیم صفحه ویدئو را بگذار.</div>';return}box.innerHTML='<iframe src="'+src+'" title="پخش آهنگ یا فیلم" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" allowfullscreen loading="lazy"></iframe>'});
 $('musicUrl')?.addEventListener('keydown',e=>{if(e.key==='Enter')$('playMusic').click()});
})();
