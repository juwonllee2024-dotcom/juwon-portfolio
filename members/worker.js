const {channel, channelId, recent, playlists} = YOUTUBE;
const enc=new TextEncoder();
const hex=bytes=>Array.from(new Uint8Array(bytes),v=>v.toString(16).padStart(2,'0')).join('');
const random=size=>hex(crypto.getRandomValues(new Uint8Array(size)));
const digest=async text=>hex(await crypto.subtle.digest('SHA-256',enc.encode(text)));
const now=()=>Math.floor(Date.now()/1000);
const newsCalendar = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'America/Vancouver', year: 'numeric', month: '2-digit', day: '2-digit',
});
function newsDate() {
  const parts = Object.fromEntries(newsCalendar.formatToParts(new Date()).map(({type, value}) => [type, value]));
  return `${parts.year}-${parts.month}-${parts.day}`;
}
const esc=value=>String(value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
async function verifyKey(password,salt){
  const key=await crypto.subtle.importKey('raw',enc.encode(password),'PBKDF2',false,['deriveBits']);
  return hex(await crypto.subtle.deriveBits({name:'PBKDF2',salt:enc.encode(salt),iterations:100000,hash:'SHA-256'},key,256));
}
function same(a,b){
  if(a.length!==b.length)return false;
  let d=0;
  for(let i=0;i<a.length;i++)d|=a.charCodeAt(i)^b.charCodeAt(i);
  return d===0;
}
const safeHeaders={'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'same-origin','X-Frame-Options':'DENY','X-Robots-Tag':'noindex, noarchive','Content-Security-Policy':"default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' https://i.ytimg.com; frame-ancestors 'none'; base-uri 'none'; form-action 'self'"};
function reply(body,type='text/html; charset=utf-8',status=200,extra={}){
  return new Response(body,{status,headers:{...safeHeaders,'Content-Type':type,...extra}});
}
const json=(v,status)=>reply(JSON.stringify(v),'application/json; charset=utf-8',status);
const redirect=(path,extra={})=>reply(null,'text/plain',303,{Location:path,...extra});
const cookie=(value,age)=>'__Host-jupt='+value+'; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age='+age;
const allowedNext=new Set(['/news','/youtube','/prompts','/jupt-grok-prompts.txt',...Object.keys(FILES).filter(p=>p.startsWith('/images/'))]);
const nextPath=value=>allowedNext.has(value)?value:'/news';
function header(active,member){
  const links=[['/news','오늘의 뉴스'],['/youtube','내 유튜브'],['/prompts','프롬프트']];
  return '<header><div class="wrap member-head"><a class="brand" href="/">JUPT<span>모두를 위한 AI</span></a>'+(member?'<nav aria-label="회원 메뉴">'+links.map(([p,t])=>'<a '+(p===active?'aria-current="page" ':'')+'href="'+p+'">'+t+'</a>').join('')+'</nav><form method="post" action="/logout"><button class="signout">로그아웃</button></form>':'')+'</div></header>';
}
function page(title,content,path='',member=false){
  return '<!doctype html><html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>'+esc(title)+' · JUPT</title><link rel="stylesheet" href="/style.css"><link rel="stylesheet" href="/member.css"></head><body>'+header(path,member)+content+'<footer><div class="wrap bar"><b>JUPT</b></div></footer></body></html>';
}
const names={login:'로그인',signup:'회원가입',recover:'비밀번호 재설정'};
function authPage(mode,next,message='',allowGoogle=false){
  const isNew=mode!=='login';
  const link=m=>'/'+m+'?next='+encodeURIComponent(next);
  const googleOption=allowGoogle&&mode!=='recover'
    ? '<div class="google-option"><a class="google-entry" href="/auth/google?next='+encodeURIComponent(next)+'">Google로 계속하기</a></div>'
    : '';
  const resetHelp=mode==='recover'?'<p>가입할 때 저장한 복구 코드를 입력하세요.</p>':'';
  const form='<h1>'+names[mode]+'</h1>'+resetHelp+(message?'<p role="alert" class="notice">'+esc(message)+'</p>':'')+googleOption+'<form method="post" action="/'+mode+'"><input type="hidden" name="next" value="'+esc(next)+'"><label>아이디<input name="username" autocomplete="username" minlength="3" maxlength="40" required '+(mode==='signup'?'placeholder="영문·숫자·밑줄 3자 이상"':'')+'></label>'+(mode==='recover'?'<label>복구 코드<input name="code" required maxlength="40" autocomplete="off"></label>':'')+'<label>'+(mode==='recover'?'새 비밀번호':'비밀번호')+'<input name="password" type="password" autocomplete="'+(isNew?'new-password':'current-password')+'" '+(isNew?'minlength="12" placeholder="12자 이상"':'')+' maxlength="128" required></label><button class="primary">'+names[mode]+'</button></form><div class="account-links">'+Object.keys(names).filter(m=>m!==mode).map(m=>'<a href="'+link(m)+'">'+names[m]+'</a>').join('')+'</div>';
  const context = mode==='login'
    ? '<p class="gate-context">오늘의 뉴스, 내 유튜브, 프롬프트를 보려면 로그인하세요.</p>'
    : '';
  return page(names[mode],'<main class="wrap gate"><section class="panel">'+context+form+'</section></main>');
}
function recoveryPage(code,next){
  return page('복구 코드','<main class="wrap desk"><section class="panel"><h1>복구 코드를 보관하세요</h1><p>비밀번호를 잊으면 이 코드로 재설정할 수 있습니다. 지금 비밀번호 관리자에 저장하세요.</p><code class="key">'+code+'</code><a class="primary" href="'+esc(next)+'">회원 자료실 열기</a></section></main>');
}
const sessId=req=>(req.headers.get('Cookie')||'').match(/(?:^|;\s*)__Host-jupt=([0-9a-f]{64})(?:;|$)/)?.[1];
async function signedIn(req,db){
  const id=sessId(req);
  if(!id)return null;
  return db.prepare('SELECT member FROM sessions WHERE hash=? AND expires>?').bind(await digest(id),now()).first();
}
async function limited(db,ip,mode){
  const slot=Math.floor(now()/600);
  const id=await digest(mode+'|'+slot+'|'+ip);
  const r=await db.prepare('INSERT INTO attempts(id,count,expires) VALUES (?,1,?) ON CONFLICT(id) DO UPDATE SET count=count+1 RETURNING count').bind(id,(slot+1)*600).first();
  return r.count>(mode==='signup'?10:45);
}
async function readText(req, limit) {
  if (Number(req.headers.get('content-length')) > limit) throw new RangeError('Request is too large');
  if (!req.body) return '';
  const decoder = new TextDecoder();
  const reader = req.body.getReader();
  let total = 0;
  let text = '';
  for (;;) {
    const {done, value} = await reader.read();
    if (done) return text + decoder.decode();
    total += value.byteLength;
    if (total > limit) {
      await reader.cancel();
      throw new RangeError('Request is too large');
    }
    text += decoder.decode(value, {stream: true});
  }
}
async function auth(req,env,mode,ctx){
  if(!req.headers.get('content-type')?.startsWith('application/x-www-form-urlencoded'))return reply('요청 형식을 확인하세요.','text/plain; charset=utf-8',400);
  let body;
  try { body = await readText(req, 4096); }
  catch { return reply(null,'text/plain',413); }
  const form=new URLSearchParams(body);
  const username=(form.get('username')||'').trim().toLowerCase(),password=form.get('password')||'',next=nextPath(form.get('next'));
  const err=(msg,status=400)=>reply(authPage(mode,next,msg,Boolean(googleConfig(env,new URL(req.url).origin))),'text/html; charset=utf-8',status);
  const db=env.DB;
  if(await limited(db,req.headers.get('CF-Connecting-IP')||'local',mode))return err('시도가 많습니다. 10분 뒤 다시 시도하세요.',429);
  if(!/^[a-z0-9_]{3,40}$/.test(username)||password.length>128||!password.length)return err('아이디와 비밀번호 형식을 확인하세요.');
  if(mode!=='login'&&password.length<12)return err('새 비밀번호는 12자 이상이어야 합니다.');
  const user=await db.prepare('SELECT * FROM members WHERE username=?').bind(username).first();
  let code='';
  const token=random(32),hash=await digest(token),expiry=now()+7*86400;
  if(mode==='signup'){
    const salt=random(16);code=random(20);
    const [added]=await db.batch([
      db.prepare('INSERT INTO members(username,salt,verifier,recovery) VALUES(?,?,?,?) ON CONFLICT(username) DO NOTHING').bind(username,salt,await verifyKey(password,salt),await digest(code)),
      db.prepare('INSERT INTO sessions(hash,member,expires) SELECT ?,id,? FROM members WHERE username=? AND salt=?').bind(hash,expiry,username,salt)
    ]);
    if(!added.meta.changes)return err('이 아이디는 이미 사용 중입니다.',409);
  }else if(mode==='recover'){
    const previous=await digest(form.get('code')||'');
    if(!user||!same(user.recovery,previous))return err('아이디와 복구 코드를 확인하세요.',401);
    code=random(20);const salt=random(16),recovery=await digest(code);
    const updated=await db.batch([
      db.prepare('UPDATE members SET salt=?,verifier=?,recovery=? WHERE id=? AND recovery=?').bind(salt,await verifyKey(password,salt),recovery,user.id,previous),
      db.prepare('DELETE FROM sessions WHERE member=? AND EXISTS(SELECT 1 FROM members WHERE id=? AND recovery=?)').bind(user.id,user.id,recovery),
      db.prepare('INSERT INTO sessions(hash,member,expires) SELECT ?,id,? FROM members WHERE id=? AND recovery=?').bind(hash,expiry,user.id,recovery)
    ]);
    if(!updated[0].meta.changes)return err('복구 코드를 다시 확인하세요.',401);
  }else{
    const actual=await verifyKey(password,user?.salt||'00000000000000000000000000000000');
    if(!user||!same(actual,user.verifier))return err('아이디 또는 비밀번호를 확인하세요.',401);
    const session=await db.prepare('INSERT INTO sessions(hash,member,expires) SELECT ?,id,? FROM members WHERE id=? AND verifier=?').bind(hash,expiry,user.id,user.verifier).run();
    if(!session.meta.changes)return err('아이디 또는 비밀번호를 확인하세요.',401);
  }
  ctx.waitUntil(db.batch([db.prepare('DELETE FROM attempts WHERE expires<?').bind(now()),db.prepare('DELETE FROM sessions WHERE expires<?').bind(now())]));
  const h={'Set-Cookie':cookie(token,7*86400)};
  return code?reply(recoveryPage(code,next),'text/html; charset=utf-8',200,h):redirect(next,h);
}
async function publish(req,db){
  const secret=(req.headers.get('Authorization')||'').match(/^Bearer ([A-Za-z0-9_-]{32,128})$/)?.[1];
  const saved=secret&&await db.prepare("SELECT digest FROM publishing WHERE name='dots'").first();
  if(!saved||!same(await digest(secret),saved.digest))return json({error:'Unauthorized'},401);
  if(!req.headers.get('content-type')?.startsWith('application/json'))return json({error:'Use application/json'},415);
  let item;
  try { item = JSON.parse(await readText(req, 80000)); }
  catch (error) { return error instanceof RangeError ? json({error:'Too large'},413) : json({error:'Invalid JSON'},400); }
  const {date,title,body,url=''}=item||{};
  if(typeof date!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(date)||isNaN(Date.parse(date))||new Date(date).toISOString().slice(0,10)!==date||typeof title!=='string'||!title.trim()||title.length>160||typeof body!=='string'||!body.trim()||body.length>18000||typeof url!=='string'||url.length>2000)return json({error:'Invalid date, title, body or url'},400);
  if(url){try{if(new URL(url).protocol!=='https:')throw Error();}catch{return json({error:'Use an HTTPS source URL'},400);}}
  const scheduled = date > newsDate();
  if (new URL(req.url).searchParams.get('validate') === '1') return json({date, scheduled, valid:true},200);
  await db.prepare('INSERT INTO news(day,title,body,url) VALUES(?,?,?,?) ON CONFLICT(day) DO UPDATE SET title=excluded.title, body=excluded.body, url=excluded.url').bind(date,title.trim(),body.trim(),url).run();
  return json({date,scheduled},200);
}
function desk(p,title,body){return page(title,'<main class="paper"><div class="wrap desk"><h1>'+title+'</h1>'+body+'</div></main>',p,true);}
async function news(db){
  const today=newsDate();
  const rows=(await db.prepare('SELECT * FROM news WHERE day<=? ORDER BY day DESC LIMIT 30').bind(today).all()).results;
  let body='<p class="lead">Dots 데일리 뉴스 · 밴쿠버 날짜 기준</p>';
  if(rows[0]?.day!==today)body+='<p class="issue">오늘 뉴스는 아직 발행되지 않았습니다.</p>';
  return desk('/news','오늘의 뉴스',body+rows.map(x=>'<article class="issue"><time datetime="'+x.day+'">'+x.day+'</time><h2>'+esc(x.title)+'</h2><p>'+esc(x.body)+'</p>'+(x.url?'<a href="'+esc(x.url)+'">출처 보기</a>':'')+'</article>').join(''));
}
function unescapeXml(value) {
  const named = {amp: '&', lt: '<', gt: '>', quot: '"', apos: "'"};
  return value.replace(/&(amp|lt|gt|quot|apos|#\d+|#x[\da-f]+);/gi, (entity, key) => {
    if (key[0] !== '#') return named[key] ?? entity;
    const point = key[1].toLowerCase() === 'x' ? parseInt(key.slice(2), 16) : Number(key.slice(1));
    return point >= 0 && point <= 0x10ffff ? String.fromCodePoint(point) : entity;
  });
}
async function recentVideos(){
  try{
    const r=await fetch('https://www.youtube.com/feeds/videos.xml?channel_id='+channelId,{cf:{cacheTtl:1800,cacheEverything:true},signal:AbortSignal.timeout(3500)});
    if(r.ok){
      const xml=await r.text(),items=[];
      for(const m of xml.matchAll(/<entry>([\s\S]*?)<\/entry>/g)){
        const id=m[1].match(/<yt:videoId>([\w-]{11})<\/yt:videoId>/)?.[1],title=m[1].match(/<title>([\s\S]*?)<\/title>/)?.[1],date=m[1].match(/<published>(\d{4}-\d\d-\d\d)/)?.[1];
        if(id&&title&&date)items.push({id,title:unescapeXml(title),date});
      }
      if(items.length)return items;
    }
  }catch{}
  return recent;
}
function videoCard(url, title, cover, detail) {
  const thumbnail = cover
    ? `<img loading="lazy" decoding="async" alt="" src="https://i.ytimg.com/vi/${esc(cover)}/hqdefault.jpg">`
    : '<span class="video-placeholder" aria-hidden="true"></span>';
  return `<a class="videoitem" href="${esc(url)}">${thumbnail}${detail}<strong>${esc(title)}</strong></a>`;
}
async function videos(){
  const list = await recentVideos();
  const nav = `<div class="subnav"><a href="${channel}">주피티 채널</a><a href="${channel}/videos">전체 영상</a><a href="${channel}/shorts">쇼츠</a><a href="${channel}/playlists">전체 재생목록</a></div>`;
  const videoCards = list.map(v => videoCard(
    'https://www.youtube.com/watch?v='+v.id, v.title, v.id,
    '<time datetime="'+esc(v.date)+'">'+esc(v.date)+'</time>',
  )).join('');
  const playlistCards = playlists.map(p => videoCard(
    'https://www.youtube.com/playlist?list='+p.id, p.title, p.cover, '',
  )).join('');
  return desk('/youtube','내 유튜브',nav+
    '<section class="video-section"><h2>최근 영상</h2><div class="grid-videos">'+videoCards+'</div></section>'+
    (playlistCards?'<section class="video-section"><h2>재생목록</h2><div class="grid-videos">'+playlistCards+'</div></section>':''));
}
const googleCallback='/auth/google/callback';
const oauthCookie=(value,age)=>'__Host-jupt-oauth='+value+'; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age='+age;
function googleConfig(env,origin){
  const redirect=env.GOOGLE_REDIRECT_URI;
  if(!env.GOOGLE_CLIENT_ID?.endsWith('.apps.googleusercontent.com')||!env.GOOGLE_CLIENT_SECRET||redirect!==origin+googleCallback)return null;
  const u=new URL(origin);
  if(u.protocol!=='https:' && !(u.protocol==='http:'&&['localhost','127.0.0.1'].includes(u.hostname)))return null;
  return {id:env.GOOGLE_CLIENT_ID,secret:env.GOOGLE_CLIENT_SECRET,redirect};
}
function googleError(message,status=400){
  return reply(page('Google 로그인','<main class="wrap gate"><section class="panel"><h1>Google 로그인</h1><p role="alert">'+esc(message)+'</p><a href="/login">로그인 화면으로</a></section></main>'),'text/html; charset=utf-8',status,{'Set-Cookie':oauthCookie('',0),'Referrer-Policy':'no-referrer'});
}
async function googleStart(url,cfg){
  if(!cfg)return googleError('Google 계정 연결을 준비 중이에요. 지금은 아이디로 가입하거나 로그인할 수 있어요.',503);
  const state=random(32),verifier=random(48);
  const hashBytes=new Uint8Array(await crypto.subtle.digest('SHA-256',enc.encode(verifier)));
  const challenge=btoa(String.fromCharCode(...hashBytes)).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'');
  const destination=new URL('https://accounts.google.com/o/oauth2/v2/auth');
  destination.search=new URLSearchParams({client_id:cfg.id,redirect_uri:cfg.redirect,response_type:'code',scope:'openid',state,code_challenge:challenge,code_challenge_method:'S256'});
  const next=nextPath(url.searchParams.get('next'));
  const value=state+'.'+verifier+'.'+String(now()+600)+'.'+encodeURIComponent(next);
  return redirect(destination.href,{'Set-Cookie':oauthCookie(value,600),'Referrer-Policy':'no-referrer'});
}
async function googleFinish(req,url,env,cfg){
  if(!cfg)return googleError('Google 계정 연결을 준비 중이에요.',503);
  const attempt=(req.headers.get('Cookie')||'').match(/(?:^|;\s*)__Host-jupt-oauth=([0-9a-f]{64})\.([0-9a-f]{96})\.(\d{10})\.([^;]+)(?:;|$)/);
  const state=url.searchParams.get('state')||'';
  if(!attempt||!same(attempt[1],state)||Number(attempt[3])<now())return googleError('로그인이 만료됐어요. 다시 시작해 주세요.');
  if(url.searchParams.has('error'))return googleError('Google 로그인을 완료하지 않았어요. 다시 시도할 수 있어요.');
  const code=url.searchParams.get('code');
  if(!code||code.length>2048)return googleError('Google 로그인 응답이 없어요.');
  try {
    const exchanged=await fetch('https://oauth2.googleapis.com/token',{method:'POST',body:new URLSearchParams({grant_type:'authorization_code',code,client_id:cfg.id,client_secret:cfg.secret,redirect_uri:cfg.redirect,code_verifier:attempt[2]}),redirect:'error',signal:AbortSignal.timeout(8000)});
    if(!exchanged.ok)return googleError('Google 로그인을 완료하지 못했어요. 다시 시작해 주세요.',502);
    const {access_token}=await exchanged.json();
    if(typeof access_token!=='string'||!access_token)return googleError('Google 로그인 응답을 확인하지 못했어요.',502);
    const profile=await fetch('https://openidconnect.googleapis.com/v1/userinfo',{headers:{Authorization:'Bearer '+access_token},redirect:'error',signal:AbortSignal.timeout(8000)});
    if(!profile.ok)return googleError('Google 계정을 확인하지 못했어요.',502);
    const {sub}=await profile.json();
    if(typeof sub!=='string'||!/^[A-Za-z0-9._-]{1,255}$/.test(sub))return googleError('Google 계정을 확인하지 못했어요.',502);
    const name='google:'+await digest(sub);
    await env.DB.prepare('INSERT INTO members(username,salt,verifier,recovery) VALUES(?,?,?,?) ON CONFLICT(username) DO NOTHING').bind(name,random(16),random(32),random(32)).run();
    const member=await env.DB.prepare('SELECT id FROM members WHERE username=?').bind(name).first();
    const token=random(32),ttl=7*86400;
    await env.DB.prepare('INSERT INTO sessions(hash,member,expires) VALUES(?,?,?)').bind(await digest(token),member.id,now()+ttl).run();
    const response=redirect(nextPath(decodeURIComponent(attempt[4])),{'Referrer-Policy':'no-referrer'});
    response.headers.append('Set-Cookie',cookie(token,ttl));
    response.headers.append('Set-Cookie',oauthCookie('',0));
    return response;
  } catch {
    return googleError('Google 로그인을 끝내지 못했어요. 잠시 후 다시 시도해 주세요.',502);
  }
}

export default {async fetch(req,env,ctx){
  const url=new URL(req.url),p=url.pathname,method=req.method;
  const google=googleConfig(env,url.origin);
  if(p==='/auth/google'||p===googleCallback){
    if(method!=='GET')return reply(null,'text/plain',405);
    return p===googleCallback?googleFinish(req,url,env,google):googleStart(url,google);
  }
  if(p==='/api/dots/news')return method==='POST'?publish(req,env.DB):json({error:'POST required'},405);
  if(method==='POST'){
    if(req.headers.get('Origin')!==url.origin)return reply(null,'text/plain',403);
    if(p==='/logout'){
      const id=sessId(req);if(id)await env.DB.prepare('DELETE FROM sessions WHERE hash=?').bind(await digest(id)).run();
      return redirect('/login',{'Set-Cookie':cookie('',0)});
    }
    if(Object.hasOwn(names,p.slice(1)))return auth(req,env,p.slice(1),ctx);
    return reply(null,'text/plain',404);
  }
  if(!['GET','HEAD'].includes(method))return reply(null,'text/plain',405);
  if(p==='/style.css'||p==='/member.css')return reply(FILES[p].text,'text/css; charset=utf-8');
  if(Object.hasOwn(names,p.slice(1)))return reply(authPage(p.slice(1),nextPath(url.searchParams.get('next')),'',Boolean(google)));
  if(p==='/prompts/')return redirect('/prompts');
  if(!await signedIn(req,env.DB))return redirect('/login?next='+encodeURIComponent(nextPath(p)));
  if(p==='/'||p==='/index.html')return redirect('/news');
  if(p==='/news')return reply(await news(env.DB));
  if(p==='/youtube')return reply(await videos());
  if(p==='/prompts'){
    const html=FILES['/index.html'].text
      .replace('<html lang="ko">','<html lang="ko" class="prompt-edition">')
      .replace('<script src="library.js"','<link rel="stylesheet" href="/member.css"><script src="/library.js"')
      .replace(/<header>[\s\S]*?<\/header>/,header('/prompts',true))
      .replace('JUPT 프롬프트 자료실</p>','Grok 제작 노트</p>')
      .replaceAll('src="images/','src="/images/')
      .replaceAll('href="images/','href="/images/')
      .replace('href="jupt-grok-prompts.txt"','href="/jupt-grok-prompts.txt"')
      .replace('href="style.css"','href="/style.css"');
    return reply(html);
  }
  const asset=Object.hasOwn(FILES,p)&&FILES[p];
  if(!asset)return reply('페이지를 찾을 수 없습니다.','text/plain; charset=utf-8',404);
  const headers = p === '/jupt-grok-prompts.txt' ? {'Content-Disposition':'attachment; filename="jupt-grok-prompts.txt"'} : {};
  return reply(method === 'HEAD' ? null : asset.b64?Uint8Array.from(atob(asset.b64),c=>c.charCodeAt(0)):asset.text,asset.type,200,headers);
}};
