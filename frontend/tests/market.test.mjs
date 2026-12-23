import test from 'node:test'
import assert from 'node:assert/strict'
import {start,tick,trace,shoot,aimY,depth} from '../game/model.js'
import {scene} from '../game3d/scene.js'
import {trace3d,targetPoint} from '../game3d/camera.js'
import {aim3d} from './aim.mjs'

test('两块灯箱有不同商品与短文案，商街和广场人物重开、开镜及车过后不动',()=>{
  const g=start(1,0)
  assert.deepEqual(g.layout.lamps.map(l=>l.copy),['花开了','刚出炉'])
  const fixed=state=>scene(state).filter(b=>b.part==='person'||b.part==='poster')
  const boxes=fixed(g)
  assert.ok(boxes.some(b=>b.part==='poster'))
  for(const side of [-1,1])assert.ok(boxes.some(b=>b.part==='person'&&(b.z+35)*side>0))
  const {road,branch}=g.layout
  for(const b of boxes.filter(b=>b.part==='person')){
    const y=(b.z+35)*10
    for(const side of [-1,1]){
      const x=10*b.x+side*5*(b.w+Math.abs(b.lean||0)*b.h)
      const i=road.findIndex(([u])=>u>=x)
      const [a,h]=road[i-1],[u,v]=road[i]
      assert.ok(Math.abs(y-h-(x-a)*(v-h)/(u-a))>44+5*b.d)
      assert.ok(y>50||Math.abs(x-branch)>42)
    }
  }
  g.scope=true
  tick(g,17250)
  assert.deepEqual(fixed(g),boxes)
  assert.deepEqual(fixed(start(1,0)),boxes)
})

test('广场小狮子四脚落在健身者掌心，模型和瞄点随载体缩放',()=>{
  const g=start(1,0),t=g.targets[5]
  assert.equal(t.carrier,'palm')
  assert.ok(t.size<1&&t.size>0)
  const boxes=scene(g),bottom=t.elevation/10
  const feet=boxes.filter(b=>b.t===t&&Math.abs(b.y-b.h/2-bottom)<1e-5)
  assert.ok(feet.length>=4)
  for(const f of feet)assert.ok(boxes.some(b=>b.part==='person'&&Math.abs(b.y+b.h/2-bottom)<1e-5&&
    Math.abs(b.x-f.x)+f.w/2<=b.w/2&&Math.abs(b.z-f.z)+f.d/2<=b.d/2))
  assert.ok(aimY(t)<t.y-t.elevation*depth(t.y))
  assert.ok(targetPoint(t)[1]>bottom)
  assert.ok(g.targets[2].type===t.type&&g.targets[2].size>t.size)
})

for(const gl of [false,true])test((gl?'WebGL':'Canvas')+' 衣物、皮肤、旧轮廓空白和广告不能得分，命中后人物保持原状',()=>{
  const g=start(1,0),t=g.targets[5]
  g.scope=true
  const ray=gl?s=>trace3d(s,scene(s)):trace
  const people=()=>scene(g).filter(b=>b.part==='person')
  const fixed=people()
  const aim=(x,y,h)=>{
    g.x=x;g.y=y-h*depth(y)
    if(gl)aim3d(g,t,[x/10,h/10,y/10-35])
  }
  for(const point of [[71,214,30],[48,214,34],[33,214,40],[-365,-16,27],[370,-65,25],[-220,-104,98]]){
    tick(g,g.last+g.reload)
    aim(...point)
    assert.equal(shoot(g,g.last,ray),undefined,point.join())
    assert.equal(g.hits,0)
    assert.equal(g.left,7)
    assert.equal(g.falling,undefined)
  }
  tick(g,g.last+g.reload)
  g.x=t.x;g.y=aimY(t)
  if(gl)aim3d(g,t)
  assert.equal(shoot(g,g.last,ray),t)
  tick(g,g.last+g.reload)
  assert.equal(shoot(g,g.last,ray),undefined)
  assert.deepEqual([g.shots,g.hits,g.left],[8,1,6])
  assert.deepEqual(people(),fixed)
})

test('商街七只沿用原身份，不继承透明混色，其他关保持原尺寸与混色',()=>{
  const g=start(1,0)
  for(const [i,t] of g.targets.entries()){
    for(const key of ['blend','shadeRed','glintScale'])assert.ok(!(key in t),t.id+' '+key)
    assert.equal(t.id,'T2-'+(i+1))
  }
  for(let i=0;i<10;i++)if(i!==1)assert.ok(start(i).targets.every(t=>t.size===1&&t.blend===.96+i*.0004))
})
