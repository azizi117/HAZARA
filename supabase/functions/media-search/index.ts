const cors = {"Access-Control-Allow-Origin":"*","Access-Control-Allow-Headers":"authorization, apikey, content-type, x-client-info","Access-Control-Allow-Methods":"GET, OPTIONS","Content-Type":"application/json; charset=utf-8"};
const reply = (body: unknown, status = 200) => new Response(JSON.stringify(body), {status, headers: cors});
const hosts = ["https://inv.nadeko.net","https://invidious.nerdvpn.de","https://invidious.privacyredirect.com","https://invidious.fdn.fr"];
Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", {headers:cors});
  const u = new URL(req.url), provider = u.searchParams.get("provider"), q = (u.searchParams.get("q") || "").trim().slice(0,120);
  if (req.method !== "GET") return reply({error:"Method not allowed"},405);
  if (!["youtube","aparat"].includes(provider || "")) return reply({error:"سرویس نامعتبر است"},400);
  if (q.length < 2) return reply({error:"حداقل دو حرف وارد کن"},400);
  try {
    if (provider === "youtube") {
      let last = "سرورهای جست‌وجوی یوتیوب در دسترس نیستند";
      for (const host of hosts) {
        try {
          const r = await fetch(host + "/api/v1/search?q=" + encodeURIComponent(q) + "&type=video", {headers:{"Accept":"application/json"},signal:AbortSignal.timeout(9000)});
          if (!r.ok) { last = "HTTP " + r.status; continue; }
          const data = await r.json();
          if (!Array.isArray(data)) continue;
          const items = data.filter((v:any)=>v.videoId).slice(0,20).map((v:any)=>({provider:"youtube",id:v.videoId,title:v.title||"ویدئو",author:v.author||"",thumbnail:(v.videoThumbnails||[]).sort((a:any,b:any)=>(b.width||0)-(a.width||0))[0]?.url||"https://i.ytimg.com/vi/"+v.videoId+"/hqdefault.jpg"}));
          if (items.length) return reply({items});
          last = "نتیجه‌ای پیدا نشد";
        } catch(e) { last = String(e); }
      }
      return reply({error:last,items:[]},502);
    }
    const urls = ["https://www.aparat.com/api/fa/v1/video/video/search/text/"+encodeURIComponent(q)+"?pr=1&sort=mostview","https://www.aparat.com/api/fa/v1/video/video/search/text/"+encodeURIComponent(q)];
    let last = "آپارات پاسخ نداد";
    for (const endpoint of urls) {
      try {
        const r = await fetch(endpoint,{headers:{"Accept":"application/json","Referer":"https://www.aparat.com/"},signal:AbortSignal.timeout(9000)});
        if (!r.ok) {last="HTTP "+r.status;continue;}
        const p:any = await r.json();
        const arr = [p?.data?.videos,p?.data?.video,p?.data?.items,p?.videos,p?.items,p?.data].find(Array.isArray) || [];
        const items = arr.slice(0,20).map((raw:any)=>{const v=raw.attributes||raw;const id=v.uid||v.hash_id||v.video_hash||v.id;return id?{provider:"aparat",id:String(id),title:v.title||v.name||"ویدئو",author:v.username||v.profile?.username||"",thumbnail:v.big_poster||v.poster||v.thumbnail||v.cover||""}:null;}).filter(Boolean);
        if (items.length) return reply({items});
        last = "نتیجه‌ای پیدا نشد";
      } catch(e) {last=String(e);}
    }
    return reply({error:last,items:[]},502);
  } catch(e) { return reply({error:String(e)},500); }
});