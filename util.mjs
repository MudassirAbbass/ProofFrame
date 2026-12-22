export function check(test,message){if(!test)throw Error(message)}
export function value(x,lo,hi,label='Value'){
  const n=Number(x)
  check(x!==null&&String(x).trim()!==''&&Number.isFinite(n)&&n>=lo&&n<=hi,label+' must be between '+lo+' and '+hi)
  return n
}
export function csv(input){
  const s=String(input||'').trim().replace(/^\uFEFF/,'')
  check(s.length>0&&s.length<4000000,'Provide a CSV under 4 million characters')
  const rows=[]
  let row=[],cell='',quoted=false
  for(let i=0;i<=s.length;i++){
    const c=s[i]??'\n'
    if(c==='"'){
      if(quoted&&s[i+1]==='"'){cell+='"';i++}else quoted=!quoted
    }else if(!quoted&&(c===','||c==='\n'||c==='\r')){
      row.push(cell.trim());cell=''
      check(row.length<=128,'Max 128 columns')
      if(c!==','){if(row.some(Boolean))rows.push(row);row=[];if(c==='\r'&&s[i+1]==='\n')i++}
    }else cell+=c
  }
  check(!quoted&&rows.length>1&&rows.length<=50001,'Check CSV quotes, headers and row count (1–50,000)')
  const head=rows.shift()
  check(head.every(Boolean)&&head.length===new Set(head).size,'Use distinct non-blank headers')
  return rows.map((r,i)=>{check(r.length===head.length,'Wrong column count at record '+(i+1));return Object.fromEntries(head.map((h,j)=>[h,r[j]]))})
}
export function rng(seed){
  let state=Number(seed)>>>0
  return ()=>((state=(Math.imul(state,1664525)+1013904223)>>>0)/4294967296)
}
export async function localModel(model,prompt,format){
  check(typeof model==='string'&&/^[\w./:-]{1,140}$/.test(model),'Choose an installed model name')
  const r=await fetch('http://127.0.0.1:11434/api/generate',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({model,prompt,stream:false,format,options:{temperature:0,num_predict:1024}}),signal:AbortSignal.timeout(120000)}).catch(()=>{throw Error('Local Ollama unreachable or timed out. Start Ollama and verify the model name.')})
  if(!r.ok)throw Error('Ollama could not generate a response. Check the installed model.')
  return (await r.json()).response
}
