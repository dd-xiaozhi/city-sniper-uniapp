import test from 'node:test'
import assert from 'node:assert/strict'
import {start,tick,trace,shoot,aimY,useFocus} from '../game/model.js'
import {scene} from '../game3d/scene.js'
import {trace3d} from '../game3d/camera.js'
import {aim3d} from './aim.mjs'

function replay(t){
  let seed=20261223
  t.mock.method(Math,'random',()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/2**32))
  return start(1,0)
}

test('60 秒双向车流沿商街折弯、错时过支路，边缘离场后补车',t=>{
  const g=replay(t)
  assert.ok(g.traffic)
  const seen=new Set(),exits=[]
  let previous=[],together=false,crossing,lastOccupied=-Infinity
  for(let ms=0;ms<=60000;ms+=25){
    tick(g,ms)
    const cars=g.traffic.cars
    for(const car of cars){
      const {x,y,dir,slope}=car
      if(ms&&!seen.has(car))assert.ok(dir*x<=-897)
      seen.add(car)
      if(Math.abs(x)<90)assert.ok(slope<0)
      const {road,branch}=g.layout
      const i=road.findIndex(([u],j)=>j&&u>=x)
      const [a,b]=road[i-1],[u,v]=road[i]
      assert.ok(Math.abs(y-b-(x-a)*(v-b)/(u-a)-car.lane)<1e-6)
      // 丁字口宽 84，计入车头玻璃凸出部分，后车进入前须整车清空。
      if(Math.abs(x-branch)<=42+car.width/2+.5){
        if(crossing!==car)assert.ok(ms-lastOccupied>=150)
        crossing=car
        lastOccupied=ms
      }
      for(const other of cars){
        if(car===other)continue
        if(dir===other.dir)assert.ok(Math.abs(x-other.x)>130)
        else {
          if(Math.abs(x)<175&&Math.abs(other.x)<175)together=true
          if(Math.abs(x-other.x)<70)assert.ok(Math.abs(y-other.y)>20)
        }
      }
    }
    for(const c of previous)if(!cars.includes(c)){
      assert.ok(c.dir*c.x>=897)
      exits.push(c)
    }
    previous=cars
  }
  assert.ok(together)
  for(const dir of [-1,1]){
    const route=[...seen].filter(c=>c.dir===dir)
    assert.ok(exits.filter(c=>c.dir===dir).length>=5)
    assert.ok(route.at(-1).enter>40000)
    for(const key of ['kind','color','speed'])assert.ok(new Set(route.map(c=>c[key])).size>1,key)
    assert.ok(new Set(route.slice(1).map((c,i)=>Math.round(c.enter-route[i].enter))).size>1)
    const entered=route.filter(c=>c.enter>=0).length
    assert.ok(entered<9,`方向 ${dir} 新进 ${entered} 辆，原为 9 辆`)
  }
})

// 与 8eaff8a 同种子、同采样时刻比较灯箱中心的视线。
for(const [entry,total,peak] of [['Canvas',2025,700],['WebGL',8350,900]]){
  test(entry+' 60 秒内灯箱累计遮挡减少，单次最长不增加',t=>{
    const g=replay(t),lamp=g.targets[0]
    g.x=lamp.x
    g.y=aimY(lamp)
    aim3d(g,lamp)
    let blocked=0,run=0,longest=0
    for(let ms=0;ms<60000;ms+=25){
      tick(g,ms)
      const hit=entry==='Canvas'?trace(g):trace3d(g,scene(g))
      if(hit.t===lamp)run=0
      else{
        assert.equal(hit.msg,'被车辆挡住')
        blocked+=25
        run+=25
        longest=Math.max(longest,run)
      }
    }
    assert.ok(blocked<total,`累计遮挡 ${blocked} ms，原为 ${total} ms`)
    assert.ok(longest<=peak,`最长遮挡 ${longest} ms，原为 ${peak} ms`)
  })
}

test('暂停冻结，凝时不拖慢车流，重绘和射线不重新抽签',t=>{
  const g=replay(t)
  tick(g,10000)
  assert.ok(g.traffic?.cars.length)
  const saved=structuredClone(g.traffic.cars)
  const calls=Math.random.mock.callCount()
  g.phase='pause'
  tick(g,70000)
  trace(g)
  trace3d(g,scene(g))
  scene(g)
  assert.deepEqual(g.traffic.cars,saved)
  assert.equal(Math.random.mock.callCount(),calls)
  g.phase='play'
  useFocus(g)
  tick(g,70025)
  for(const [i,c] of g.traffic.cars.entries()){
    const d=Math.hypot(c.x-saved[i].x,c.y-saved[i].y)
    assert.ok(d>2&&d<3)
  }
})

for(const gl of [false,true])test((gl?'WebGL':'Canvas')+' 灯箱前车辆通过前中后开火，遮挡只消耗一枪',t=>{
  const g=replay(t),target=g.targets[0]
  g.scope=true
  g.x=target.x
  g.y=aimY(target)
  if(gl)aim3d(g,target)
  const ray=gl?s=>trace3d(s,scene(s)):trace
  tick(g,6300)
  const before=structuredClone(g)
  assert.equal(shoot(before,6300,ray),before.targets[0])
  tick(g,7250)
  assert.match(ray(g).msg,/车/)
  shoot(g,7250,ray)
  assert.deepEqual([g.shots,g.hits,g.left,g.reload],[1,0,7,1200])
  shoot(g,8449,ray)
  assert.equal(g.shots,1)
  assert.equal(shoot(g,8450,ray),target)
  assert.deepEqual([g.shots,g.hits,g.left],[2,1,6])
})
