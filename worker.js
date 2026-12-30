const raw="https://raw.githubusercontent.com/jetee01/site-ivachuk/main/pages";
const auth="https://id.twitch.tv/oauth2/", scope="user:read:moderated_channels", channel="ivachuk";
const H={"Cache-Control":"no-store","Referrer-Policy":"no-referrer","X-Content-Type-Options":"nosniff"};
const json=(x,status=200)=>Response.json(x,{status,headers:H});
function check(ok,error="Dados inválidos.",status=400){
 if(!ok)throw json({error},status);
}
const rand=()=>Array.from(crypto.getRandomValues(new Uint8Array(32)),x=>x.toString(16).padStart(2,"0")).join("");
const cookie=(k,v,t)=>"__Host-"+k+"="+v+"; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age="+t;
function go(Location,...cookies){
 const headers=new Headers({...H,Location});
 for(const c of cookies)headers.append("Set-Cookie",c);
 return new Response(null,{status:303,headers});
}
async function site(path,method){
 check(["GET","HEAD"].includes(method),"Método inválido",405);
 const types={js:"application/javascript",css:"text/css",svg:"image/svg+xml",woff2:"font/woff2",png:"image/png",jpg:"image/jpeg",webp:"image/webp",json:"application/json"};
 const page=path==="/"||path==="/index.html"?"/index.html":/^\/dashboard(\/|\.html)?$/.test(path)?"/dashboard.html":"";
 const ext=path.split(".").pop();
 const type=(path.startsWith("/_next/static/")||path==="/icon.svg")&&Object.hasOwn(types,ext)&&types[ext];
 const file=page||(type?path:"/404.html");
 const r=await fetch(raw+file,{method});
 check(r.ok,"GitHub "+r.status+" em pages"+file,502);
 let body=method==="HEAD"?null:r.body;
 if(body&&!type)body=(await r.text()).replace("<head>",'<head><script>history.scrollRestoration="manual";addEventListener("pageshow",()=>requestAnimationFrame(()=>scrollTo(0,0)))</script>');
 return new Response(body,{status:page||type?200:404,headers:{"Content-Type":type||"text/html; charset=utf-8","Cache-Control":type?"public,max-age=3600":"no-store","X-Frame-Options":"DENY","X-Content-Type-Options":"nosniff"}});
}
let app,live;
async function run(req,env){
 const {pathname:p,origin,searchParams:q}=new URL(req.url),m=req.method;
 if(!/^\/(api|auth)\//.test(p))return site(p,m);
 const get=m==="GET",now=Date.now(),day=Math.floor((now-14400000)/86400000);
 if(!get)check(req.headers.get("Origin")===origin&&req.headers.get("X-Painel")==="1","Origem inválida",403);
 const sql=(s,...a)=>a.length?env.DB.prepare(s).bind(...a):env.DB.prepare(s);
 const one=(...a)=>sql(...a).first(),all=async(...a)=>(await sql(...a).all()).results;
 const read=k=>(req.headers.get("cookie")||"").split(/;\s*/).find(x=>x.startsWith("__Host-"+k+"="))?.split("=")[1]||"";
 const sid=read("sid"),client=env.TWITCH_CLIENT_ID?.trim(),secret=env.TWITCH_CLIENT_SECRET?.trim(),redirect_uri=origin+"/auth/callback";
 async function token(fields){
  check(client&&secret,"Confira os Secrets da Twitch.",500);
  const r=await fetch(auth+"token",{method:"POST",headers:{"Content-Type":"application/x-www-form-urlencoded"},body:new URLSearchParams({client_id:client,client_secret:secret,...fields}).toString()});
  check(r.ok,"Twitch OAuth "+r.status+". Inicie outro login.",502);
  return r.json();
 }
 async function helix(path,t){
  const r=await fetch("https://api.twitch.tv/helix/"+path,{headers:{"Client-Id":client,Authorization:"Bearer "+t}});
  if(r.status===401&&app?.value===t)app=null;
  check(r.ok,"Twitch API "+r.status,502);
  return r.json();
 }
 if(p==="/auth/login"&&get){
  check(client&&secret,"Confira os Secrets da Twitch.",500);
  const state=rand();
  return go(auth+"authorize?"+new URLSearchParams({client_id:client,redirect_uri,response_type:"code",scope:q.has("followers")?scope+" moderator:read:followers":scope,state,force_verify:"true"}),cookie("state",state,600));
 }
 if(p==="/auth/callback"&&get){
  const code=q.get("code"),clear=cookie("state","",0);
  if(!code||!read("state")||read("state")!==q.get("state"))return go("/dashboard?erro=login",clear);
  const t=await token({grant_type:"authorization_code",code,redirect_uri}),id=rand(),ttl=Math.min(14400,Math.floor(t.expires_in));
  check(t.access_token&&ttl>0,"Sessão inválida.",502);
  await env.DB.batch([sql("DELETE FROM sessions WHERE expires<=? OR id=?",now,sid),sql("INSERT INTO sessions(id,token,expires) VALUES(?,?,?)",id,t.access_token,now+ttl*1000)]);
  return go("/dashboard",clear,cookie("sid",id,ttl));
 }
 if(p==="/auth/logout"&&m==="POST"){
  await sql("DELETE FROM sessions WHERE id=?",sid).run();
  const r=json({ok:true});r.headers.append("Set-Cookie",cookie("sid","",0));return r;
 }
 if(p==="/api/channel"&&get){
  if(live?.until>now)return json(live.data);
  if(!app||app.until<=now){
   const t=await token({grant_type:"client_credentials"});
   app={value:t.access_token,until:now+(t.expires_in-120)*1000};
  }
  const api=s=>helix(s,app.value);
  const [owner]=(await api("users?login="+channel)).data;
  const [stream,followers,clips]=await Promise.all([
   api("streams?user_login="+channel),
   api("channels/followers?broadcaster_id="+owner.id+"&first=1").catch(()=>null),
   api("clips?broadcaster_id="+owner.id+"&first=100&started_at="+encodeURIComponent(new Date(now-604800000).toISOString())).catch(()=>null)
  ]);
  const s=stream.data[0];
  const data={display:owner.display_name,avatar:owner.profile_image_url,live:!!s,title:s?.title||"",game:s?.game_name||"",viewers:s?.viewer_count||0,started:s?.started_at,followers:followers?.total??(await one("SELECT CAST(body AS INTEGER) n FROM design WHERE id=2"))?.n,cover:s?.game_id?"https://static-cdn.jtvnw.net/ttv-boxart/"+s.game_id+"-144x192.jpg":"",clips:clips?.data.sort((a,b)=>b.created_at.localeCompare(a.created_at)).slice(0,6).map(c=>({url:c.url,image:c.thumbnail_url,title:c.title}))};
  live={data,until:now+45000};return json(data);
 }
 if(p==="/api/commands"&&get)return json(await all("SELECT * FROM inventory WHERE state=1 ORDER BY name"));
 const b=get?{}:await req.json().catch(()=>null);
 check(b&&typeof b==="object");
 if(p==="/api/count"&&m==="POST"){
  const k=b.uid||"visit";
  check(k==="visit"||await one("SELECT id FROM latest WHERE uid=? AND state=1",k));
  await sql("INSERT INTO metrics VALUES(?,?,1) ON CONFLICT(day,k) DO UPDATE SET n=n+1",day,k).run();
  return json({ok:true});
 }
 let user=null;
 const t=sid&&(await one("SELECT token FROM sessions WHERE id=? AND expires>?",sid,now))?.token;
 if(t){
  const r=await fetch(auth+"validate",{headers:{Authorization:"OAuth "+t}});
  if(r.ok){
   const v=await r.json();
   if(v.client_id===client&&v.user_id&&v.login){
    let role=v.login===channel?"Streamer":"Visitante";
    if(role==="Visitante"&&v.scopes?.includes(scope)){
     let after="";
     do{
      const a=await helix("moderation/channels?"+new URLSearchParams({user_id:v.user_id,first:"100",...(after?{after}:{})}),t);
      if(a.data.some(x=>x.broadcaster_login===channel)){role="Moderador";break}
      after=a.pagination?.cursor;
     }while(after);
    }
    const u=(await helix("users",t).catch(()=>null))?.data[0];
    if(p==="/api/me"&&role==="Streamer"&&v.scopes?.includes("moderator:read:followers")){
     const f=await helix("channels/followers?first=1&broadcaster_id="+v.user_id,t).catch(()=>null);
     if(Number.isInteger(f?.total)){
      await sql("INSERT OR REPLACE INTO design VALUES(2,?)",String(f.total)).run();
      if(live)live.data.followers=f.total;
     }
    }
    user={login:v.login,id:v.user_id,role,display:u?.display_name||v.login,avatar:u?.profile_image_url||"",banner:u?.offline_image_url||""};
   }
  }else check(r.status===401,"Twitch indisponível.",502);
 }
 const owner=user?.id||"",admin=user&&user.role!=="Visitante";
 if(p==="/api/me"&&get){
  if(user){
   let member=await one("SELECT since FROM members WHERE owner=?",owner);
   if(!member)await sql("INSERT OR IGNORE INTO members VALUES(?,?)",owner,now).run();
   user.since=member?.since||now;
  }
  return json({user});
 }
 if(p==="/api/data"&&get){
  const tags=await all("SELECT * FROM tags ORDER BY id");
  const theme=JSON.parse((await one("SELECT body FROM design WHERE id=1"))?.body||"{}");
  const stars=user?(await all("SELECT uid FROM stars WHERE owner=?",owner)).map(x=>x.uid):[];
  const ideas=await all("SELECT id,name,detail,score,EXISTS(SELECT 1 FROM votes v WHERE v.idea=p.id AND v.owner=?) voted FROM pending p ORDER BY score DESC,id DESC LIMIT 100",owner);
  const rows=await all("SELECT * FROM inventory WHERE state>=? ORDER BY name",admin&&q.has("admin")?0:1);
  return json({tags,theme,stars,ideas,rows});
 }
 check(user,"Entre com a Twitch.",401);
 const {login,avatar}=user;
 const nameOK=n=>typeof n==="string"&&/^![\p{L}\p{N}_]{1,32}$/u.test(n);
 const text=(s,l=180)=>String(s??"").trim().slice(0,l);
 const write=async(...a)=>{
  const r=await sql(...a).run();
  check(r.meta.changes,"Registro indisponível, duplicado ou em uso. Atualize a página.",409);
  return json({ok:true});
 };
 if(p==="/api/star"&&m==="POST")return b.on?write("INSERT OR IGNORE INTO stars SELECT ?,uid FROM latest WHERE uid=? AND state=1",owner,b.uid):write("DELETE FROM stars WHERE owner=? AND uid=?",owner,b.uid);
 if(p==="/api/vote"&&m==="POST")return b.on?write("INSERT OR IGNORE INTO votes SELECT ?,id FROM pending WHERE id=?",owner,b.id):write("DELETE FROM votes WHERE owner=? AND idea=?",owner,b.id);
 if(p==="/api/ideas"&&m==="POST"){
  b.name=text(b.name,40).toLowerCase();check(nameOK(b.name)&&text(b.detail));
  return write("INSERT INTO ideas(owner,name,detail,stamp) SELECT ?,?,?,? WHERE NOT EXISTS(SELECT 1 FROM pending WHERE name=?) AND (SELECT count(*) FROM pending WHERE owner=?)<5 AND NOT EXISTS(SELECT 1 FROM latest WHERE name=? AND state>=0)",owner,b.name,text(b.detail),now,b.name,owner,b.name);
 }
 if(p==="/api/profile"&&get)return json({items:await all("SELECT * FROM timeline WHERE actor=? ORDER BY id DESC LIMIT 50",login),counts:await all("SELECT action,count(*) n FROM timeline WHERE actor=? GROUP BY action",login)});
 check(admin,"Acesso restrito à moderação.",403);
 if(p==="/api/history"&&get){
  const items=await all("SELECT * FROM timeline WHERE id<? ORDER BY id DESC LIMIT 51",Number(q.get("before"))||Number.MAX_SAFE_INTEGER);
  const stats=await one("SELECT count(CASE WHEN action='POST' THEN 1 END) added,count(CASE WHEN action='DELETE' THEN 1 END) removed FROM timeline WHERE at_ms>=?",day*86400000+14400000);
  return json({items:items.slice(0,50),more:items.length>50,stats,day,traffic:await all("SELECT day,n FROM metrics WHERE day>? AND k='visit'",day-14),mods:await all("SELECT actor,count(*) n FROM timeline GROUP BY actor ORDER BY n DESC LIMIT 8"),trash:await all("SELECT * FROM inventory WHERE state=-1 ORDER BY id DESC")});
 }
 if(p==="/api/theme"&&m==="POST"){
  check(user.role==="Streamer","Somente o streamer.",403);
  check(/^#[a-f0-9]{6}$/i.test(b.color)&&[b.logo,b.banner,b.instagram,b.youtube,b.discord].every(x=>!x||/^https:\/\//i.test(x))&&JSON.stringify(b).length<5000);
  return write("INSERT OR REPLACE INTO design VALUES(1,?)",JSON.stringify(b));
 }
 if(p==="/api/reject"&&m==="POST")return write("UPDATE ideas SET rejected=1 WHERE id=? AND id IN(SELECT id FROM pending)",b.id);
 if(p==="/api/tag"){
  if(m==="DELETE")return write("DELETE FROM tags WHERE id=? AND (SELECT COUNT(*) FROM tags)>1 AND NOT EXISTS(SELECT 1 FROM latest WHERE tag=? AND state>=0)",b.id,b.id);
  check(m==="POST"&&text(b.label,32)&&/^#[a-f0-9]{6}$/i.test(b.color)&&Number.isInteger(b.icon)&&b.icon>=0&&b.icon<12);
  return write("INSERT INTO tags(id,label,color,icon) VALUES(?,?,?,?) ON CONFLICT(id) DO UPDATE SET label=excluded.label,color=excluded.color,icon=excluded.icon",b.id||null,text(b.label,32),b.color,b.icon);
 }
 check(p==="/api/commands"&&["POST","DELETE","PATCH"].includes(m),"Rota inválida",404);
 const list=b.items||[b];
 check(Array.isArray(list)&&list.length&&list.length<=75,"Use de 1 a 75 comandos por lote.");
 const tags=await all("SELECT * FROM tags");
 const batch=[], current=await all("SELECT * FROM latest");
 for(let x of list){
  check(x&&typeof x==="object");const undo=x.undo;
  let old=m==="POST"?null:current.find(c=>c.name===(x.previous||x.name)&&c.state>=0);
  if(x.undo){
   old=current.find(c=>c.id===undo);
   check(old,"Esta alteração já foi substituída.",409);
   x=old.prev?await one("SELECT * FROM edits WHERE id=?",old.prev):{...old,state:-1};
   x={...x,category:tags.find(g=>g.id===x.tag)?.label||tags.find(g=>g.id===old.tag)?.label||tags[0].label,idea:null};
  }else if(m!=="POST")check(old&&(!x.id||x.id===old.id),"Comando alterado. Atualize.",409);
  const uid=old?.uid||rand(),name=text(x.name,40).toLowerCase(),tag=tags.find(g=>g.label===x.category||(!x.category&&g.id===old?.tag));
  check(nameOK(name)&&tag,"Verifique o nome e a categoria.");
  const value=undo?x.state:m==="DELETE"?-1:(x.state??old?.state)===0?0:1;
  const idea=x.idea||null;
  batch.push(sql("INSERT INTO edits(uid,prev,name,tag,label,description,example,state,actor,avatar,at_ms,idea) SELECT ?,?,?,?,?,?,?,?,?,?,?,? WHERE NOT EXISTS(SELECT 1 FROM latest WHERE name=? AND uid<>? AND state>=0) AND (? IS NULL OR EXISTS(SELECT 1 FROM pending WHERE id=?)) AND EXISTS(SELECT 1 FROM tags WHERE id=?)",uid,old?.id||0,name,tag.id,tag.label,text(x.description??old?.description),text(x.example??old?.example??name,100),value,login,avatar,now,idea,name,uid,idea,idea,tag.id));
 }
 const results=await env.DB.batch(batch);
 const changed=results.filter(r=>r.meta.changes).length;
 check(changed||b.items,"Nome em uso ou sugestão encerrada.",409);
 return json({changed,skipped:list.length-changed},m==="POST"?201:200);
}
export default {
 async fetch(req,env,ctx){
  try{
   if(ctx&&env.DB&&new URL(req.url).pathname==="/dashboard")ctx.waitUntil(env.DB.prepare("DELETE FROM sessions WHERE expires<=?").bind(Date.now()).run());
   return await run(req,env)
  }
  catch(e){if(e instanceof Response)return e;
   if(/unique/i.test(e.message))return json({error:"Registro duplicado ou alterado."},409);
   return json({error:"Serviço indisponível. Confira o D1 e a conexão."},503)}
 },
 async scheduled(_,env){await env.DB.prepare("DELETE FROM sessions WHERE expires<=?").bind(Date.now()).run()}
};
