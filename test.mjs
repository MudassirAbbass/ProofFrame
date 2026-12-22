import {test} from 'node:test'
import assert from 'node:assert/strict'
import {serve} from './server.mjs'
import {meta,run} from './engine.mjs'
import {csv} from './util.mjs'

test('CSV quoting and malformed input',()=>{
 assert.deepEqual(csv('a,b\r\n1,"a,b"'),[{a:'1',b:'a,b'}])
 assert.throws(()=>csv('a,b\n"no'))
})
test('HTTP, origin protection, sample, history and erasure',async t=>{
 const s=await serve(0,true)
 t.after(()=>s.close())
 const url='http://127.0.0.1:'+s.address().port
 const page=await (await fetch(url)).text()
 const token=page.match(/name="session" content="(\w+)"/)[1]
 const request=(path,method='GET',data,headers={})=>fetch(url+'/api/'+path,{method,headers:{'x-session':token,'Content-Type':'application/json',...headers},body:JSON.stringify(data)})
 assert.equal((await fetch(url+'/api/history')).status,403)
 assert.equal((await request('run','POST',{}, {origin:'http://elsewhere.test'})).status,403)
 assert.equal((await request('run','POST',null)).status,400)
 const r=await request('run','POST',sample),out=await r.json()
 assert.equal(r.status,200,out.error)
 assert.ok(out.title)
 if(meta.persist!==false){
   const rows=await(await request('history')).json()
   assert.equal(rows[0].id,out.id)
   assert.equal((await(await request('history/'+out.id)).json()).title,out.title)
   assert.equal((await request('history/'+out.id,'DELETE')).status,200)
   assert.equal((await request('history/'+out.id)).status,404)
 }else assert.deepEqual(await(await request('history')).json(),[])
})
const sample={"title":"Example / pocket-notes","read":"# Pocket notes\nRun `npm test` or `npm run build`.\nSee [Setup](docs/setup.md).\nRuns entirely offline. Starts in 5 seconds.\nRequires 100 MB of RAM.","pkg":"{\"name\":\"pocket-notes\",\"scripts\":{\"test\":\"node --test\"},\"dependencies\":{\"marked\":\"^12.0.0\"}}","paths":["README.md","package.json","test/basic.test.js","docs/setup.md"]}
test('identifies broken script, retains unverified claims',async()=>{const r=await run(sample);assert.ok(r.checks.some(x=>x.name.includes('build')&&x.status==='fail'));assert.ok(r.checks.some(x=>x.status==='unknown'))})
test('rejects arbitrary host',()=>assert.rejects(run({repo:'http://localhost'})))
// Synthetic GitHub-style ZIP containing README, npm test declaration and a JS file.
const fixture='UEsDBBQAAAAIAMakll0fuqbMDgAAAAwAAAAVAAAAc2FtcGxlLW1haW4vUkVBRE1FLm1kCyrNU8gryFUoSS0uAQBQSwMEFAAAAAgAxqSWXfLwz5swAAAANgAAABgAAABzYW1wbGUtbWFpbi9wYWNrYWdlLmpzb26rVspLzE1VslJQKk7MLchJVdIBspKLMgtKioGC1UolqcUlINm8/JRUBV1dMLe2FgBQSwMEFAAAAAgAxqSWXfUaZUgPAAAADQAAABQAAABzYW1wbGUtbWFpbi9vdGhlci5qcyvJKMovV3AtKsov0tAEAFBLAQIUABQAAAAIAMakll0fuqbMDgAAAAwAAAAVAAAAAAAAAAAAAACAAQAAAABzYW1wbGUtbWFpbi9SRUFETUUubWRQSwECFAAUAAAACADGpJZd8vDPmzAAAAA2AAAAGAAAAAAAAAAAAAAAgAFBAAAAc2FtcGxlLW1haW4vcGFja2FnZS5qc29uUEsBAhQAFAAAAAgAxqSWXfUaZUgPAAAADQAAABQAAAAAAAAAAAAAAIABpwAAAHNhbXBsZS1tYWluL290aGVyLmpzUEsFBgAAAAADAAMAywAAAOgAAAAAAA=='
test('offline repository ZIP is read without executing code',async()=>{
 const x=await run({archive:fixture})
 assert.equal(x.title,'sample-main')
 assert.equal(x.total,3)
 assert.ok(x.checks.some(c=>c.name.endsWith('test')&&c.status==='pass'))
 assert.equal(x.runtime,undefined)
})
test('archive cannot request execution, network analysis or malformed input',async()=>{
 for(const input of [{archive:fixture,docker:true},{archive:fixture,model:'test'},{archive:'YQ=='}])await assert.rejects(run(input))
})
test('catches stale lock',async()=>assert.ok((await run({...sample,lock:'{"packages":{"":{}}}'})).checks.some(x=>x.name==='Lock consistency'&&x.status==='fail')))
