import assert from 'node:assert/strict'
import {levels} from '../../frontend/game/levels.js'

export const catalog=levels.map(({name,seconds,targets,par,accuracy,reward},index)=>
  ({index,name,seconds,count:targets.length,par,accuracy,reward}))

export async function checkHTTP(base){
  const meta=catalog.map(({index,name,seconds,count})=>({index,name,seconds,count}))
  const initial={version:1,unlocked:0,coins:0,best:levels.map(()=>0)}
  const cases=[
    ['GET','/health',200,{ok:true}],['GET','/levels',200,meta],
    ...['/missing','/levels/','/health?x=1','/progress?q=1','/%68ealth'].map(path=>['GET',path,404,{error:'not found'}]),
    ...['/progress','/ads/reward','/settle'].map(path=>['POST',path,405,{error:'read only'}]),
    ['HEAD','/health',405,null],['PUT','/levels',405,{error:'read only'}],
    ['GET','/progress',200,initial]
  ]
  for(const [method,path,status,body] of cases){
    const res=await fetch(base+path,{method})
    assert.equal(res.status,status,method+' '+path)
    assert.equal(res.headers.get('content-type'),'application/json; charset=utf-8')
    assert.equal(res.headers.get('cache-control'),'no-store')
    assert.equal(res.headers.get('allow'),status===405?'GET':null)
    if(method==='HEAD')assert.equal(await res.text(),'')
    else assert.deepEqual(await res.json(),body)
  }
}

export function wins(){
  const rows=[]
  const best=levels.map(()=>0)
  let coins=0
  for(const {index,seconds,count,par,accuracy,reward} of catalog){
    const limit=Math.floor(count/accuracy)
    for(const [elapsedMs,shots,stars] of [
      [par*1000+1,limit+1,1],[par*1000,limit+1,2],
      [par*1000+1,limit,2],[par*1000,limit,3],[seconds*1000-1,limit+1,1]
    ]){
      const stats={roundId:'r'+rows.length,index,elapsedMs,shots}
      const receipt={...stats,stars,coins:reward+stars*25}
      best[index]=Math.max(best[index],stars)
      coins+=receipt.coins
      const progress={version:1,unlocked:Math.min(index+1,levels.length-1),coins,best:[...best]}
      rows.push({win:{player:'demo',...stats},receipt,progress})
    }
  }
  return rows
}
