
'use strict';
const SUPABASE_URL='https://vnxieyyzkbwiznlptgio.supabase.co';
const SUPABASE_ANON_KEY='sb_publishable_pwHt4HLIEA0p0XYfLMOrMA_AefsjM-C';
const sb=window.supabase.createClient(SUPABASE_URL,SUPABASE_ANON_KEY);
const $=id=>document.getElementById(id);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

let session=null,me=null,posts=[],stories=[],following=[],followers=[],likes=[],comments=[],people={},page='home',searchResults=[],wordScore=0,wordRound=0,wordAnswer='',wordLetters=[],wordSelected=[],localVideoUrls=new Map(),currentChatId=null,currentChatMode='direct',chatSpaces=[],callChannel=null,callPeer=null,incomingCallChannels=new Map(),peerConnection=null,localCallStream=null,incomingOffer=null,remoteAudio=null;
function toast(t){const e=$('toast');e.textContent=t;e.style.display='block';clearTimeout(toast.timer);toast.timer=setTimeout(()=>e.style.display='none',2800)}
const LOCAL_MEDIA_DB='hazara-local-media-v1';
function openLocalMediaDB(){return new Promise((resolve,reject)=>{const req=indexedDB.open(LOCAL_MEDIA_DB,1);req.onupgradeneeded=()=>{if(!req.result.objectStoreNames.contains('videos'))req.result.createObjectStore('videos',{keyPath:'key'})};req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error)})}
async function saveLocalVideo(key,file){const db=await openLocalMediaDB();try{await new Promise((resolve,reject)=>{const tx=db.transaction('videos','readwrite');tx.objectStore('videos').put({key,blob:file,name:file.name,size:file.size});tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error)})}finally{db.close()}}
async function getLocalVideo(key){const db=await openLocalMediaDB();try{return await new Promise((resolve,reject)=>{const q=db.transaction('videos','readonly').objectStore('videos').get(key);q.onsuccess=()=>resolve(q.result||null);q.onerror=()=>reject(q.error)})}finally{db.close()}}
async function hydrateLocalVideos(root){for(const el of root.querySelectorAll('[data-local-video]')){try{const key=el.dataset.localVideo,rec=await getLocalVideo(key);if(!rec){el.textContent='ویدئو در حافظه این گوشی پیدا نشد.';continue}let url=localVideoUrls.get(key);if(!url){url=URL.createObjectURL(rec.blob);localVideoUrls.set(key,url)}const v=document.createElement('video');v.className='post-media';v.controls=true;v.playsInline=true;v.src=url;el.replaceWith(v)}catch(e){el.textContent='خواندن ویدئو ممکن نشد.'}}}
function initials(n){return esc((n||'ه').trim().slice(0,1))}
function avatar(url,name){return url?'<img class="avatar" src="'+esc(url)+'" alt="'+esc(name||'کاربر')+'" onerror="this.outerHTML=\'<div class=\\\'avatar avatar-placeholder\\\'>ه</div>\'">':'<div class="avatar avatar-placeholder" aria-label="عکس پروفایل">'+initials(name)+'</div>'}
function showPage(id){page=id;if(id==='videos')renderVideos();if(id==='search')renderExplore();document.querySelectorAll('.page').forEach(x=>x.classList.toggle('active',x.id==='page-'+id));document.querySelectorAll('[data-page]').forEach(x=>x.classList.toggle('active',x.dataset.page===id));if(id==='profile')renderProfile();if(id==='messages')loadMessages();if(id==='earn')loadEarnings();if(id==='notifications')loadNotifications();window.scrollTo({top:0,behavior:'smooth'})}
function openModal(id){$(id).classList.add('open')}
function closeModal(id){$(id).classList.remove('open')}
function signed(){if(!session){showPage('account');toast('برای این کار وارد حساب شو');return false}return true}
function timeAgo(t){const m=Math.max(1,Math.floor((Date.now()-new Date(t).getTime())/60000));if(m<60)return m+' دقیقه پیش';if(m<1440)return Math.floor(m/60)+' ساعت پیش';return Math.floor(m/1440)+' روز پیش'}
async function authChanged(s){session=s;if(s){try{await ensureProfile();await loadAll()}catch(e){console.error('HAZARA profile load:',e);me=null;toast('خطای ذخیره پروفایل: '+(e.message||e))}}else{me=null;posts=[];stories=[];following=[];followers=[];likes=[];comments=[];people={};renderAll()}renderAccount();if(window.hazaraWalletRefresh)window.hazaraWalletRefresh()}
async function ensureProfile(){
 const u=session.user;
 let {data,error}=await sb.from('profiles').select('*').eq('id',u.id).maybeSingle();
 if(error)throw error;
 if(!data){
  const name=String(u.user_metadata?.name||'کاربر هزاره‌جات').trim()||'کاربر هزاره‌جات';
  const requested=String(u.user_metadata?.handle||'').trim().replace(/^@/,'').replace(/[^a-zA-Z0-9_]/g,'').slice(0,32);
  const candidates=[requested||('user_'+u.id.replace(/-/g,'').slice(0,8)),'user_'+u.id.replace(/-/g,'').slice(0,12)];
  let lastError=null;
  for(const handle of [...new Set(candidates)]){
   const ins=await sb.from('profiles').insert({id:u.id,name,handle});
   if(!ins.error){lastError=null;break}
   if(ins.error.code==='23505'){
    const again=await sb.from('profiles').select('*').eq('id',u.id).maybeSingle();
    if(again.error)throw again.error;
    if(again.data){data=again.data;lastError=null;break}
    lastError=ins.error;continue;
   }
   throw ins.error;
  }
  if(lastError)throw lastError;
  if(!data){const result=await sb.from('profiles').select('*').eq('id',u.id).single();data=result.data;error=result.error;if(error)throw error}
 }
 me=data;
}
async function loadAll(){try{
const [p,s,f,fr,l,c]=await Promise.all([
sb.from('posts').select('*').order('created_at',{ascending:false}).limit(100),
sb.from('stories').select('*').gt('expires_at',new Date().toISOString()).order('created_at',{ascending:false}).limit(100),
sb.from('follows').select('following_id').eq('follower_id',session.user.id),
sb.from('follows').select('follower_id').eq('following_id',session.user.id),
sb.from('likes').select('post_id,user_id'),
sb.from('comments').select('*').order('created_at',{ascending:true}).limit(500)
]);
for(const x of [p,s,f,fr,l,c])if(x.error)throw x.error;
posts=p.data||[];stories=s.data||[];following=(f.data||[]).map(x=>x.following_id);followers=(fr.data||[]).map(x=>x.follower_id);likes=l.data||[];comments=c.data||[];
const ids=[...new Set([session.user.id,...following,...followers,...posts.map(x=>x.user_id),...stories.map(x=>x.user_id),...comments.map(x=>x.user_id)])];
people={};if(ids.length){const q=await sb.from('profiles').select('id,name,handle,avatar_url,bio').in('id',ids);if(q.error)throw q.error;(q.data||[]).forEach(x=>people[x.id]=x)}
renderAll();
}catch(e){console.error(e);toast('خطا در دریافت اطلاعات: '+e.message)}}
function person(id){return people[id]||{name:'کاربر هزاره‌جات',handle:'',avatar_url:null}}
function renderStories(){const mine=stories.filter(s=>s.user_id===session?.user?.id);const others=stories.filter(s=>s.user_id!==session?.user?.id);$('stories').innerHTML='<div class="story" data-action="add-story"><div class="story-ring"><div class="plus">＋</div></div>استوری من</div>'+[...mine,...others].map(s=>{const p=person(s.user_id);return '<div class="story" data-action="view-story" data-id="'+s.id+'"><div class="story-ring">'+avatar(p.avatar_url,p.name)+'</div>'+esc(p.name)+'</div>'}).join('')}
function storyKind(s){return s?.media_kind||(/\.(mp4|m4v|mov|webm|ogv|ogg|3gp|3g2|mkv|avi|mpeg|mpg)(?:$|[?#])/i.test(String(s?.media_url||''))?'video':'image')}
function isOnlineVideo(p){return p?.media_kind==='video'||(/\.(mp4|m4v|mov|webm|ogv|ogg|3gp|3g2|mkv|avi|mpeg|mpg)(?:$|[?#])/i.test(String(p?.media_url||'')))}
function postCard(p){const who=person(p.user_id),isLiked=likes.some(x=>x.post_id===p.id&&x.user_id===session?.user?.id),isMine=session&&p.user_id===session.user.id;const media=p.media_url?(isOnlineVideo(p)?'<video class="post-media" controls playsinline preload="metadata" src="'+esc(p.media_url)+'"></video>':'<img class="post-media" src="'+esc(p.media_url)+'" loading="lazy">'):'';const cs=comments.filter(c=>c.post_id===p.id);return '<article class="post" data-postid="'+p.id+'"><div class="post-head">'+avatar(who.avatar_url,who.name)+'<div class="who"><b>'+esc(who.name)+'</b><small>@'+esc(who.handle)+' · '+timeAgo(p.created_at)+'</small></div>'+(isMine?'<button class="action" data-action="delete-post" data-id="'+p.id+'">حذف</button>':(session?'<button class="action" data-action="follow" data-id="'+p.user_id+'">'+(following.includes(p.user_id)?'دنبال‌شده':'دنبال‌کردن')+'</button>':''))+'</div>'+(p.text?'<div class="post-text">'+esc(p.text)+'</div>':'')+media+'<div class="post-actions"><button type="button" class="action '+(isLiked?'liked':'')+'" data-action="like" data-id="'+p.id+'">♥ '+likes.filter(x=>x.post_id===p.id).length+'</button><button class="action" data-action="comment" data-id="'+p.id+'">💬 '+cs.length+' نظر</button><button class="action" data-action="share" data-id="'+p.id+'">↗ اشتراک</button></div>'+(cs.length?'<div class="post-foot">'+cs.slice(-2).map(c=>'<div><b>'+esc(person(c.user_id).name)+':</b> '+esc(c.text)+'</div>').join('')+'</div>':'')+'</article>'}
function renderVideos(){$('videoFeed').innerHTML=posts.filter(isOnlineVideo).map(postCard).join('')||'<div class="empty">هنوز ویدئویی منتشر نشده.</div>';observePostViews();hydrateLocalVideos($('videoFeed'))}
function renderFeed(){$('feed').innerHTML=posts.map(postCard).join('')||'<div class="empty">هنوز پستی منتشر نشده. اولین پست را تو بگذار 🌿</div>';observePostViews();hydrateLocalVideos($('feed'))}
function observePostViews(){if(!session||!('IntersectionObserver' in window))return;document.querySelectorAll('[data-postid]').forEach(el=>{if(el.dataset.observed)return;el.dataset.observed='1';const ob=new IntersectionObserver(entries=>{for(const en of entries){if(en.isIntersecting){ob.disconnect();sb.rpc('record_post_view',{p_post_id:el.dataset.postid}).then(({error})=>{if(error)console.warn('ثبت بازدید:',error.message)});break}}},{threshold:.55});ob.observe(el)})}
function renderAll(){renderStories();renderFeed();renderExplore();renderProfile();renderAccount()}
function renderAccount(){const on=!!session;$('accountState').textContent=on?'واردشده: '+(me?.name||session.user.email):'برای استفاده از امکانات آنلاین وارد حساب شو';$('authForms').classList.toggle('hidden',on);$('signedIn').classList.toggle('hidden',!on);if(on){$('signedName').textContent=me?.name||'حساب کاربری';$('signedEmail').textContent=session.user.email||''}const slot=$('composerAvatar');if(slot)slot.innerHTML=avatar(me?.avatar_url,me?.name)}
function showFollowList(kind){const ids=kind==='followers'?followers:following;const box=$('followList');if(!box)return;const label=kind==='followers'?'دنبال‌کننده‌ها':'دنبال‌شونده‌ها';box.innerHTML='<h3 style="margin-top:16px">'+label+'</h3>'+(ids.length?ids.map(id=>{const p=person(id);return '<div class="chat-person">'+avatar(p.avatar_url,p.name)+'<span><b>'+esc(p.name)+'</b><small>@'+esc(p.handle)+'</small></span></div>'}).join(''):'<div class="empty">هنوز کسی اینجا نیست.</div>')}
function postThumb(p){const media=p.media_url?(isOnlineVideo(p)?'<video muted playsinline preload="metadata" src="'+esc(p.media_url)+'"></video>':'<img loading="lazy" src="'+esc(p.media_url)+'" alt="">'):'<span class="thumb-text">'+esc((p.text||'پست هزاره‌جات').slice(0,90))+'</span>';return '<button class="explore-tile" data-action="open-explore-post" data-id="'+p.id+'" aria-label="باز کردن پست">'+media+(isOnlineVideo(p)?'<span class="tile-play">▶</span>':'')+'<span class="tile-meta">♥ '+likes.filter(x=>x.post_id===p.id).length+'</span></button>'}
function renderExplore(){const root=$('exploreFeed');if(!root)return;const ranked=[...posts].sort((a,b)=>(Number(b.views_count||0)+likes.filter(x=>x.post_id===b.id).length*3)-(Number(a.views_count||0)+likes.filter(x=>x.post_id===a.id).length*3));root.innerHTML=ranked.map(postThumb).join('')||'<div class="empty">هنوز پستی برای کشف وجود ندارد.</div>'}
function openExplorePost(id){showPage('home');setTimeout(()=>{const el=document.querySelector('#feed [data-postid="'+CSS.escape(String(id))+'"]');if(el){el.scrollIntoView({behavior:'smooth',block:'center'});el.classList.add('post-highlight');setTimeout(()=>el.classList.remove('post-highlight'),1800)}},80)}
function renderProfile(){if(!me){$('profileContent').innerHTML='<div class="empty">برای دیدن پروفایل وارد حساب شو.</div>';return}const mine=posts.filter(p=>p.user_id===session.user.id);$('profileContent').innerHTML='<div class="profile-card"><div class="profile-top">'+avatar(me.avatar_url,me.name)+'<div><h2>'+esc(me.name)+'</h2><p>@'+esc(me.handle)+'</p><p>'+esc(me.bio||'هنوز توضیحی ننوشته‌ای')+'</p></div></div><button class="btn secondary" style="margin-top:12px;width:100%" data-action="change-avatar">انتخاب عکس دلخواه</button><div class="stat-card" style="margin-top:15px"><b>'+mine.length+'</b><span>پست‌ها</span></div><div class="grid2" style="margin-top:10px"><button class="stat-card follow-stat" data-action="show-follow-list" data-kind="following"><b>'+following.length+'</b><span>دنبال‌شونده</span></button><button class="stat-card follow-stat" data-action="show-follow-list" data-kind="followers"><b>'+followers.length+'</b><span>دنبال‌کننده</span></button></div><div id="followList"></div><button class="btn secondary" style="margin-top:12px;width:100%" data-action="edit-profile">ویرایش نام و آیدی</button></div><div class="profile-post-grid">'+mine.map(postThumb).join('')+'</div>'}
async function signUp(){const name=$('signupName').value.trim(),handle=$('signupHandle').value.trim().replace(/^@/,''),email=$('signupEmail').value.trim(),password=$('signupPassword').value;if(!name||!handle||!email||password.length<6){toast('همه موارد را وارد کن؛ رمز حداقل ۶ حرف');return}try{const {data,error}=await sb.auth.signUp({email,password,options:{data:{name,handle}}});if(error)throw error;if(data.session){await authChanged(data.session);if(me)toast('حساب ساخته شد')}else toast('ثبت‌نام انجام شد؛ ایمیل تأیید را بررسی کن')}catch(e){console.error('HAZARA signup:',e);toast('ثبت‌نام ناموفق: '+(e.message||e))}}
async function signIn(){const email=$('loginEmail').value.trim(),password=$('loginPassword').value;const {data,error}=await sb.auth.signInWithPassword({email,password});if(error){toast(error.message);return}await authChanged(data.session);toast('خوش آمدی')}
async function signOut(){const {error}=await sb.auth.signOut();if(error){toast(error.message);return}await authChanged(null);showPage('home');toast('از حساب خارج شدی')}
async function upload(file){
 if(!file)return null;
 const maxSize=50*1024*1024;
 if(file.size>maxSize)throw new Error('حجم فایل بیشتر از ۵۰ مگابایت است؛ ویدئو را کوتاه یا فشرده کن');
 const ext=(file.name.split('.').pop()||'dat').toLowerCase().replace(/[^a-z0-9]/g,'');
 const mimeByExt={mp4:'video/mp4',m4v:'video/x-m4v',mov:'video/quicktime',webm:'video/webm',ogv:'video/ogg','3gp':'video/3gpp','3g2':'video/3gpp2',mkv:'video/x-matroska',avi:'video/x-msvideo',mpeg:'video/mpeg',mpg:'video/mpeg',jpg:'image/jpeg',jpeg:'image/jpeg',png:'image/png',webp:'image/webp',gif:'image/gif'};
 const contentType=file.type||mimeByExt[ext]||'application/octet-stream';
 if(contentType==='application/octet-stream')throw new Error('فرمت فایل شناخته نشد؛ لطفاً MP4 یا عکس JPG انتخاب کن');
 const path=session.user.id+'/'+Date.now()+'-'+Math.random().toString(36).slice(2)+'.'+(ext||'dat');
 const {error}=await sb.storage.from('hazara-media').upload(path,file,{upsert:false,contentType,cacheControl:'3600'});
 if(error){
  console.error('HAZARA upload error',error);
  const msg=error.message||'خطای ناشناخته';
  if(/row-level security|policy|permission|not authorized|unauthorized/i.test(msg))throw new Error('اجازه آپلود در سرور داده نشده؛ باید سیاست‌های Storage را در Supabase فعال کنیم');
  if(/mime|content.?type|not allowed/i.test(msg))throw new Error('فرمت فایل در Storage مجاز نیست؛ JPG یا PNG را امتحان کن');
  if(/size|large|payload/i.test(msg))throw new Error('حجم ویدئو از محدودیت Storage بیشتر است');
  throw new Error('آپلود ناموفق: '+msg);
 }
 return sb.storage.from('hazara-media').getPublicUrl(path).data.publicUrl;
}
function isVideoFile(file){return /^video\//i.test(file?.type||'')||/\.(mp4|m4v|mov|webm|ogv|ogg|3gp|3g2|mkv|avi|mpeg|mpg)$/i.test(file?.name||'')}
function isImageFile(file){return /^image\//i.test(file?.type||'')||/\.(jpe?g|png|webp|gif)$/i.test(file?.name||'')}
async function publishPost(){if(!signed())return;const text=$('postText').value.trim(),file=$('postFile').files[0];if(!text&&!file){toast('متن یا عکس یا ویدئو انتخاب کن');return}if(file&&!isImageFile(file)&&!isVideoFile(file)){toast('فرمت فایل پشتیبانی نمی‌شود؛ عکس یا ویدئوی MP4 انتخاب کن');$('postFile').value='';$('postFileName').textContent='';return}try{let media_url=null;if(file)media_url=await upload(file);const {error}=await sb.from('posts').insert({user_id:session.user.id,text,media_url}).select('id').single();if(error)throw error;$('postText').value='';$('postFile').value='';$('postFileName').textContent='';await loadAll();toast('پست منتشر شد')}catch(e){console.error('publishPost failed',e);toast('خطا در انتشار پست: '+(e.message||'خطای نامشخص'))}}
async function publishStory(){if(!signed())return;const f=$('storyFile').files[0];if(!f){toast('عکس یا ویدئو انتخاب کن');return}if(!isImageFile(f)&&!isVideoFile(f)){toast('فرمت فایل پشتیبانی نمی‌شود؛ عکس یا ویدئو انتخاب کن');return}try{const media_url=await upload(f);const {error}=await sb.from('stories').insert({user_id:session.user.id,media_url}).select('id').single();if(error)throw error;$('storyFile').value='';$('storyFileName').textContent='';await loadAll();toast('استوری آنلاین منتشر شد و تا ۲۴ ساعت نمایش داده می‌شود')}catch(e){console.error('publishStory failed',e);toast('خطا در انتشار استوری: '+e.message)}}
async function toggleFollow(id){if(!signed())return;if(id===session.user.id)return;const yes=following.includes(id);const q=yes?sb.from('follows').delete().eq('follower_id',session.user.id).eq('following_id',id):sb.from('follows').insert({follower_id:session.user.id,following_id:id});const {error}=await q;if(error){toast(error.message);return}following=yes?following.filter(x=>x!==id):[...following,id];renderAll();toast(yes?'دنبال‌کردن لغو شد':'کاربر دنبال شد')}
async function toggleLike(id){
 if(!signed())return;
 const uid=session.user.id;
 const button=[...document.querySelectorAll('[data-action="like"]')].find(x=>x.dataset.id===id);
 if(button?.dataset.busy==='1')return;
 if(button)button.dataset.busy='1';
 const wasLiked=likes.some(x=>x.post_id===id&&x.user_id===uid);
 const previous=[...likes];
 likes=wasLiked?likes.filter(x=>!(x.post_id===id&&x.user_id===uid)):[...likes,{post_id:id,user_id:uid}];
 renderAll();
 try{
  const result=wasLiked
   ? await sb.from('likes').delete().eq('post_id',id).eq('user_id',uid)
   : await sb.from('likes').insert({post_id:id,user_id:uid});
  if(result.error&&result.error.code!=='23505')throw result.error;
  if(!wasLiked&&result.error?.code==='23505')likes=[...previous,{post_id:id,user_id:uid}];
  renderAll();
 }catch(error){
  likes=previous;
  renderAll();
  toast('ثبت لایک ناموفق: '+(error?.message||'خطای نامشخص'));
 }finally{
  if(button)button.dataset.busy='0';
 }
}
async function addComment(id){if(!signed())return;const text=prompt('نظر خود را بنویس:');if(!text?.trim())return;const {error}=await sb.from('comments').insert({post_id:id,user_id:session.user.id,text:text.trim(),content:text.trim()});if(error){toast(error.message);return}await loadAll();toast('نظر ثبت شد')}
async function deletePost(id){if(!confirm('این پست حذف شود؟'))return;const {error}=await sb.from('posts').delete().eq('id',id).eq('user_id',session.user.id);if(error){toast(error.message);return}await loadAll();toast('پست حذف شد')}
async function editProfile(){
 if(!signed()){toast('اول وارد حساب شو');return}
 if(!me){try{await ensureProfile()}catch(e){toast('دریافت پروفایل ناموفق: '+e.message);return}}
 const name=prompt('نام نمایشی',me.name||'');
 if(name===null)return;
 const handle=prompt('نام کاربری بدون @',me.handle||'');
 if(handle===null)return;
 const bio=prompt('درباره من',me.bio||'');
 if(bio===null)return;
 const cleanName=name.trim();
 const cleanHandle=handle.trim().replace(/^@/,'');
 if(!cleanName||!cleanHandle){toast('نام و نام کاربری نمی‌توانند خالی باشند');return}
 try{
  const {data,error}=await sb.from('profiles').update({name:cleanName,handle:cleanHandle,bio:bio.trim()}).eq('id',session.user.id).select('id,name,handle,bio,avatar_url').maybeSingle();
  if(error){toast(error.code==='23505'?'این نام کاربری قبلاً استفاده شده است':error.message);return}
  if(!data){toast('پروفایل در سرور تغییر نکرد؛ دسترسی ویرایش (RLS) یا شناسه حساب را باید بررسی کنیم.');return}
  me={...me,...data};
  await loadAll();
  toast('پروفایل با موفقیت ذخیره شد');
 }catch(e){toast('خطا در ویرایش پروفایل: '+(e.message||e))}
}
async function viewStory(id){const s=stories.find(x=>x.id===id);if(!s)return;if(session&&s.user_id!==session.user.id)sb.rpc('record_story_view',{p_story_id:id}).then(({error})=>{if(error)console.warn('ثبت بازدید استوری:',error.message)});let markup='';if(s.media_kind==='local-video'){if(s.user_id!==session?.user?.id)markup='<p>این ویدئو فقط روی گوشی منتشرکننده ذخیره شده است.</p>';else{try{const rec=await getLocalVideo('story:'+id);if(!rec)throw new Error('فایل در گوشی پیدا نشد');let url=localVideoUrls.get('story:'+id);if(!url){url=URL.createObjectURL(rec.blob);localVideoUrls.set('story:'+id,url)}markup='<video src="'+esc(url)+'" controls autoplay playsinline style="max-width:100%;max-height:80vh"></video>'}catch(e){markup='<p>فایل ویدئو در حافظه این گوشی پیدا نشد.</p>'}}}else{const url=s.media_url;markup=storyKind(s)==='video'?'<video src="'+esc(url)+'" controls autoplay style="max-width:100%;max-height:80vh"></video>':'<img src="'+esc(url)+'" style="max-width:100%;max-height:80vh;object-fit:contain">'}$('storyViewer').innerHTML='<button class="close" data-action="close-story">×</button>'+markup+'<p>'+esc(person(s.user_id).name)+'</p>';$('storyViewer').classList.add('open')}
async function searchUsers(){const q=$('searchInput').value.trim();if(!q){toast('نام یا نام کاربری را بنویس');return}const {data,error}=await sb.from('profiles').select('id,name,handle,avatar_url,bio').or('name.ilike.%'+q+'%,handle.ilike.%'+q+'%').limit(30);if(error){toast(error.message);return}searchResults=data||[];$('searchResults').innerHTML=searchResults.map(p=>'<div class="person">'+avatar(p.avatar_url,p.name)+'<div class="who"><b>'+esc(p.name)+'</b><small>@'+esc(p.handle)+'</small></div>'+(p.id===session?.user?.id?'': '<button class="btn secondary" data-action="follow" data-id="'+p.id+'">'+(following.includes(p.id)?'دنبال‌شده':'دنبال‌کردن')+'</button>')+'</div>').join('')||'<div class="empty">کاربری پیدا نشد.</div>'}
async function ensureIncomingCallChannels(ids){for(const peerId of ids){if(incomingCallChannels.has(peerId))continue;const pair=[session.user.id,peerId].sort();const ch=sb.channel('hazara-call-'+pair.join('-'));ch.on('broadcast',{event:'call-signal'},async({payload})=>{if(!payload||payload.to!==session.user.id||payload.from!==peerId)return;const sig=payload.signal;if(sig.type==='offer'){callChannel=ch;callPeer=peerId;incomingOffer=sig.description;$('callIncomingText').textContent='تماس صوتی از '+(person(peerId).name||'کاربر');$('callIncoming').classList.remove('hidden')}else if(sig.type==='answer'&&peerConnection){await peerConnection.setRemoteDescription(new RTCSessionDescription(sig.description))}else if(sig.type==='ice'&&peerConnection){try{await peerConnection.addIceCandidate(new RTCIceCandidate(sig.candidate))}catch(e){console.warn(e)}}else if(sig.type==='hangup'){finishCall(false);toast('تماس پایان یافت')}});ch.subscribe();incomingCallChannels.set(peerId,ch)}}
async function loadMessages(){
 if(!signed())return;
 // Keep group/channel creation visible even if loading existing chats fails.
 $('followedChats').innerHTML='<div class="chat-space-actions"><button class="btn" data-action="create-space" data-kind="group">＋ ساخت گروه</button><button class="btn secondary" data-action="create-space" data-kind="channel">＋ ساخت کانال</button></div><div class="muted">در حال بارگذاری پیام‌ها...</div>';
 const [mr,memberResult]=await Promise.all([
  sb.from('messages').select('*').or('sender_id.eq.'+session.user.id+',recipient_id.eq.'+session.user.id).order('created_at',{ascending:true}).limit(300),
  sb.from('chat_group_members').select('group_id,role').eq('user_id',session.user.id)
 ]);
 if(mr.error){$('messageList').textContent=mr.error.message;return}
 if(memberResult.error){$('messageList').innerHTML='<div class="empty">برای فعال‌شدن گروه و کانال، فایل SQL راه‌اندازی را در Supabase اجرا کن.</div>';return}
 const memberships=memberResult.data||[], groupIds=memberships.map(x=>x.group_id);
 let groupResult={data:[],error:null};
 if(groupIds.length)groupResult=await sb.from('chat_groups').select('*').in('id',groupIds).order('created_at',{ascending:false});
 if(groupResult.error){$('messageList').textContent=groupResult.error.message;return}
 chatSpaces=groupResult.data||[];
 const data=mr.data||[];
 const ids=[...new Set([...following,...followers,...data.map(m=>m.sender_id===session.user.id?m.recipient_id:m.sender_id)])];
 let pp={};
 if(ids.length){const q=await sb.from('profiles').select('id,name,handle,avatar_url').in('id',ids);if(q.error){$('messageList').textContent=q.error.message;return}(q.data||[]).forEach(p=>{pp[p.id]=p;people[p.id]=p})}
 const followed=following.map(id=>pp[id]).filter(Boolean);\n const followerPeople=followers.filter(id=>!following.includes(id)).map(id=>pp[id]).filter(Boolean);
 ensureIncomingCallChannels(following);
 $('followedChats').innerHTML=
  '<div class="chat-space-actions"><button class="btn" data-action="create-space" data-kind="group">＋ ساخت گروه</button><button class="btn secondary" data-action="create-space" data-kind="channel">＋ ساخت کانال</button></div>'+
  '<h4>گروه‌ها و کانال‌های من</h4>'+
  (chatSpaces.map(g=>'<button class="chat-person '+(currentChatMode==='group'&&currentChatId===g.id?'selected':'')+'" data-action="open-space" data-id="'+g.id+'"><span class="space-icon">'+(g.kind==='channel'?'◉':'👥')+'</span><span><b>'+esc(g.name)+'</b><small>'+(g.kind==='channel'?'کانال':'گروه')+'</small></span></button>').join('')||'<div class="muted">هنوز گروه یا کانالی نساختی یا عضو نشده‌ای.</div>')+
  '<h4>افرادی که دنبال می‌کنی</h4>' +
  (followed.map(p=>'<button class="chat-person '+(currentChatMode==='direct'&&currentChatId===p.id?'selected':'')+'" data-action="open-chat" data-id="'+p.id+'">'+avatar(p.avatar_url,p.name)+'<span><b>'+esc(p.name)+'</b><small>@'+esc(p.handle)+'</small></span><span class="chat-actions"><span>پیام</span><span class="call-mini" data-action="start-call" data-id="'+p.id+'" title="تماس صوتی">☎</span></span></button>').join('')) +
  (followerPeople.length?'<h4>دنبال‌کننده‌های من</h4>'+followerPeople.map(p=>'<button class="chat-person '+(currentChatMode==='direct'&&currentChatId===p.id?'selected':'')+'" data-action="open-chat" data-id="'+p.id+'">'+avatar(p.avatar_url,p.name)+'<span><b>'+esc(p.name)+'</b><small>@'+esc(p.handle)+'</small></span><span class="chat-actions"><span>پیام</span></span></button>').join(''):'') +
  (!followed.length&&!followerPeople.length?'<div class="empty">هنوز مخاطبی برای پیام دادن نداری.</div>':'');
 if(currentChatMode==='group'&&currentChatId){
  const space=chatSpaces.find(g=>g.id===currentChatId);
  if(!space){currentChatId=null;currentChatMode='direct'}
  else{
   $('activeChatName').textContent=(space.kind==='channel'?'کانال: ':'گروه: ')+space.name;
   const {data:gm,error:ge}=await sb.from('chat_group_messages').select('*').eq('group_id',space.id).order('created_at',{ascending:true}).limit(500);
   if(ge){$('messageList').textContent=ge.message;return}
   const sendAllowed=space.kind!=='channel'||space.owner_id===session.user.id;
   $('messageList').innerHTML=(gm||[]).map(m=>renderChatMessage(m,m.sender_id===session.user.id?'من':(people[m.sender_id]?.name||'عضو'))).join('')||'<div class="empty">هنوز پیامی در این فضا نیست.</div>';
   $('messageText').disabled=!sendAllowed;$('sendMessage').disabled=!sendAllowed;
   $('messageText').placeholder=sendAllowed?'پیام در '+space.name+'...':'فقط سازنده کانال می‌تواند پیام بفرستد';
   $('spaceManage').innerHTML=space.owner_id===session.user.id?'<button class="btn secondary" data-action="add-space-member" data-id="'+space.id+'">＋ افزودن عضو با نام کاربری</button>':'';
   return;
  }
 }
 if(!currentChatId||(!following.includes(currentChatId)&&!ids.includes(currentChatId)))currentChatId=followed[0]?.id||ids[0]||null;
 const active=pp[currentChatId];
 $('activeChatName').textContent=active?active.name+' · @'+active.handle:'یک مخاطب را انتخاب کن';
 $('messageList').innerHTML=currentChatId?data.filter(m=>(m.sender_id===session.user.id&&m.recipient_id===currentChatId)||(m.sender_id===currentChatId&&m.recipient_id===session.user.id)).map(m=>renderChatMessage(m,m.sender_id===session.user.id?'من':active?.name||'کاربر')).join('')||'<div class="empty">هنوز گفت‌وگویی ندارید؛ اولین پیام را بفرست.</div>':'<div class="empty">برای پیام دادن یکی از دنبال‌شده‌ها را انتخاب کن.</div>';
 $('messageText').disabled=!currentChatId;$('sendMessage').disabled=!currentChatId;$('messageText').placeholder='پیامت...';$('spaceManage').innerHTML='';
}
async function openChat(id){currentChatId=id;currentChatMode='direct';await loadMessages()}
async function openSpace(id){currentChatId=id;currentChatMode='group';await loadMessages()}
async function createSpace(kind){
 if(!signed())return;
 const name=prompt(kind==='channel'?'نام کانال را بنویس:':'نام گروه را بنویس:');
 if(name===null)return;
 const clean=name.trim();if(!clean){toast('نام را وارد کن');return}
 const description=(prompt('توضیح کوتاه (اختیاری):')||'').trim();
 const spaceId=crypto.randomUUID();
 const {error}=await sb.from('chat_groups').insert({id:spaceId,name:clean,description,kind,owner_id:session.user.id});
 if(error){toast('ساخت فضا ناموفق: '+error.message);return}
 const {error:memberError}=await sb.from('chat_group_members').insert({group_id:spaceId,user_id:session.user.id,role:'owner'});
 if(memberError){toast('فضا ساخته شد اما عضویت سازنده ثبت نشد: '+memberError.message);return}
 currentChatId=spaceId;currentChatMode='group';await loadMessages();toast(kind==='channel'?'کانال ساخته شد':'گروه ساخته شد');
}
async function addSpaceMember(id){
 if(!signed())return;
 const handle=(prompt('نام کاربری عضو را بدون @ وارد کن:')||'').trim().replace(/^@/,'');
 if(!handle)return;
 const {data:user,error}=await sb.from('profiles').select('id,name').eq('handle',handle).maybeSingle();
 if(error||!user){toast(error?.message||'این نام کاربری پیدا نشد');return}
 const {error:insertError}=await sb.from('chat_group_members').insert({group_id:id,user_id:user.id,role:'member'});
 if(insertError){toast('افزودن عضو ناموفق: '+insertError.message);return}
 toast(user.name+' به گروه اضافه شد');
}
function renderChatMessage(m,sender){
 const media=m.media_url?((m.media_kind==='image')?'<a href="'+esc(m.media_url)+'" target="_blank" rel="noopener"><img class="chat-attachment-image" src="'+esc(m.media_url)+'" alt="'+esc(m.media_name||'تصویر پیام')+'" loading="lazy"></a>':(m.media_kind==='video')?'<video class="chat-attachment-video" controls playsinline preload="metadata" src="'+esc(m.media_url)+'"></video>':(m.media_kind==='audio')?'<audio class="chat-attachment-audio" controls preload="metadata" src="'+esc(m.media_url)+'"></audio>':'<a class="chat-file-link" href="'+esc(m.media_url)+'" target="_blank" rel="noopener">📄 '+esc(m.media_name||'دریافت فایل')+'</a>'):'';
 return '<div class="message '+(m.sender_id===session.user.id?'mine':'')+'"><small>'+esc(sender)+' · '+timeAgo(m.created_at)+'</small>'+(m.text?'<div>'+esc(m.text)+'</div>':'')+media+'</div>';
}
async function sendMessage(){
 if(!signed())return;
 const text=$('messageText').value.trim(),file=$('messageFile').files?.[0]||null;
 if(!currentChatId||(!text&&!file)){toast('پیام یا فایلی انتخاب کن');return}
 const send=$('sendMessage');send.disabled=true;
 try{
  let media_url=null,media_kind=null,media_name=null;
  if(file){toast('در حال بارگذاری فایل...');media_url=await upload(file);media_name=file.name;media_kind=file.type.startsWith('image/')?'image':file.type.startsWith('video/')?'video':file.type.startsWith('audio/')?'audio':'file'}
  const payload={text:text||'',media_url,media_kind,media_name};
  let result;
  if(currentChatMode==='group')result=await sb.from('chat_group_messages').insert({...payload,group_id:currentChatId,sender_id:session.user.id});
  else result=await sb.from('messages').insert({...payload,sender_id:session.user.id,recipient_id:currentChatId});
  if(result.error)throw result.error;
  $('messageText').value='';$('messageFile').value='';$('messageFileName').textContent='';
  await loadMessages();toast('پیام ارسال شد');
 }catch(e){console.error('HAZARA chat send:',e);toast('ارسال ناموفق: '+(e.message||e))}
 finally{send.disabled=false}
}
async function callSignal(signal){if(!callChannel||!callPeer)return;await callChannel.send({type:'broadcast',event:'call-signal',payload:{from:session.user.id,to:callPeer,signal}})}
async function setupCallChannel(peerId){if(callChannel&&callPeer===peerId)return callChannel;callPeer=peerId;callChannel=incomingCallChannels.get(peerId);if(!callChannel){const ids=[session.user.id,peerId].sort();callChannel=sb.channel('hazara-call-'+ids.join('-'));await new Promise((resolve,reject)=>{const timer=setTimeout(()=>reject(new Error('اتصال تماس برقرار نشد')),10000);callChannel.subscribe(status=>{if(status==='SUBSCRIBED'){clearTimeout(timer);resolve()}else if(status==='CHANNEL_ERROR'||status==='TIMED_OUT'){clearTimeout(timer);reject(new Error('سرویس تماس در دسترس نیست'))}})});incomingCallChannels.set(peerId,callChannel)}return callChannel}
async function startCall(id){if(!signed())return;try{if(!navigator.mediaDevices?.getUserMedia)throw new Error('تماس صوتی در این مرورگر پشتیبانی نمی‌شود');$('callStatus').textContent='در حال اتصال به مخاطب...';$('callPanel').classList.remove('hidden');await setupCallChannel(id);localCallStream=await navigator.mediaDevices.getUserMedia({audio:true});peerConnection=new RTCPeerConnection({iceServers:[{urls:'stun:stun.l.google.com:19302'},{urls:'stun:stun1.l.google.com:19302'}]});localCallStream.getTracks().forEach(t=>peerConnection.addTrack(t,localCallStream));peerConnection.ontrack=e=>{if(!remoteAudio){remoteAudio=new Audio();remoteAudio.autoplay=true}remoteAudio.srcObject=e.streams[0]};peerConnection.onicecandidate=e=>{if(e.candidate)callSignal({type:'ice',candidate:e.candidate.toJSON()})};peerConnection.onconnectionstatechange=()=>{$('callStatus').textContent=peerConnection?.connectionState==='connected'?'تماس برقرار است': 'وضعیت تماس: '+(peerConnection?.connectionState||'...')};const offer=await peerConnection.createOffer();await peerConnection.setLocalDescription(offer);await callSignal({type:'offer',description:peerConnection.localDescription.toJSON()});$('callStatus').textContent='در حال زنگ‌زدن...'}catch(e){finishCall(false);toast('تماس برقرار نشد: '+e.message)}}
async function acceptCall(){try{if(!incomingOffer||!callPeer)throw new Error('تماس ورودی پیدا نشد');localCallStream=await navigator.mediaDevices.getUserMedia({audio:true});peerConnection=new RTCPeerConnection({iceServers:[{urls:'stun:stun.l.google.com:19302'}]});localCallStream.getTracks().forEach(t=>peerConnection.addTrack(t,localCallStream));peerConnection.ontrack=e=>{if(!remoteAudio){remoteAudio=new Audio();remoteAudio.autoplay=true}remoteAudio.srcObject=e.streams[0]};peerConnection.onicecandidate=e=>{if(e.candidate)callSignal({type:'ice',candidate:e.candidate.toJSON()})};await peerConnection.setRemoteDescription(new RTCSessionDescription(incomingOffer));const answer=await peerConnection.createAnswer();await peerConnection.setLocalDescription(answer);await callSignal({type:'answer',description:peerConnection.localDescription.toJSON()});incomingOffer=null;$('callIncoming').classList.add('hidden');$('callStatus').textContent='تماس برقرار شد';$('callPanel').classList.remove('hidden')}catch(e){toast('پذیرفتن تماس ناموفق: '+e.message);finishCall(false)}}
async function finishCall(notify=true){if(notify)try{await callSignal({type:'hangup'})}catch(e){}if(peerConnection){peerConnection.close();peerConnection=null}if(localCallStream){localCallStream.getTracks().forEach(t=>t.stop());localCallStream=null}if(remoteAudio){remoteAudio.srcObject=null;remoteAudio=null}incomingOffer=null;$('callIncoming')?.classList.add('hidden');$('callPanel')?.classList.add('hidden');callPeer=null;callChannel=null}
async function loadNotifications(){if(!signed())return;const {data,error}=await sb.from('notifications').select('*').eq('user_id',session.user.id).order('created_at',{ascending:false}).limit(50);$('noticeList').innerHTML=error?'<div class="empty">'+esc(error.message)+'</div>':(data||[]).map(n=>'<div class="panel"><b>'+esc(n.kind)+'</b><p>'+esc(n.body)+'</p><small class="muted">'+timeAgo(n.created_at)+'</small></div>').join('')||'<div class="empty">اعلانی نداری.</div>'}
async function loadEarnings(){if(!signed())return;const [p,s]=await Promise.all([sb.from('posts').select('id,views_count').eq('user_id',session.user.id),sb.from('stories').select('id,views_count').eq('user_id',session.user.id)]);if(p.error||s.error){$('earnStats').textContent='برای آمار بازدید، مهاجرت creator_views.sql باید در Supabase اجرا شود.';return}const arr=[...(p.data||[]),...(s.data||[])];$('earnStats').innerHTML='<div class="grid2"><div class="stat-card"><b>'+arr.reduce((n,x)=>n+Number(x.views_count||0),0)+'</b><span>بازدید ثبت‌شده</span></div><div class="stat-card"><b>'+arr.length+'</b><span>محتوای منتشرشده</span></div></div><p class="muted">پرداخت نقدی و برداشت وجه هنوز فعال نیست.</p>'}
const rounds=['بامیان','هزاره','دوستی','کتاب','بهار','آسمان','دریا','خورشید','مادر','امید','دانش','خانه','گلستان','فرهنگ','کوهستان'];
function startWord(){wordRound=(wordRound+1)%rounds.length;wordAnswer=rounds[wordRound];wordLetters=wordAnswer.split('').map((v,i)=>({v,i,used:false})).sort(()=>Math.random()-.5);wordSelected=[];$('wordResult').textContent='';renderWord()}
function renderWord(){$('wordLetters').innerHTML=wordLetters.map((x,i)=>'<button class="letter '+(x.used?'used':'')+'" data-action="letter" data-index="'+i+'" '+(x.used?'disabled':'')+'>'+esc(x.v)+'</button>').join('');$('wordScore').textContent=wordScore}
function chooseLetter(i){const x=wordLetters[i];if(!x||x.used)return;x.used=true;wordSelected.push(x);const chosen=wordSelected.map(x=>x.v).join('');renderWord();if(chosen.length===wordAnswer.length){if(chosen===wordAnswer){wordScore+=10;$('wordResult').textContent='آفرین! درست گفتی 🎉';$('wordScore').textContent=wordScore}else{$('wordResult').textContent='اشتباه شد؛ دوباره تلاش کن';setTimeout(()=>{wordLetters.forEach(x=>x.used=false);wordSelected=[];renderWord()},700)}}}
document.addEventListener('click',e=>{const b=e.target.closest('[data-action]');if(!b)return;e.preventDefault();const a=b.dataset.action,id=b.dataset.id;if(a==='nav')showPage(b.dataset.page);if(a==='show-follow-list')showFollowList(b.dataset.kind);if(a==='open-chat')openChat(id);if(a==='open-space')openSpace(id);if(a==='create-space')createSpace(b.dataset.kind);if(a==='add-space-member')addSpaceMember(id);if(a==='start-call'){if(callPeer&&callPeer!==id)finishCall(false);startCall(id)}if(a==='close-story-modal')closeModal('storyModal');if(a==='add-story'){if(!signed())return;openModal('storyModal')}if(a==='view-story')viewStory(id);if(a==='close-story')$('storyViewer').classList.remove('open');if(a==='like')toggleLike(id);if(a==='comment')addComment(id);if(a==='follow')toggleFollow(id);if(a==='delete-post')deletePost(id);if(a==='edit-profile')editProfile();if(a==='change-avatar')$('avatarFile').click();if(a==='letter')chooseLetter(Number(b.dataset.index));if(a==='open-explore-post')openExplorePost(id);if(a==='share'){const p=posts.find(x=>x.id===id);if(p&&navigator.share)navigator.share({title:'هزاره‌جات',text:p.text||'یک پست در هزاره‌جات',url:location.href}).catch(()=>{});else toast('اشتراک‌گذاری در این دستگاه در دسترس نیست')}});
$('avatarFile').addEventListener('change',async e=>{const file=e.target.files?.[0];e.target.value='';if(!file)return;if(!signed())return;if(!file.type.startsWith('image/')){toast('فقط عکس انتخاب کن');return}try{toast('در حال بارگذاری عکس...');const url=await upload(file);const {data,error}=await sb.from('profiles').update({avatar_url:url}).eq('id',session.user.id).select('id,avatar_url').maybeSingle();if(error)throw error;if(!data)throw new Error('سرور اجازه تغییر عکس پروفایل را نداد (RLS)');me={...me,avatar_url:data.avatar_url};await loadAll();toast('عکس پروفایل تغییر کرد')}catch(err){toast('تغییر عکس ناموفق: '+(err.message||err))}});
$('publishPost').addEventListener('click',publishPost);$('publishStory').addEventListener('click',publishStory);$('signupBtn').addEventListener('click',signUp);$('loginBtn').addEventListener('click',signIn);$('logoutBtn').addEventListener('click',signOut);$('searchBtn').addEventListener('click',searchUsers);$('sendMessage').addEventListener('click',sendMessage);$('acceptCall').addEventListener('click',acceptCall);$('rejectCall').addEventListener('click',()=>finishCall(true));$('endCall').addEventListener('click',()=>finishCall(true));$('newWord').addEventListener('click',startWord);
$('postFile').addEventListener('change',e=>{$('postFileName').textContent=e.target.files[0]?.name||''});$('messageFile').addEventListener('change',e=>{$('messageFileName').textContent=e.target.files[0]?.name||''});$('storyFile').addEventListener('change',e=>{$('storyFileName').textContent=e.target.files[0]?.name||''});
document.querySelectorAll('.modal').forEach(m=>m.addEventListener('click',e=>{if(e.target===m)m.classList.remove('open')}));
(async()=>{startWord();renderAccount();const {data,error}=await sb.auth.getSession();if(error)console.error(error);await authChanged(data.session);sb.auth.onAuthStateChange((_event,s)=>{setTimeout(()=>authChanged(s),0)});})();
