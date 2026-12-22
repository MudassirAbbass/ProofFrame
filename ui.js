'use strict'
const $=s=>document.querySelector(s), all=s=>Array.from(document.querySelectorAll(s))
const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
const pct=n=>(100*n).toFixed(1)+'%'
function table(cols,rows){return '<div class="scroll"><table><thead><tr>'+cols.map(c=>'<th>'+esc(c)+'</th>').join('')+'</tr></thead><tbody>'+rows.map(row=>'<tr>'+row.map(c=>'<td>'+esc(c)+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>'}
function stats(pairs){return '<div class="stats">'+pairs.map(([k,v])=>'<div><small>'+esc(k)+'</small><strong>'+esc(v)+'</strong></div>').join('')+'</div>'}
function bar(label,v,note){return '<div class="bar"><span>'+esc(label)+'</span><meter min="0" max="1" value="'+Math.max(0,Math.min(1,Number(v)||0))+'"></meter><b>'+esc(note)+'</b></div>'}
function download(name,data,mime='text/plain'){
 const a=document.createElement('a'),u=URL.createObjectURL(new Blob([data],{type:mime}))
 a.href=u;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(u),2000)
}
const err=e=>{$('#error').textContent=e?.message||String(e);$('#error').scrollIntoView({block:'nearest'})}
async function api(data,path='run',method='POST'){
 const r=await fetch('/api/'+path,{method,headers:{'Content-Type':'application/json','X-Session':$('meta[name=session]').content},body:JSON.stringify(data)})
 const body=await r.json()
 if(!r.ok)throw Error(body.error||'Request failed')
 return body
}
let result
function show(body){
 result=body;$('#error').textContent='';$('#export').hidden=false
 $('#output').innerHTML='';render(body)
 $('#output').classList.remove('reveal');void $('#output').offsetWidth;$('#output').classList.add('reveal')
}
async function submit(data){
 if(document.body.classList.contains('busy'))return
 $('#error').textContent='';document.body.classList.add('busy')
 try{show(await api(data))}catch(e){err(e)}finally{document.body.classList.remove('busy')}
}
function readFile(id,target){
 $(id).onchange=async e=>{try{const f=e.target.files[0];if(!f)return;if(f.size>4000000)throw Error('Choose a smaller file');$(target).value=await f.text();$(target).dispatchEvent(new Event('input'))}catch(error){err(error)}}
}
$('#export').onclick=()=>download(document.title.split(' ')[0]+'.json',JSON.stringify(result,null,2),'application/json')
$('#close').onclick=()=>$('#drawer').close()
async function historyList(){
 const items=await api(undefined,'history','GET')
 $('#jobs').innerHTML=items.map(row=>'<article><small>'+esc(new Date(row.stamp).toLocaleString())+'</small><p>'+esc(row.title)+'</p><div class="line"><button data-open="'+row.id+'">View</button><button class="quiet" data-del="'+row.id+'">Delete</button></div></article>').join('')||'<p>No saved work yet.</p>'
 all('[data-open]').forEach(b=>b.onclick=async()=>{show(await api(undefined,'history/'+b.dataset.open,'GET'));$('#drawer').close()})
 all('[data-del]').forEach(b=>b.onclick=async()=>{if(confirm('Delete this local result?')){await api(undefined,'history/'+b.dataset.del,'DELETE');await historyList()}})
}
$('#history').onclick=async()=>{await historyList();$('#drawer').showModal()}
window.addEventListener('unhandledrejection',e=>err(e.reason))
window.addEventListener('error',e=>err(e.message))
const sample={"title":"Example / pocket-notes","read":"# Pocket notes\nRun `npm test` or `npm run build`.\nSee [Setup](docs/setup.md).\nRuns entirely offline. Starts in 5 seconds.\nRequires 100 MB of RAM.","pkg":"{\"name\":\"pocket-notes\",\"scripts\":{\"test\":\"node --test\"},\"dependencies\":{\"marked\":\"^12.0.0\"}}","paths":["README.md","package.json","test/basic.test.js","docs/setup.md"]}
let folder=[]
$('#inspect').onclick=()=>{
 const file=$('#archive').files[0]
 if(!file||file.size>5242880)return err('Select a ZIP up to 5 MiB.')
 const reader=new FileReader()
 reader.onload=()=>submit({archive:reader.result.split(',')[1]})
 reader.onerror=()=>err('Cannot read ZIP.')
 reader.readAsDataURL(file)
}
function fill(d){$('#repo').value='';$('#read').value=d.read;$('#pkg').value=d.pkg;$('#paths').value=d.paths.join('\n')}
$('#dir').onchange=async e=>{
 folder=Array.from(e.target.files).map(f=>[f.webkitRelativePath.split('/').slice(1).join('/'),f]).filter(([p])=>!/(^|\/)(?:node_modules|\.git|\.data|dist)\//.test(p))
 const read=async re=>{const f=folder.find(([p])=>re.test(p))?.[1];if(f?.size>500000)throw Error('Evidence file too big');return f?f.text():''}
 fill({paths:folder.map(f=>f[0]),read:await read(/^readme(?:\.md)?$/i),pkg:await read(/^package\.json$/)})
}
$('#audit').onclick=async()=>{
 const docker=$('#docker').checked,repo=$('#repo').value.trim()
 let files=[]
 if(docker){
   const selected=folder.filter(([p])=>/^[\w./-]+\.(?:js|mjs|cjs|json)$/.test(p)&&!p.split('/').some(x=>x.startsWith('.')))
   if(!selected.length||selected.length>250||selected.reduce((a,[p,f])=>a+f.size,0)>4000000)throw Error('Use a small local Node source folder')
   if(!confirm('Run tests from the selected trusted source folder in Docker?'))return
   files=await Promise.all(selected.map(async([p,f])=>[p,await f.text()]))
 }
 const lock=folder.find(x=>x[0]==='package-lock.json')?.[1]
 await submit({repo,read:$('#read').value,pkg:$('#pkg').value,paths:$('#paths').value.split('\n').filter(Boolean),title:folder[0]?.[1].webkitRelativePath.split('/')[0],docker,files,lock:!repo&&lock?.size<500000?await lock.text():'',model:$('#model').value.trim()})
}
function render(r){
 const count=s=>r.checks.filter(x=>x.status===s).length
 const label=count('pass')+'/'+r.checks.length+' checks passed'
 $('#output').innerHTML='<div class="line"><h2 class="grow">'+esc(r.title)+'</h2><button class="quiet" id="badge">Save SVG badge</button></div><small>'+r.total+' files · '+r.elapsed+' ms</small>'+stats([['Passed',count('pass')],['Failed',count('fail')],['Unverified',count('unknown')]])+'<div class="line" id="filters"></div><div id="list"></div>'
 for(const key of ['all','pass','fail','unknown']){
  const b=document.createElement('button');b.textContent=key==='unknown'?'unverified':key;b.className='quiet'
  b.onclick=()=>{$('#list').innerHTML=r.checks.filter(c=>key==='all'||c.status===key).map(c=>'<div class="check"><b class="'+c.status+'">'+c.status.toUpperCase()+'<br>+'+c.ms+' ms</b><div><strong>'+esc(c.name)+'</strong><p>'+esc(c.note)+'</p></div></div>').join('')||'No checks in this group.'}
  $('#filters').append(b)
 }
 $('#filters button').click()
 $('#badge').onclick=()=>download('proof.svg','<svg xmlns="http://www.w3.org/2000/svg" width="258" height="30"><rect width="258" height="30" fill="#075e66" rx="6"/><text x="11" y="20" font-family="sans-serif" font-size="14" fill="white">ProofFrame · '+label+'</text></svg>','image/svg+xml')
}
$('#demo').onclick=()=>{folder=[];$('#dir').value='';$('#docker').checked=false;fill(sample);submit({...sample,save:false})}
$('#demo').click()
