import test from 'node:test'
import assert from 'node:assert/strict'
import {levels,species,start,trace,tick,shoot,revive,aimY} from '../game/model.js'
import {aim3d} from './aim.mjs'
import {trace3d} from '../game3d/camera.js'
import {scene} from '../game3d/scene.js'

test('灯下踪影重开与巡逻重放固定，七个位置分布在不同承载面',t=>{
  const random=t.mock.method(Math,'random',()=>0)
  const a=start(1,0)
  random.mock.mockImplementation(()=>.95)
  const b=start(1,0)
  assert.deepEqual(a.targets,b.targets)
  assert.deepEqual(a.targets.map(t=>t.id),Array.from({length:7},(_,i)=>'T2-'+(i+1)))
  assert.deepEqual(a.targets.map(t=>t.type),['leopard','dog','lion','leopard','dog','lion','leopard'])
  assert.deepEqual(a.targets.map(t=>t.support),['lamp','street','mural','awning','planter','plaza','roof'])
  for(const ms of [3100,6350,12000]){
    tick(a,ms)
    tick(b,ms)
    assert.deepEqual(a.targets,b.targets)
  }
})

test('十关只有动物，五分钟，难度逐步增加且总数有上限',()=>{
  assert.deepEqual(Object.keys(species),['lion','leopard','dog'])
  assert.deepEqual(levels.map(l=>l.targets.length),[3,7,8,9,10,11,12,13,14,15])
  const ids=new Set()
  for(const level of levels){
    assert.equal(level.seconds,300)
    for(const [id,type] of level.targets){
      assert.ok(species[type])
      assert.ok(!ids.has(id))
      ids.add(id)
    }
  }
})
test('每种休息姿态都能命中，灯箱静止且空白处不扣数',t=>{
  for(let choice=0;choice<3;choice++){
    t.mock.method(Math,'random',()=>choice/3)
    for(const i of levels.keys()){
      const g=start(i,0)
      if(!i)assert.equal(g.targets[0].stance,['stand','rest','sit'][choice])
      tick(g,400)
      const boxes=scene(g)
      for(const target of g.targets){
        g.x=target.x
        g.y=aimY(target)
        assert.equal(trace(g).t,target,target.id)
        aim3d(g,target)
        assert.equal(trace3d(g,boxes).t,target,target.id)
        if(target.lamp){
          assert.equal(target.stance,'rest')
          assert.equal(target.x,target.origin)
          g.x+=39
          if(g.layout)aim3d(g,{...target,x:target.x+39})
          assert.equal(trace(g).t,undefined)
          assert.equal(trace3d(g,boxes).t,undefined)
        }
      }
    }
    t.mock.restoreAll()
  }
})
test('续命规则仅适用一次且保留命中进度，末击后烟花按时结束',()=>{
  const g=start(0,0)
  const fire=t=>{g.x=t.x;g.y=t.y;g.scope=true;shoot(g,g.last)}
  fire(g.targets[0])
  g.scans=g.intel=0
  tick(g,300000)
  revive(g)
  assert.deepEqual([g.ms,g.phase,g.left,g.hits,g.scans,g.intel],[60000,'pause',2,1,1,1])
  g.phase='play'
  tick(g,360000)
  revive(g)
  assert.equal(g.phase,'lose')
  assert.equal(g.ms,0)
  assert.ok(!g.celebrate)
  const end=start(0,0)
  end.scope=true
  for(const t of end.targets){
    tick(end,end.last+end.reload)
    end.x=t.x;end.y=t.y
    shoot(end,end.last)
    assert.equal(Boolean(end.celebrate),end.left===0)
  }
  tick(end,end.last+880)
  assert.equal(end.celebrate,2600)
  tick(end,end.last+2600)
  assert.equal(end.celebrate,0)
  assert.equal(end.phase,'win')
})
