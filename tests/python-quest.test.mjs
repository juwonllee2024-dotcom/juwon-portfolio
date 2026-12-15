import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Script} from 'node:vm';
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