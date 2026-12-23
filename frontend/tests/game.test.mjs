import test from 'node:test'
import assert from 'node:assert/strict'
import {levels,start,shoot,tick,drag,trace,species,covers,depth,aimY,hitShape} from '../game/model.js'
import {createAds} from '../platform/ads.js'
import {loadProgress,settle} from '../game/progress.js'

test('所有关卡实例 ID 唯一，镜内可达，身体与头部分开判定，末击结算',()=>{
  for(const [i,level] of levels.entries()){
    const g=start(i,0)
    assert.equal(new Set(g.targets.map(t=>t.id)).size,level.targets.length)
    g.scope=true
    tick(g,250)
    assert.equal(g.zoom,2.6)
    for(const t of g.targets){
      tick(g,g.last+g.reload)
      const {head,body}=hitShape(t),scale=species[t.type].scale*t.size
      const aimAt=([x,y])=>drag(g,(g.x-t.x-x*t.dir*scale)*g.zoom,(g.y-aimY(t)-y*scale*depth(t.y))*g.zoom)
      aimAt(body)
      assert.equal(trace(g).t,t)
      assert.equal(trace(g).head,false)
      aimAt(head)
      assert.equal(trace(g).t,t)
      assert.equal(trace(g).head,true)
      const heads=g.heads
      shoot(g,g.last)
      assert.equal(g.falling,t)
      assert.equal(g.heads,heads+1)
      assert.equal(g.left,level.targets.length-g.shots)
      assert.equal(g.phase,g.left?'play':'win')
    }
    const ms=g.ms
    tick(g,g.last+500000)
    assert.equal(g.phase,'win')
    assert.equal(g.ms,ms)
  }
})

test('同类双目标、未开镜、重复射击、空枪和重开',()=>{
  const g=start(0,0)
  g.targets=[{id:'a',type:'dog',x:0,y:0,dir:1},{id:'b',type:'dog',x:80,y:0,dir:-1}]
  g.left=2
  shoot(g,0)
  assert.equal(g.shots,0)
  g.scope=true
  shoot(g,100)
  shoot(g,101)
  assert.equal(g.shots,1)
  shoot(g,g.last+g.reload)
  assert.equal(g.shots,2)
  assert.equal(g.falling,undefined)
  assert.equal(g.hits,1)
  assert.equal(g.left,1)
  g.x=80
  shoot(g,g.last+g.reload)
  assert.equal(g.phase,'win')
  const fresh=start(0,0)
  assert.equal(fresh.shots,0)
  assert.equal(fresh.left,3)
  assert.equal(fresh.ms,300000)
  assert.ok(fresh.targets.every(t=>!t.down))
})

test('首关狮子远近同位，已配置环境融合，花箱遮住下缘而头部可命中',()=>{
  const g=start(0,0)
  const t=g.targets.find(t=>t.type==='lion')
  assert.ok(t.blend>0&&t.blend<1)
  const {head,scale}=species.lion
  drag(g,-t.x-head[0]*scale*t.dir,-t.y-head[1]*scale*depth(t.y))
  assert.equal(trace(g).t,t)
  g.scope=true
  tick(g,300)
  assert.equal(trace(g).head,true)
  g.x=t.x
  g.y=t.y+8*scale*depth(t.y)
  assert.match(trace(g).msg,/挡住/)
  g.y=t.y
  shoot(g,300)
  assert.equal(g.falling,t)
  assert.match(g.notice,/命中.*狮子/)
})

test('花箱先于目标，越界拖动钳制',()=>{
  const g=start(2,0)
  g.scope=true
  const [x,y]=covers[1]
  g.x=x+1
  g.y=y+1
  assert.match(trace(g).msg,/挡住/)
  assert.ok(Math.abs(g.targets[3].x-g.x)<7)
  shoot(g,10)
  assert.equal(g.hits,0)
  drag(g,9999,-9999)
  assert.deepEqual([g.x,g.y],[-355,215])
  drag(g,-9999,9999)
  assert.deepEqual([g.x,g.y],[355,-160])
})

test('暂停冻结视角和时间，最后一击恰好超时判负',()=>{
  const g=start(0,0)
  g.phase='pause'
  g.scope=true
  drag(g,10,10)
  shoot(g,600000)
  assert.deepEqual([g.x,g.y,g.ms,g.shots],[0,0,300000,0])
  g.phase='play'
  g.targets=[g.targets[0]]
  g.left=1
  g.x=g.targets[0].x
  g.y=g.targets[0].y
  shoot(g,900000)
  assert.equal(g.phase,'lose')
  assert.equal(g.hits,0)
})

test('巡逻方向改变，暂停冻结移动、倒计时及道具，恢复后从原位置继续',()=>{
  const g=start(1,0)
  const t=g.targets.find(t=>t.radius)
  const quarter=t.period*250
  tick(g,quarter)
  assert.equal(t.x,t.origin+t.radius)
  const remaining=g.ms
  g.phase='pause'
  g.hint=1000
  g.clue=2000
  tick(g,quarter+60000)
  assert.deepEqual([t.x,g.ms,g.hint,g.clue],[t.origin+t.radius,remaining,1000,2000])
  g.phase='play'
  tick(g,g.last+quarter)
  assert.ok(Math.abs(t.x-t.origin)<1e-6)
  assert.equal(t.dir,-1)
  assert.deepEqual([g.hint,g.clue],[0,0])
})

test('胜利只结算一次，读取后保留最高星、解锁进度和累计金币',()=>{
  const data=new Map()
  const store={read:key=>data.get(key),write:(key,value)=>data.set(key,value)}
  const p=loadProgress(store)
  const g=start(0,0)
  settle(g,p,store)
  assert.equal(data.size,0)
  Object.assign(g,{phase:'win',hits:3,shots:3,left:0})
  settle(g,p,store)
  settle(g,p,store)
  assert.equal(p.coins,levels[0].reward+3*25)
  assert.equal(p.best[0],3)
  assert.equal(p.unlocked,1)
  assert.deepEqual(loadProgress(store),p)
  const replay={...g,result:undefined,ms:1000,shots:10}
  settle(replay,p,store)
  assert.equal(replay.result.stars,1)
  assert.equal(p.best[0],3)
  assert.equal(p.coins,g.result.coins+replay.result.coins)
  assert.deepEqual(loadProgress(store),p)
})

test('逐关结算与重载解锁下一关，末关不越界',()=>{
  const data=new Map()
  const store={read:key=>data.get(key),write:(key,value)=>data.set(key,value)}
  let coins=0
  for(const [i,level] of levels.entries()){
    const p=loadProgress(store)
    assert.equal(p.unlocked,i)
    const n=level.targets.length
    const g={...start(i,0),phase:'win',hits:n,shots:n,left:0}
    settle(g,p,store)
    coins+=level.reward+75
    const saved=loadProgress(store)
    assert.equal(saved.coins,coins)
    assert.equal(saved.unlocked,Math.min(i+1,levels.length-1))
    assert.deepEqual(saved.best,levels.map((_,j)=>j<=i?3:0))
  }
})

test('旧四关存档保留金币和星级，仅全通时解锁第五关',()=>{
  for(const last of [0,1,3]){
    const old={version:1,coins:525,unlocked:3,best:[1,3,2,last]}
    const data=new Map([['city-sniper.v1',JSON.stringify(old)]])
    const store={read:key=>data.get(key),write:(key,value)=>data.set(key,value)}
    const p=loadProgress(store)
    assert.equal(p.coins,old.coins)
    assert.equal(p.unlocked,last&&levels.length>4?4:3)
    assert.deepEqual(p.best,[...old.best,...Array(levels.length-4).fill(0)])
    const g=start(p.unlocked,0)
    Object.assign(g,{phase:'win',hits:g.left,shots:g.left,left:0})
    settle(g,p,store)
    assert.deepEqual(loadProgress(store),p)
  }
})

test('损坏或版本不符的进度回退，写入失败明确标记',()=>{
  const fresh=loadProgress({read:()=>null})
  for(const value of ['{',JSON.stringify({...fresh,version:0}),JSON.stringify({...fresh,coins:-1})]){
    assert.deepEqual(loadProgress({read:()=>value}),fresh)
  }
  const g={...start(levels.length-1,0),phase:'win',hits:6,shots:6,left:0}
  settle(g,fresh,{write(){throw Error('storage full')}})
  assert.ok(g.result.unsaved)
  assert.equal(fresh.unlocked,levels.length-1)
})

test('未配置时广告不可用，取消、错误和页面销毁都不发奖',async()=>{
  for(const platform of ['h5','weixin','other']){
    const ads=createAds(platform,{createRewardedVideoAd(){throw Error('不应调用')},createInterstitialAd(){throw Error('不应调用')}})
    assert.equal(await ads.rewarded(),'disabled')
    assert.equal(await ads.interstitial(),'disabled')
  }
  let close,error
  const sdk={createRewardedVideoAd:()=>({
    onClose(fn){close=fn},onError(fn){error=fn},show(){}
  })}
  const ads=createAds('unit',sdk,{rewarded:'test-only'})
  assert.equal(await createAds('unit',sdk,{rewarded:'   '}).rewarded(),'disabled')
  const first=ads.rewarded()
  assert.equal(await ads.rewarded(),'busy')
  close({isEnded:false})
  close()
  assert.equal(await first,'cancelled')
  const missing=ads.rewarded()
  close()
  assert.equal(await missing,'cancelled')
  const second=ads.rewarded()
  error()
  assert.equal(await second,'failed')
  const third=ads.rewarded()
  ads.dispose()
  assert.equal(await third,'failed')
  const rejected=createAds('unit',{createRewardedVideoAd:()=>({
    onClose(){},onError(){},show(){return Promise.reject(Error('播放失败'))}
  })},{rewarded:'test-only'})
  assert.equal(await rejected.rewarded(),'failed')
})
