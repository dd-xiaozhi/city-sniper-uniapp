import {catalog,checkHTTP,wins} from './contract.mjs'
import test from 'node:test'
import assert from 'node:assert/strict'
import {once} from 'node:events'
import {levels} from '../../frontend/game/model.js'
import {createApi} from './node-api.mjs'
import {createMemoryService} from './node-service.mjs'

const win={player:'demo',roundId:'round-1',index:0,elapsedMs:1000,shots:levels[0].targets.length}

test('内部结算按玩家与局号幂等，冲突和修改返回值不影响进度',()=>{
  const service=createMemoryService()
  const receipt=service.settleVerifiedWin({...win,coins:100000,stars:0})
  assert.equal(receipt.coins,levels[0].reward+75)
  assert.deepEqual(service.settleVerifiedWin(win),receipt)
  assert.throws(()=>service.settleVerifiedWin({...win,elapsedMs:2000}),/conflict/)
  const p=service.progress('demo')
  assert.equal(p.coins,receipt.coins)
  assert.equal(p.unlocked,1)
  p.best[0]=0
  assert.equal(service.progress('demo').best[0],3)
  assert.equal(service.progress('other').coins,0)
})

test('拒绝未解锁、超时和不可能的对局统计',()=>{
  const service=createMemoryService()
  assert.throws(()=>service.settleVerifiedWin({...win,index:1,shots:levels[1].targets.length}),/locked/)
  for(const bad of [{shots:0},{elapsedMs:levels[0].seconds*1000},{roundId:''},{index:-1}]){
    assert.throws(()=>service.settleVerifiedWin({...win,...bad}),/invalid/)
  }
  assert.equal(service.progress('demo').coins,0)
})

test('回环 HTTP 只读，不接受客户端结算、进度覆盖和广告发奖',async t=>{
  const service=createMemoryService()
  const server=createApi(service)
  server.listen(0,'127.0.0.1')
  await once(server,'listening')
  t.after(()=>new Promise(resolve=>server.close(resolve)))
  const base='http://127.0.0.1:'+server.address().port
  const read=async path=>(await fetch(base+path)).json()
  assert.deepEqual(await read('/health'),{ok:true})
  const metadata=await read('/levels')
  assert.equal(metadata.length,levels.length)
  assert.deepEqual(Object.keys(metadata[0]),['index','name','seconds','count'])
  for(const path of ['/progress','/settle','/ads/reward']){
    const res=await fetch(base+path,{method:'POST',body:JSON.stringify({...win,coins:9999,isEnded:true})})
    assert.equal(res.status,405)
    await res.text()
  }
  assert.equal((await read('/progress')).coins,0)
  const receipt=service.settleVerifiedWin(win)
  assert.equal((await read('/progress')).coins,receipt.coins)
})

test('十关逐关解锁、时间与命中率两侧、最佳星、重复与冲突',()=>{
  assert.equal(catalog.length,10)
  const service=createMemoryService()
  for(const {win,receipt,progress} of wins()){
    assert.deepEqual(service.settleVerifiedWin(win),receipt)
    assert.deepEqual(service.settleVerifiedWin(win),receipt)
    assert.throws(()=>service.settleVerifiedWin({...win,shots:win.shots+1}),/conflict/)
    assert.deepEqual(service.progress(win.player),progress)
  }
})

test('完整只读 HTTP 契约',async t=>{
  const server=createApi()
  server.listen(0,'127.0.0.1')
  await once(server,'listening')
  t.after(()=>new Promise(resolve=>server.close(resolve)))
  await checkHTTP('http://127.0.0.1:'+server.address().port)
})

test('Go 内嵌关卡与源配置逐字段一致',async()=>{
  const {readFile}=await import('node:fs/promises')
  const json=await readFile(new URL('../levels.json',import.meta.url),'utf8')
  assert.deepEqual(JSON.parse(json),catalog)
})

test('迁移基线 928ad0d：十关顺序和计分参数不能随源配置与导出同步漂移',()=>{
  const expected=[
    ['晴湾街区',3,90,0.65,50],
    ['灯下踪影',7,107,0.67,80],
    ['港湾巡猎',8,119,0.6900000000000001,100],
    ['暮色追踪',9,131,0.71,125],
    ['犬群穿行',10,143,0.73,150],
    ['港口迷踪',11,155,0.75,170],
    ['午夜巡逻',12,167,0.77,190],
    ['斑影街巷',13,179,0.79,210],
    ['码头警报',14,191,0.81,230],
    ['终夜守望',15,203,0.8300000000000001,260]
  ]
  assert.deepEqual(catalog,expected.map(([name,count,par,accuracy,reward],index)=>
    ({index,name,seconds:300,count,par,accuracy,reward})))
})
