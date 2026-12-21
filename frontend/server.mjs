import {createServer} from 'node:http'
import {readFile} from 'node:fs/promises'

const built=process.argv[2]==='--h5'
const port=Number(built?(process.argv[3]||8081):(process.argv[2]||8080))
if(!Number.isInteger(port)||port<1||port>65535)throw Error('端口应为 1 到 65535 的整数')
const server=createServer(async (req,res)=>{
  const path=req.url.split('?')[0]
  const html=path==='/'||(built?path==='/index.html':path==='/preview.html'||path==='/3d.html')
  const asset=built?/^\/assets\/[a-zA-Z0-9_.-]+\.(js|css)$/:/^\/(game|game3d|platform)\/[a-zA-Z0-9_-]+\.js$/
  const sound=/^\/static\/sfx\/((lion|leopard|dog)-(idle|hit|down)|street|rifle)\.mp3$/.test(path)
  if(!html&&!sound&&!asset.test(path)){
    res.writeHead(404).end()
    return
  }
  try{
    const file=path==='/'?(built?'index.html':'preview.html'):path.slice(1)
    const data=await readFile(new URL((built?'unpackage/dist/build/h5/':'')+file,import.meta.url))
    const type=sound?'audio/mpeg':html?'text/html':file.endsWith('.css')?'text/css':'text/javascript'
    res.writeHead(200,{'Content-Type':sound?type:type+'; charset=utf-8','Cache-Control':'no-store'})
    res.end(data)
  }catch{res.writeHead(404).end()}
})
server.on('error',err=>{
  console.error(err.code==='EADDRINUSE'?'端口已占用，请在仓库根目录指定其他端口，例如 node frontend/server.mjs '+(built?'--h5 ':'')+'8099':err.message)
  process.exitCode=1
})
server.listen(port,'127.0.0.1',()=>console.log('本机试玩 http://127.0.0.1:'+port+'/  按 Ctrl+C 停止'))
