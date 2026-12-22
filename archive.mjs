import {inflateRawSync} from 'node:zlib'
import {check} from './util.mjs'

// Inspect the archive in memory. Never extract files or execute repository code.
export function inspectArchive(encoded){
  check(typeof encoded==='string' && encoded.length<7300000,'Choose a ZIP under 5 MiB')
  const bytes=Buffer.from(encoded,'base64')
  const end=bytes.lastIndexOf(Buffer.from([80,75,5,6]))
  check(end>=0 && end+22<=bytes.length,'Invalid ZIP directory')
  const count=bytes.readUInt16LE(end+10)
  check(count>0 && count<=15000,'Choose a ZIP with 1 to 15,000 entries')
  const entries=[]
  let pos=bytes.readUInt32LE(end+16)
  for(let i=0;i<count;i++){
    check(pos+46<=end && bytes.readUInt32LE(pos)===0x02014b50,'Incomplete ZIP directory')
    const length=bytes.readUInt16LE(pos+28)
    check(length>0 && length<=640,'Invalid file name length')
    const path=bytes.toString('utf8',pos+46,pos+46+length)
    check(!path.startsWith('/')&&!path.includes('\\')&&!path.includes('\0')&&!path.split('/').includes('..'),'Unsafe path in ZIP')
    check(!(bytes.readUInt16LE(pos+8)&1),'Encrypted files are unsupported')
    if(!path.endsWith('/')&&!path.startsWith('__MACOSX/')){
      entries.push({path,offset:bytes.readUInt32LE(pos+42),size:bytes.readUInt32LE(pos+20),method:bytes.readUInt16LE(pos+10)})
    }
    pos+=46+length+bytes.readUInt16LE(pos+30)+bytes.readUInt16LE(pos+32)
  }
  check(entries.length>0,'No files in ZIP')
  const first=entries[0].path.split('/')[0]+'/'
  const prefix=entries.every(e=>e.path.startsWith(first))?first:''
  const map=new Map(entries.map(e=>[e.path.slice(prefix.length),e]))
  check(map.size===entries.length,'Duplicate file names in ZIP')
  function read(re){
    const key=[...map.keys()].find(p=>re.test(p))
    if(!key)return ''
    const {offset,size,method}=map.get(key)
    check(offset+30<=end&&bytes.readUInt32LE(offset)===0x04034b50,'Missing file header')
    const data=offset+30+bytes.readUInt16LE(offset+26)+bytes.readUInt16LE(offset+28)
    check(data+size<=end&&[0,8].includes(method),'Unsupported compression or broken ZIP')
    const payload=bytes.subarray(data,data+size)
    const decoded=method===8?inflateRawSync(payload,{maxOutputLength:500000}):payload
    check(decoded.length<=500000,'Evidence file over 500 kB')
    return decoded.toString('utf8').replace(/^\uFEFF/,'')
  }
  return {title:prefix?prefix.slice(0,-1):'ZIP review',paths:[...map.keys()],read:read(/^readme(?:\.md)?$/i),pkg:read(/^package\.json$/),lock:read(/^package-lock\.json$/)}
}
