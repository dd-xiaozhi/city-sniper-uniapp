import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {createView} from '../game/view.js'
import {trace3d} from '../game3d/camera.js'
import {levels,species,start,tick,shoot,trace,aimY} from '../game/model.js'
import {aim3d} from './aim.mjs'
import {scene} from '../game3d/scene.js'

test('第二关墙绘蜷卧缩回头身，旧头部空白不命中，花箱遮住下缘',()=>{
  const g=start(1,0),t=g.targets[2]
  assert.equal(t.stance,'curl')
  g.x=t.x+14*species.lion.scale*t.dir
  g.y=-187
  assert.equal(trace(g).t,undefined)
  g.x=-414;g.y=135
  assert.match(trace(g).msg,/花箱/)
})

test('每类目标具备独立模型比例、待机节奏与三段本地音效',()=>{
  const sounds=new Set()
  for(const [type,s] of Object.entries(species)){
    assert.equal(s.typeId,type)
    assert.ok(s.scale>0&&s.meshScale>0&&s.idleMs>0&&s.fallMs<880)
    for(const cue of ['idle','hit','down']){
      const file=s.sounds[cue]
      assert.ok(readFileSync(new URL('..'+file,import.meta.url)).length>300)
      sounds.add(file)
    }
  }
  assert.equal(sounds.size,9)
})

test('三类待机随游戏时间变化，暂停冻结，命中显色后着地并退场',()=>{
  for(const type of Object.keys(species)){
    const g=start(0,0)
    const t=g.targets.find(t=>t.type===type)
    const parts=()=>scene(g).filter(b=>b.t===t)
    const headY=()=>parts().find(b=>b.part==='head').y
    const y=headY()
    tick(g,450)
    assert.notEqual(headY(),y,type)
    const idle=headY()
    g.phase='pause'
    tick(g,1450)
    assert.equal(headY(),idle)
    g.phase='play'
    g.scope=true
    g.x=t.x
    g.y=t.y
    assert.equal(trace(g).t,t)
    shoot(g,g.last)
    assert.equal(g.falling,t)
    assert.ok(parts().every(b=>!b.camo))
    const hit=headY()
    tick(g,g.last+100)
    assert.notEqual(headY(),hit)
    tick(g,g.last+600)
    assert.ok(headY()<hit/2)
    tick(g,g.last+180)
    assert.equal(parts().length,0)
  }
})

test('双入口十关逐击核对 HUD 总数、各类数量和重复输入',()=>{
  const labels=[]
  const ctx=new Proxy({
    createLinearGradient:()=>({addColorStop(){}}),
    fillText:text=>labels.push(text)
  },{get:(obj,key)=>obj[key]??(()=>{})})
  const draw=createView(ctx,800,0,0)
  const ray=g=>trace3d(g,scene(g))
  for(const testHit of [trace,ray]){
    for(const [i,level] of levels.entries()){
      const g=start(i,0)
      const order=['lion','leopard','dog'].filter(k=>level.targets.some(t=>t[1]===k))
      const check=cleared=>{
        labels.length=0
        draw(g)
        const left=level.targets.slice(cleared)
        assert.ok(labels.includes('剩余 '+left.length),level.name)
        assert.deepEqual(labels.filter(s=>/^×\d+$/.test(s)),order.map(k=>'×'+left.filter(t=>t[1]===k).length))
        assert.equal(g.hits,cleared)
        assert.equal(g.phase,left.length?'play':'win')
      }
      check(0)
      g.scope=true
      for(const [j,t] of g.targets.entries()){
        tick(g,g.last+g.reload)
        g.x=t.x
        g.y=aimY(t)
        if(testHit===ray)aim3d(g,t)
        assert.equal(shoot(g,g.last,testHit),t,t.id)
        shoot(g,g.last,testHit)
        assert.equal(g.shots,j+1)
        assert.notEqual(testHit(g).t,t)
        check(j+1)
      }
    }
  }
})
