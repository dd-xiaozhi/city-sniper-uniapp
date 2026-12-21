import {createServer} from 'node:http'
import {levels} from '../../frontend/game/model.js'
import {createMemoryService} from './node-service.mjs'

export function createApi(service=createMemoryService()){
  const metadata=levels.map(({name,seconds,targets},index)=>({index,name,seconds,count:targets.length}))
  return createServer((req,res)=>{
    function reply(status,data){
      res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'})
      res.end(JSON.stringify(data))
    }
    if(req.method!=='GET'){
      res.setHeader('Allow','GET')
      return reply(405,{error:'read only'})
    }
    switch(req.url){
      case '/health':return reply(200,{ok:true})
      case '/levels':return reply(200,metadata)
      case '/progress':return reply(200,service.progress('demo'))
      default:return reply(404,{error:'not found'})
    }
  })
}
