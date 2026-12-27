import test from 'node:test'
import assert from 'node:assert/strict'
import {mount} from '../assets/scripts/game/controller.js'
import {createAds,platformAds} from '../assets/scripts/ads.js'

function round(t,ads,index=1,classic=false){
  t.mock.timers.enable({apis:['Date'],now:10000})
  const labels=[]
  const ctx=new Proxy({fillText:text=>labels.push(text),createLinearGradient:()=>({addColorStop(){}})},
    {get:(obj,k)=>obj[k]??(()=>{})})
  const sound={stop:t.mock.fn(),music:t.mock.fn(),play:t.mock.fn(),resumeGun:t.mock.fn(),destroy(){}}
  let g
  const stage=classic?null:{resize(){},destroy(){},draw(state){g=state},offset:()=>[0,0]}
  const store={read:()=>JSON.stringify({version:1,unlocked:1,current:index,coins:125,best:[3,0]}),write(){}}
  const game=mount({getContext:()=>ctx},400,800,1,{top:0,bottom:0},ads,store,stage,sound,()=>{})
  t.after(()=>game.destroy())
  function tap(x,y){labels.length=0;game.down(x,y);game.up(x,y)}
  function advance(ms){t.mock.timers.tick(ms);game.update()}
  return {game,g,sound,tap,advance,labels}
}

test('情报和探测各两次，生效中或耗尽后不再拉广告，基础操作免费',async t=>{
  const rewarded=t.mock.fn(async()=>'rewarded')
  const {tap,g,labels,advance}=round(t,{rewarded,dispose(){}})
  assert.ok(labels.includes('情报 ×2')&&labels.includes('探测 ×2')&&labels.some(s=>s.includes('视频')))
  for(const [y,left,effect,duration] of [[662,'intel','clue',6500],[736,'scans','hint',6000]]){
    for(const remaining of [1,0]){
      const n=rewarded.mock.callCount()
      tap(66,y)
      assert.equal(g[effect],0)
      await Promise.resolve()
      assert.equal(g[effect],duration)
      assert.equal(g[left],remaining)
      tap(66,y)
      assert.equal(rewarded.mock.callCount(),n+1)
      advance(duration)
    }
    tap(66,y)
    assert.equal(g[effect],0)
  }
  tap(200,736);tap(334,736)
  assert.equal(g.shots,1)
  tap(40,27);tap(200,510)
  assert.ok(labels.includes('情报 ×2'))
  assert.equal(rewarded.mock.callCount(),4)
})

test('H5 原版无广告保持可操作，反复点击统一提示',async t=>{
  const {tap,labels}=round(t,platformAds('H5'),1,true)
  for(const [x,y] of [[66,662],[66,736],[334,610]]){
    tap(x,y)
    await Promise.resolve()
    assert.ok(labels.includes('未配置激励广告，无法补充'))
  }
  tap(200,736)
  assert.ok(labels.includes('退镜'))
})

test('无配置、取消、报错、拒绝和限频不扣额度，可再次选择',async t=>{
  const results=['disabled','cancelled','failed','busy','limited',new Error('SDK')]
  let result
  const {g,tap,labels}=round(t,{dispose(){},async rewarded(){if(result instanceof Error)throw result;return result}})
  const before=[g.intel,g.scans,g.heatReady,g.focusReady,g.baitReady]
  for(result of results){
    for(const [x,y] of [[66,662],[66,736],[75,610],[334,610],[78,557]]){
      if(y===557)tap(199,610)
      tap(x,y)
      await Promise.resolve()
      assert.ok(labels.includes(result==='disabled'?'未配置激励广告，无法补充':'未完整观看，未发放奖励'))
      assert.deepEqual([g.phase,g.clue,g.hint,g.heat,g.focus],['play',0,0,0,0])
      assert.deepEqual([g.intel,g.scans,g.heatReady,g.focusReady,g.baitReady],before)
      assert.ok(!g.targets.some(a=>a.lured))
    }
  }
})

for(const visible of [false,true])test('等待广告冻结车流、上弹和声音，'+(visible?'回前台后':'后台')+'完成只发一次',async t=>{
  const gate=Promise.withResolvers(),rewarded=t.mock.fn(()=>gate.promise)
  const {game,g,sound,tap,advance}=round(t,{rewarded,dispose(){}})
  tap(200,736);tap(334,736);advance(300)
  tap(334,610)
  const clocks=()=>[g.ms,g.patrolMs,g.traffic.ms,g.reload,g.shots,sound.music.mock.callCount(),sound.play.mock.callCount()]
  const before=clocks()
  assert.equal(g.phase,'pause')
  assert.deepEqual(sound.stop.mock.calls.at(-1).arguments,[true])
  tap(66,662);tap(334,736);tap(200,454)
  advance(15000)
  game.hide()
  if(visible)game.show()
  gate.resolve('rewarded')
  await Promise.resolve()
  advance(30000)
  if(!visible)game.show()
  assert.deepEqual(clocks(),before)
  assert.deepEqual([g.phase,g.focus,g.focusReady],['pause',4000,false])
  tap(200,454);advance(1000)
  assert.equal(g.focus,3000)
  assert.equal(sound.resumeGun.mock.callCount(),1)
  tap(334,610);advance(3000);tap(334,610)
  assert.equal(rewarded.mock.callCount(),1)
})

test('诱饵手动三选一，后台完成后按原选择引诱，共享额度',async t=>{
  const gate=Promise.withResolvers(),rewarded=t.mock.fn(()=>gate.promise)
  const {game,g,tap,advance}=round(t,{rewarded,dispose(){}})
  tap(199,610)
  assert.equal(rewarded.mock.callCount(),0)
  tap(322,557)
  game.hide()
  gate.resolve('rewarded')
  await Promise.resolve()
  advance(20000);game.show()
  assert.ok(!g.baitReady&&!g.baitMenu)
  for(const a of g.targets)assert.equal(a.lured===3600,a.type==='dog'||a.type==='cat')
  tap(200,454);tap(199,610);tap(78,557)
  assert.equal(rewarded.mock.callCount(),1)
})

test('观看中销毁，不再扣减、播放或绘制',async t=>{
  const gate=Promise.withResolvers()
  const {game,g,tap,labels,sound}=round(t,{rewarded:()=>gate.promise,dispose(){}})
  const before=[g.intel,g.clue,sound.play.mock.callCount()]
  tap(66,662)
  const draws=labels.length
  game.destroy()
  gate.resolve('rewarded')
  await Promise.resolve()
  assert.deepEqual([g.intel,g.clue,sound.play.mock.callCount()],before)
  assert.equal(labels.length,draws)
})

test('抖音展示失败不消耗，重新观看仅限当前一次，热成像到期不再可点',async t=>{
  let close,loads=0
  const ad={onClose(fn){close=fn},onError(){},async load(){loads++},async show(){
    close({isEnded:true,count:1})
    if(loads===1)throw Error('show')
  }}
  const ads=createAds('BYTEDANCE_MINI_GAME',{createRewardedVideoAd:()=>ad},{rewarded:'test'})
  const {g,tap,advance,labels}=round(t,ads)
  tap(75,610)
  await new Promise(resolve=>setImmediate(resolve))
  assert.ok(g.heatReady&&!g.heat)
  tap(75,610)
  await new Promise(resolve=>setImmediate(resolve))
  assert.equal(g.heat,4500)
  tap(75,610);advance(4500)
  assert.ok(labels.includes('热成像 ×0'))
  tap(75,610)
  assert.equal(loads,2)
})

test('微信完整回调须等展示成功，重复关闭只生效一次，续命不重置工具',async t=>{
  let close
  const ad={onClose(fn){close=fn},onError(){},async show(){}}
  const ads=createAds('WECHAT_GAME',{createRewardedVideoAd:()=>ad},{rewarded:'test'})
  const {g,tap,advance,labels}=round(t,ads)
  async function watch(x,y){
    tap(x,y)
    close({isEnded:true});close({isEnded:true})
    await new Promise(resolve=>setImmediate(resolve))
  }
  await watch(75,610)
  assert.equal(g.heat,4500)
  await watch(334,610)
  advance(300000)
  assert.ok(labels.includes('看视频续命 60 秒'))
  const before=[g.intel,g.scans,g.focusReady,g.heatReady,g.baitReady]
  await watch(200,454)
  assert.deepEqual([g.phase,g.ms,g.revived],['pause',60000,true])
  assert.deepEqual([g.intel,g.scans,g.focusReady,g.heatReady,g.baitReady],before)
})
