// Node 24. One archive and one private document per provisioned account.
import {createServer} from 'node:http'
import {DatabaseSync} from 'node:sqlite'
import {createHash,randomBytes} from 'node:crypto'
import {readFileSync} from 'node:fs'
import {chmodSync} from 'node:fs'
const socket=process.env.ATLAS_SSO_SOCKET
if(socket&&!socket.startsWith('/'))throw Error('Use an absolute SSO socket path')
const hash=x=>createHash('sha256').update(x).digest('hex')
const db=new DatabaseSync(process.env.ATLAS_DB||'/data/atlas.sqlite')
db.exec(`PRAGMA busy_timeout=5000;
CREATE TABLE IF NOT EXISTS accounts(name TEXT PRIMARY KEY, token TEXT UNIQUE);
CREATE TABLE IF NOT EXISTS docs(owner TEXT PRIMARY KEY, rev INTEGER NOT NULL, body TEXT NOT NULL);`)
const [cmd,user]=process.argv.slice(2)
if(cmd){
 if(socket)throw Error('Manage access through YunoHost permissions')
 if(!/^[a-z0-9_-]{1,40}$/.test(user||''))throw Error('Choose a lowercase account name')
 if(cmd==='issue'){
  const token=randomBytes(32).toString('hex')
  db.prepare('INSERT OR REPLACE INTO accounts VALUES(?,?)').run(user,hash(token))
  console.log(token)
 }else if(cmd==='revoke')db.prepare('DELETE FROM accounts WHERE name=?').run(user)
 else throw Error('Use issue or revoke')
 process.exit()
}
const origin=process.env.ATLAS_ORIGIN
if(!origin||new URL(origin).origin!==origin||!(origin.startsWith('https://')||/^http:\/\/(localhost|127\.0\.0\.1):\d+$/.test(origin)))throw Error('Set ATLAS_ORIGIN to the public HTTPS origin without a trailing slash')
const assets=new Map()
for(const [file,type] of Object.entries({'manifest.webmanifest':'application/manifest+json','icon192.png':'image/png','icon512.png':'image/png'}))
 assets.set('/'+file,[type,readFileSync(file)])
const page=readFileSync('SermonAtlas.html','utf8').replace('<title>',`<meta name="atlas-hosted" data-hosted content="${socket?'yunohost':'1'}"><meta name="theme-color" content="#153d36"><link data-hosted rel="manifest" href="/manifest.webmanifest"><link data-hosted rel="apple-touch-icon" href="/icon192.png"><title>`)
if(!page.includes('id=data>[]</script>'))throw Error('Deploy only an empty app')
assets.set('/',['text/html; charset=utf-8',page])
const sw='const ssoShell='+!!socket+';\n'+readFileSync('sw.js','utf8')
assets.set('/sw.js',['text/javascript',sw.replace('BUILD_ID',hash(sw+[...assets.values()].map(x=>hash(x[1])).join('')))])
const get=owner=>db.prepare('SELECT rev,body FROM docs WHERE owner=?').get(owner)||{rev:0,body:'null'}
function update(owner,doc){
 const text=JSON.stringify(doc)
 db.prepare('INSERT INTO docs VALUES(?,1,?) ON CONFLICT(owner) DO UPDATE SET rev=rev+1,body=excluded.body WHERE body<>excluded.body').run(owner,text)
}
function ensure(ok){if(!ok)throw Error('Invalid data')}
function shared(input,old){
 // Allowlist the public fields even when a client accidentally submits a whole backup.
 const ids=new Set(),files=new Map()
 const unique=id=>{ensure(typeof id==='string'&&/^[a-z0-9-]{1,64}$/i.test(id)&&!ids.has(id));ids.add(id);return id}
 ensure(input.version===1&&Array.isArray(input.sermons))
 const sermons=input.sermons.map(s=>{
  const meta={}
  for(const k of ['title','speaker','date','series','service','passage','passageMode']){
   if(s.meta[k]!==undefined){ensure(typeof s.meta[k]==='string');meta[k]=s.meta[k]}
  }
  ensure(meta.passageMode===undefined||meta.passageMode==='manual')
  ensure(Array.isArray(s.sources)&&s.sources.length)
  const sources=s.sources.map(({id,name,rows})=>{
   unique(id)
   ensure(typeof name==='string'&&/\.(txt|md|markdown|vtt)$/i.test(name)&&Array.isArray(rows)&&rows.length)
   const format=/\.vtt$/i.test(name)?/^\d+(?::\d\d){1,2}[.,]\d+$/:/^Line [1-9]\d*$/
   for(const r of rows)ensure(Array.isArray(r)&&r.length===2&&r.every(v=>typeof v==='string'&&v.trim())&&format.test(r[0]))
   const file={id,name,rows}
   files.set(id,file)
   return file
  })
  return {id:unique(s.id),meta,sources}
 })
 // No source removal or rewriting. Other users may have citations to those rows.
 for(const s of old?.sermons||[])for(const f of s.sources)ensure(JSON.stringify(files.get(f.id))===JSON.stringify(f))
 return {version:1,sermons}
}
const server=createServer(async(req,res)=>{
 res.setHeader('Cache-Control','no-store')
 res.setHeader('X-Content-Type-Options','nosniff')
 res.setHeader('Content-Security-Policy',"default-src 'self'; img-src 'self' data:; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'; object-src 'none'")
 const send=(code,value={})=>{res.writeHead(code,{'Content-Type':'application/json'});res.end(JSON.stringify(value))}
 // The SSO service listens only on a protected Unix socket. Nginx replaces
 // incoming headers with the identity supplied by SSOwat.
 const userHeader=req.headers['x-atlas-user']
 if(socket&&(!userHeader||!/^[a-zA-Z0-9_.-]{1,128}$/.test(userHeader)))return send(401)
 if(socket&&req.url==='/api/session'&&req.method==='GET')return send(200,{account:userHeader})
 if(req.method==='GET'&&assets.has(req.url)){
  const [type,data]=assets.get(req.url)
  res.writeHead(200,{'Content-Type':type,'Cache-Control':'no-cache'})
  return res.end(data)
 }
 if(req.url!=='/api/library')return send(404)
 if(req.headers.origin&&req.headers.origin!==origin)return send(403)
 const key=req.headers.authorization?.match(/^Bearer ([a-f0-9]{64})$/)?.[1]
 const account=socket?userHeader:key&&db.prepare('SELECT name FROM accounts WHERE token=?').get(hash(key))?.name
 if(!account)return send(401)
 // Refuse requests from a tab opened under a previous portal identity.
 if(socket&&req.headers['x-atlas-session']!==account)return send(403)
 const result=()=>{const a=get(''),b=get(account);return {account,revision:[a.rev,b.rev],archive:JSON.parse(a.body),personal:JSON.parse(b.body)}}
 if(req.method==='GET')return send(200,result())
 if(req.method!=='PUT'||req.headers.origin!==origin||req.headers['content-type']!=='application/json')return send(403)
 try{
  let length=0
  const chunks=[]
  for await(const chunk of req){
   length+=chunk.length
   if(length>64*1024*1024)return send(413)
   chunks.push(chunk)
  }
  const input=JSON.parse(Buffer.concat(chunks))
  db.exec('BEGIN IMMEDIATE')
  const current=result()
  if(JSON.stringify(input.revision)!==JSON.stringify(current.revision)){
   db.exec('ROLLBACK')
   return send(409)
  }
  ensure(input.personal&&typeof input.personal==='object')
  update('',shared(input.archive,current.archive))
  update(account,input.personal)
  db.exec('COMMIT')
  return send(200,{account,revision:[get('').rev,get(account).rev]})
 }catch{
  if(db.isTransaction)db.exec('ROLLBACK')
  return send(422)
 }
})
if(socket)server.listen(socket,()=>chmodSync(socket,0o660))
else server.listen(Number(process.env.PORT||8080))
