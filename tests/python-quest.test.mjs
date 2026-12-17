import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Script,createContext} from 'node:vm';
const html=readFileSync(new URL('../public/python-quest.html',import.meta.url),'utf8');
const {L,W,finalCode}=JSON.parse(html.match(/<script id="course-data" type="application\/json">([\s\S]*?)<\/script>/)[1]);
test('30 ordered instructional levels, six worlds',()=>{
 assert.equal(W.length,6);assert.equal(L.length,30);
 for(const [i,l] of L.entries()){assert.equal(l.options.length,3);assert.ok(l.why&&l.story&&l.task&&l.hint);if(i<29)assert.ok(l.cases.length);for(const c of l.cases){assert.ok(Array.isArray(c[0]));assert.equal(typeof c[1],'string');}}
});
test('scripts parse and final uses real local chat endpoint',()=>{
 for(const s of [...html.matchAll(/<script(?: [^>]*)?>([\s\S]*?)<\/script>/g)].slice(1))new Script(s[1]);
 assert.match(finalCode,/127\.0\.0\.1:11434\/api\/chat/);assert.match(finalCode,/urllib\.request\.urlopen/);assert.match(finalCode,/history\.append/);
 assert.match(html,/자기 보고/);assert.match(html,/Too many input/);
});
test('course starts in a browser-like global scope and opens a lesson',()=>{
 const data=html.match(/<script id="course-data" type="application\/json">([\s\S]*?)<\/script>/)[1];
 const script=[...html.matchAll(/<script(?: [^>]*)?>([\s\S]*?)<\/script>/g)].at(-1)[1];
 class El {
   constructor(){this.children=[];this.style={};this.textContent='';}
   append(n){this.children.push(n);}
   replaceChildren(){this.children=[];}
   setAttribute(){}
   getContext(){return {fillRect(){}};}
 }
 const els=new Map(), get=id=>{if(!els.has(id))els.set(id,new El());return els.get(id);};
 get('course-data').textContent=data;
 const sandbox={document:{getElementById:get,createElement:()=>new El()},localStorage:{getItem:()=>null,setItem(){}}};
 Object.defineProperty(sandbox,'top',{value:{},writable:false,configurable:false});
 new Script(script).runInContext(createContext(sandbox));
 const walk=n=>[n,...n.children.flatMap(walk)];
 assert.ok(walk(get('content')).some(n=>n.textContent===W[0][0]));
 const start=walk(get('content')).find(n=>n.textContent==='▶ 레벨 1 시작');
 assert.ok(start); start.onclick();
 assert.ok(walk(get('content')).some(n=>n.textContent===L[0].title));
 const next=walk(get('content')).find(n=>n.textContent==='이해했어 · 문제 풀기 →');
 next.onclick();
 assert.ok(walk(get('content')).some(n=>n.textContent===L[0].example));
});
