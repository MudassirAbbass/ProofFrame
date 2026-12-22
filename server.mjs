import http from 'node:http'
import {readFileSync,mkdirSync} from 'node:fs'
import {DatabaseSync} from 'node:sqlite'
import {randomBytes} from 'node:crypto'
import {fileURLToPath} from 'node:url'
import {resolve} from 'node:path'
import {run,meta} from './engine.mjs'

export async function serve(port=meta.port,testing=false){
  if(!testing) mkdirSync('.data',{recursive:true})
  const db=new DatabaseSync(testing?':memory:':'.data/history.sqlite')
  db.exec('PRAGMA secure_delete=ON; CREATE TABLE IF NOT EXISTS jobs(id INTEGER PRIMARY KEY AUTOINCREMENT, stamp TEXT, title TEXT, data TEXT)')
  const secret=randomBytes(24).toString('hex')
  const files={'/':['index.html','text/html'],'/ui.js':['ui.js','text/javascript'],'/style.css':['style.css','text/css']}
  for(const name of meta.assets||[])files['/'+name]=[name,name.endsWith('.html')?'text/html':'text/javascript']
  let active=0
  const server=http.createServer(async(req,res)=>{
    const address='127.0.0.1:'+server.address().port
    const send=(v,status=200,type='application/json')=>{
      res.writeHead(status,{'Content-Type':type+'; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','Content-Security-Policy':"default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'; object-src 'none'; base-uri 'none'; form-action 'self'; img-src 'self' data: blob:"})
      res.end(type==='application/json'?JSON.stringify(v):v)
    }
    try{
      if(req.headers.host!==address||req.headers.origin&&req.headers.origin!=='http://'+address)return send({error:'Use http://'+address},403)
      const path=req.url.split('?')[0]
      if(req.method==='GET'&&Object.hasOwn(files,path)){
        const [file,mime]=files[path]
        return send(readFileSync(new URL(file,import.meta.url),'utf8').replace('__NONCE__',secret),200,mime)
      }
      if(req.headers['x-session']!==secret)return send({error:'Refresh to reconnect.'},403)
      if(req.method==='GET'&&path==='/api/history')return send(db.prepare('SELECT id,stamp,title FROM jobs ORDER BY id DESC LIMIT 60').all())
      if(/^\/api\/history\/[0-9]+$/.test(path)){
        const id=Number(path.split('/').pop())
        if(req.method==='DELETE'){db.prepare('DELETE FROM jobs WHERE id=?').run(id);return send({deleted:id})}
        if(req.method==='GET'){
          const row=db.prepare('SELECT data FROM jobs WHERE id=?').get(id)
          return row?send(JSON.parse(row.data)):send({error:'No saved record.'},404)
        }
      }
      if(req.method!=='POST'||path!=='/api/run')return send({error:'Unknown route'},404)
      if(active>=3)return send({error:'Wait for a running job.'},429)
      let n=0,blocks=[]
      for await(const b of req){if((n+=b.length)>8388608)return send({error:'Request exceeds 8 MiB'},413);blocks.push(b)}
      const input=JSON.parse(Buffer.concat(blocks).toString())
      if(!input||Array.isArray(input)||typeof input!=='object')throw Error('Expected an object.')
      active++
      try{
        const result=await run(input,{testing})
        if(result.save!==false&&input.save!==false&&meta.persist!==false){
          const data=JSON.stringify(result)
          if(data.length>4500000)throw Error('Result too large to save. Reduce your input.')
          const row=db.prepare('INSERT INTO jobs(stamp,title,data) VALUES(?,?,?)').run(new Date().toISOString(),String(result.title||meta.name).slice(0,150),data)
          result.id=row.lastInsertRowid
          db.exec('DELETE FROM jobs WHERE id NOT IN (SELECT id FROM jobs ORDER BY id DESC LIMIT 60)')
        }
        return send(result)
      }finally{active--}
    }catch(err){send({error:String(err.message).slice(0,640)},400)}
  })
  server.on('close',()=>db.close())
  await new Promise((ok,fail)=>server.once('error',fail).listen(port,'127.0.0.1',ok))
  return server
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  const server=await serve(Number(process.env.PORT||meta.port))
  console.log(meta.name+'  http://127.0.0.1:'+server.address().port+'   (Ctrl+C to stop)')
}
