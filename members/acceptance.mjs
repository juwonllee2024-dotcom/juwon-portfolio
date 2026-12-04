import { DatabaseSync } from "node:sqlite";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { createHash, randomBytes } from "node:crypto";
const built = new URL("../member-dist/_worker.js",import.meta.url);
let runtime;
async function fixture(){
 const content=readFileSync(built,"utf8");
 runtime ||= await import("data:text/javascript;base64,"+Buffer.from(content).toString("base64"));
 const db=new DatabaseSync(":memory:");
 db.exec(readFileSync(new URL("schema.sql",import.meta.url),"utf8"));
 const wrap=s=>({bind(...args){return bound(s,args)}, ...bound(s,[])});
 const bound=(s,a)=>({first:async()=>db.prepare(s).get(...a),all:async()=>({results:db.prepare(s).all(...a)}),run:async()=>({meta:db.prepare(s).run(...a)})});
 const env={DB:{prepare:wrap,batch:async qs=>Promise.all(qs.map(q=>q.run()))}};
 const base="https://jupt-prompts.pages.dev";
 const request=(path,opts)=>runtime.default.fetch(new Request(base+path,opts),env,{waitUntil(){}});
 const form=(path,data,cookie)=>request(path,{method:"POST",headers:{Origin:base,"Content-Type":"application/x-www-form-urlencoded",...(cookie?{Cookie:cookie}:{})},body:new URLSearchParams(data)});
 return {request,form,db,env};
}
test("three sections and direct assets require login",async()=>{
 const {request}=await fixture();
 for(const path of ["/","/news","/youtube","/prompts","/index.html","/jupt-grok-prompts.txt","/images/scene-01.webp"]){
 const r=await request(path); assert.equal(r.status,303,path);assert.match(r.headers.get("location"),/^\/login/);
 }
 assert.equal((await request("/signup")).status,200);
});
test("public signup creates a session; news and prompts load; logout ends session",async()=>{
 const {request,form}=await fixture();
 const p={username:"jupt_local_test",password:"local-test-only-password",next:"/prompts"};
 const signed=await form("/signup",p);assert.equal(signed.status,200);
 const header=signed.headers.get("set-cookie"); assert.match(header,/Secure; HttpOnly; SameSite=Lax/);
 const Cookie=header.split(";")[0]; const auth={headers:{Cookie}};
 for(const path of ["/news","/prompts","/jupt-grok-prompts.txt","/images/scene-01.webp"]){const r=await request(path,auth);assert.equal(r.status,200,path);assert.match(r.headers.get("cache-control"),/no-store/);}
 const previous=globalThis.fetch;try {globalThis.fetch=async()=>new Response("",{status:503});const videos=await request("/youtube",auth);assert.equal(videos.status,200);assert.match(await videos.text(),/youtube\.com/);} finally {globalThis.fetch=previous;}
 assert.equal((await form("/logout",{},Cookie)).status,303);
 assert.equal((await request("/news",auth)).status,303);
 const signedAgain=await form("/login",p); assert.equal(signedAgain.status,303);
 assert.equal(signedAgain.headers.get("location"),"/prompts");
});
test("only the Dots credential can publish and one issue is stored per date", async () => {
 const {request, form, db}=await fixture();
 const token=randomBytes(32).toString("base64url");
 db.prepare("INSERT INTO publishing(name,digest) VALUES('dots',?)").run(createHash("sha256").update(token).digest("hex"));
 const article={date:"2000-01-01",title:"오늘의 게시글",body:"<b>본문</b>",url:"https://example.org/news"};
 const publish=(path,data,secret)=>request(path,{
  method:"POST",headers:{"Content-Type":"application/json",...(secret?{Authorization:"Bearer "+secret}:{})},
  body:JSON.stringify(data)
 });
 assert.equal((await publish("/api/dots/news",article)).status,401);
 assert.equal((await publish("/api/dots/news?validate=1",article,token)).status,200);
 assert.equal(db.prepare("SELECT count(*) AS count FROM news").get().count,0);
 assert.equal((await publish("/api/dots/news",article,token)).status,200);
 assert.equal((await publish("/api/dots/news",{...article,title:"수정한 뉴스"},token)).status,200);
 assert.equal((await publish("/api/dots/news",{...article,date:"2099-01-01",title:"예약한 뉴스"},token)).status,200);
 const signup=await form("/signup",{username:"news_reader",password:"fixture-password-long"});
 const Cookie=signup.headers.get("set-cookie").split(";")[0];
 const issue=await (await request("/news",{headers:{Cookie}})).text();
 assert.match(issue,/수정한 뉴스/);
 assert.match(issue,/&lt;b&gt;본문&lt;\/b&gt;/);
 assert.doesNotMatch(issue,/오늘의 게시글|예약한 뉴스/);
 const realFetch=globalThis.fetch;
 try {
  globalThis.fetch=async()=>new Response("",{status:503});
  const gallery=await (await request("/youtube",{headers:{Cookie}})).text();
  assert.match(gallery,/최근 영상/);
  assert.match(gallery,/youtube\.com\/watch\?v=/);
  assert.match(gallery,/youtube\.com\/playlist\?list=/);
 } finally { globalThis.fetch=realFetch; }
});
test("a recovery code rotates credentials and revokes old sessions", async () => {
 const {request, form}=await fixture();
 const member={username:"recover_reader",password:"fixture-password-long"};
 const signup=await form("/signup",member);
 const code=(await signup.text()).match(/<code class="key">([\da-f]{40})<\/code>/)[1];
 const before=signup.headers.get("set-cookie").split(";")[0];
 const rejected=await form("/recover",{...member,code:"wrong"});
 assert.equal(rejected.status,401);
 const reset=await form("/recover",{...member,code,password:"fresh-fixture-password"});
 assert.equal(reset.status,200);
 assert.equal((await request("/news",{headers:{Cookie:before}})).status,303);
 assert.equal((await form("/login",member)).status,401);
 assert.equal((await form("/login",{...member,password:"fresh-fixture-password"})).status,303);
});
test("the guest sees a direct heading and an explicit signup link",async()=>{
 const {request}=await fixture();
 const html=await (await request("/login")).text();
 assert.match(html,/<h1>로그인<\/h1>/);
 assert.match(html,/href="\/signup[^"]*">회원가입<\/a>/);
 assert.doesNotMatch(html,/Google로 계속하기/);
});
test("Google sign-in starts only when configured, pins the callback, and uses browser-bound state and PKCE",async()=>{
 const {request,env}=await fixture();
 const absent=await request("/auth/google"); assert.equal(absent.status,503);
 Object.assign(env,{GOOGLE_CLIENT_ID:"test.apps.googleusercontent.com",GOOGLE_CLIENT_SECRET:"test-only",GOOGLE_REDIRECT_URI:"https://jupt-prompts.pages.dev/auth/google/callback"});
 const start=await request("/auth/google?next=/prompts");
 assert.equal(start.status,303);
 const url=new URL(start.headers.get("location"));
 assert.equal(url.origin,"https://accounts.google.com");
 assert.equal(url.searchParams.get("scope"),"openid");
 assert.equal(url.searchParams.get("code_challenge_method"),"S256");
 const cookie=start.headers.get("set-cookie").split(";")[0];
 assert.equal((await request("/auth/google/callback?code=fake&state=missing",{headers:{Cookie:cookie}})).status,400);
 const previous=globalThis.fetch;
 try {
  globalThis.fetch=async (url,opts)=>{
   if(url==="https://oauth2.googleapis.com/token"){
    assert.ok(opts.body.get("code_verifier")); return Response.json({access_token:"local-fixture"});
   }
   assert.equal(url,"https://openidconnect.googleapis.com/v1/userinfo");
   return Response.json({sub:"synthetic-google-user"});
  };
  const path="/auth/google/callback?code=fake&state="+url.searchParams.get("state");
  const once=await request(path,{headers:{Cookie:cookie}});
  assert.equal(once.status,303); assert.equal(once.headers.get("location"),"/prompts");
  const session=once.headers.getSetCookie().find(c=>c.startsWith("__Host-jupt=")).split(";")[0];
  assert.equal((await request("/prompts",{headers:{Cookie:session}})).status,200);
  const fresh=await request("/auth/google");const f=new URL(fresh.headers.get("location"));
  const again=await request("/auth/google/callback?code=fake&state="+f.searchParams.get("state"),{headers:{Cookie:fresh.headers.get("set-cookie").split(";")[0]}});
  assert.equal(again.status,303);
  assert.equal(env.DB.prepare && (await env.DB.prepare("SELECT count(*) AS n FROM members").first()).n,1);
 } finally {globalThis.fetch=previous;}
});
