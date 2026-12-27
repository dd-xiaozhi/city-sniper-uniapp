import test from 'node:test'
import assert from 'node:assert/strict'
import {mount} from '../assets/scripts/game/controller.js'
import {tick} from '../assets/scripts/game/model.js'
import {pan} from '../assets/scripts/game3d/stage.js'
import {trace3d} from '../assets/scripts/game3d/camera.js'
import {scene} from '../assets/scripts/game3d/scene.js'

function canvas(labels){
  const ctx=new Proxy({
    fillText:s=>labels.push(s),
    createLinearGradient:()=>({addColorStop(){}})
  },{get:(obj,k)=>obj[k]??(()=>{})})
  return {getContext:()=>ctx}
}

for (const gl of [false,true]) test(gl?'三维暂停页切换原版':'原版暂停页切换三维',()=>{
  const labels=[]
  let switches=0
  const stage=gl?{resize(){},draw(){},destroy(){}}:null
  const game=mount(canvas(labels),400,800,1,{top:0,bottom:0},{dispose(){}},
    {read:()=>null},stage,null,()=>{},()=>{ switches++;return true })
  const tap=(x,y)=>{labels.length=0;game.down(x,y);game.up(x,y)}
  try {
    tap(40,27)
    assert(labels.includes('任务暂停')&&labels.includes(gl?'切换原版':'切换三维'))
    tap(138,566)
    assert(labels.includes('未解锁'))
    assert.equal(switches,0)
    tap(200,557)
    assert(labels.includes('任务暂停'))
    tap(278,566)
    assert.equal(switches,1)
  } finally { game.destroy() }
})

function mini(t){
  const labels=[]
  let state
  const stage={resize(){},destroy(){},draw(g){state=g},drag:pan,trace:t.mock.fn(g=>trace3d(g,scene(g)))}
  const store={read:()=>'{"version":1,"unlocked":1,"current":0,"coins":125,"best":[3,0]}',write(){}}
  const rewarded=t.mock.fn(async()=>'rewarded')
  const game=mount(canvas(labels),400,800,1,{top:0,bottom:0},{dispose(){},rewarded},store,stage,null,()=>{})
  t.after(()=>game.destroy())
  const tap=(x,y)=>{labels.length=0;game.down(x,y);game.up(x,y)}
  tap(40,27)
  assert(labels.includes('任务暂停'))
  return {game,tap,labels,frame:()=>state,trace:stage.trace,rewarded}
}

test('小游戏三维暂停页保留选关，不显示模式切换',t=>{
  const {labels}=mini(t)
  assert(labels.includes('选择关卡'))
  assert.deepEqual(labels.filter(s=>s.startsWith('切换')),[])
})

test('热成像和匹配诱饵分别看视频，暂停冻结，不匹配不拉广告',async t=>{
  const {tap,frame,labels,rewarded}=mini(t)
  tap(200,454)
  tap(75,610)
  const g=frame()
  assert.equal(rewarded.mock.callCount(),1)
  assert.equal(g.heat,0)
  await Promise.resolve()
  assert(g.heat>0&&!g.heatReady)
  tap(40,27)
  const frozen=g.heat
  tick(g,g.last+9000)
  assert.equal(g.heat,frozen)
  tap(200,454)
  tap(199,610)
  tap(200,557)
  assert(g.baitReady&&labels.includes('没有合适的目标，诱饵已保留'))
  assert.equal(rewarded.mock.callCount(),1)
  tap(78,557)
  await Promise.resolve()
  assert.equal(rewarded.mock.callCount(),2)
  assert(!g.baitReady&&g.targets.every(a=>a.alert>0))
  tick(g,g.last+5000)
  assert.equal(g.heat,0)
  assert(!g.heatReady&&g.targets.every(a=>!a.alert))
})

test('小游戏暂停页整行选关，原切换区可进入第二关',t=>{
  const {tap,labels,frame}=mini(t)
  for(const x of [278,138,200,330]){
    tap(x,566)
    assert.equal(frame().phase,'map',String(x))
    assert(labels.includes('未解锁'))
    tap(200,557)
    assert.equal(frame().phase,'pause')
  }
  tap(278,566)
  tap(200,366)
  assert.deepEqual([frame().phase,frame().index,frame().left],['play',1,7])
  assert(labels.includes('灯下踪影'))
})

test('小游戏选关返回后可继续、三维拖动命中和重试',t=>{
  const {game,tap,frame,trace}=mini(t)
  tap(138,566)
  tap(200,557)
  tap(200,454)
  assert.equal(frame().phase,'play')
  game.down(150,350)
  game.move(249,371)
  game.up(249,371)
  tap(200,736)
  tap(334,736)
  assert.equal(trace.mock.callCount(),1)
  assert.equal(frame().falling?.id,'L1')
  tap(40,27)
  tap(200,510)
  assert.deepEqual([frame().phase,frame().left,frame().shots],['play',3,0])
})
