import test from 'node:test'
import assert from 'node:assert/strict'
import {start,levels,paintCoat,pose,tick,drag,trace,aimY,depth,hitShape,targetScale} from '../assets/scripts/game/model.js'
import {backdrop,aimRay,horizontalFov,targetPoint,trace3d} from '../assets/scripts/game3d/camera.js'
import {scene} from '../assets/scripts/game3d/scene.js'
import {pan} from '../assets/scripts/game3d/stage.js'

function aim(g,point){
  const {origin,dir}=aimRay(g)
  const [x,y,z]=point.map((v,i)=>v-origin[i])
  const p=Math.asin(-dir[1]),f=200*g.zoom/Math.tan(horizontalFov/2)
  const delta=Math.atan2(dir[0],-dir[2])-Math.atan2(x,-z)
  pan(g,Math.atan2(Math.sin(delta),Math.cos(delta))*f*Math.cos(p),
    (p-Math.atan2(-y,Math.hypot(x,z)))*f)
}

const variants=[0,1,2]
const positions=g=>g.targets.map(a=>targetPoint(a))

test('十关分层搜索，第三关起逐关增加非平地目标',()=>{
  for(const variant of variants){
    let previous=0
    for(const i of levels.keys()){
      const g=start(i,0,variant)
      const raised=g.targets.filter(t=>t.elevation>0||t.anchor)
      assert(raised.length>previous,levels[i].name+' 立体目标过少')
      previous=raised.length
      if(i<2)continue
      const points=raised.map(targetPoint)
      assert(points.some(([,y])=>y>12),levels[i].name+' 缺少仰视目标')
      assert(points.some(([x,,z])=>Math.abs(x/z)>.55),levels[i].name+' 缺少侧向搜索')
    }
  }
})

test('重开变体保留各关目标 ID、顺序和总数，缺省抽签与指定布局一致',t=>{
  const random=t.mock.method(Math,'random',()=>0)
  const repeated=[]
  for(const [i,level] of levels.entries()){
    const layouts=new Set()
    for(const variant of variants){
      random.mock.mockImplementation(()=>(variant+.5)/3)
      const g=start(i,0,variant)
      assert.deepEqual(g.targets.map(a=>a.id),level.targets.map(a=>a[0]),level.name)
      assert.equal(g.left,level.targets.length)
      const sampled=start(i,0)
      assert.equal(sampled.variant,variant,level.name+' 缺省变体')
      assert.deepEqual(sampled.targets.map(a=>[a.id,a.type,targetPoint(a)]),
        g.targets.map(a=>[a.id,a.type,targetPoint(a)]),level.name+' v'+variant)
      layouts.add(JSON.stringify(positions(g)))
    }
    if(layouts.size!==3)repeated.push([level.name,layouts.size])
  }
  assert.deepEqual(repeated,[],'三维藏点去重后不足三套')
})

test('十关可遇到鸟、猫和松鼠',()=>{
  const types=new Set()
  for(const variant of variants)for(const i of levels.keys()){
    for(const a of start(i,0,variant).targets)types.add(a.type)
  }
  assert.deepEqual(['bird','cat','squirrel'].filter(k=>!types.has(k)),[])
})

test('第二关首只不再藏在灯箱',()=>{
  for(const variant of variants){
    const [a]=start(1,0,variant).targets
    assert.equal(a.id,'T2-1')
    assert(!a.lamp&&a.support!=='lamp','T2-1 v'+variant+' 仍藏在灯箱')
  }
})

for(const variant of variants)test('变体 '+variant+' 十关 102 只均能通过两端拖动命中，巡逻左右半程都有射击机会',t=>{
  t.mock.method(Math,'random',()=>0)
  assert.deepEqual(levels.map(l=>l.targets.length),[3,7,8,9,10,11,12,13,14,15])
  const missed=[]
  for(const i of levels.keys()){
    const g=start(i,0,variant),flat=start(i,0,variant)
    g.scope=flat.scope=true
    const seen=g.targets.map(()=>[new Set(),new Set()])
    const end=Math.max(1,...g.targets.filter(a=>a.radius).map(a=>a.period))*1000
    for(let ms=0;ms<=end;ms+=250){
      tick(g,ms)
      tick(flat,ms)
      const boxes=scene(g)
      for(const [j,a] of g.targets.entries()){
        const side=a.radius?Math.sign(a.x-a.origin):1
        if(!side)continue
        const [gl,canvas]=seen[j]
        if(!gl.has(side)){
          const centers=boxes.filter(b=>b.t===a&&b.part==='body').map(b=>[b.x,b.y,b.z])
          for(const p of [targetPoint(a),...centers]){
            aim(g,p)
            const hit=trace3d(g,boxes)
            if(hit.t===a&&!hit.head){gl.add(side);break}
          }
        }
        if(!canvas.has(side)){
          const b=flat.targets[j],s=targetScale(b)
          for(const [x,y] of [hitShape(b).body,hitShape(b).head]){
            drag(flat,(flat.x-b.x-x*b.dir*s)*flat.zoom,(flat.y-aimY(b)-y*s*depth(b.y))*flat.zoom)
            if(trace(flat).t===b){canvas.add(side);break}
          }
        }
      }
    }
    for(const [j,a] of g.targets.entries())seen[j].forEach((hits,k)=>{
      if(hits.size!==(a.radius?2:1))missed.push([a.id,k?'H5 原版':'三维',[...hits]])
    })
  }
  assert.deepEqual(missed,[])
})

for(const variant of variants)test('变体 '+variant+' 各关跨左右与远近分布，不复用前关整套点位',()=>{
  const layouts=levels.map((_,i)=>{
    const {targets}=start(i,0,variant)
    for(const axis of ['x','y']){
      const values=targets.map(a=>a[axis])
      assert(Math.min(...values)<0&&Math.max(...values)>0,levels[i].name+' '+axis)
    }
    const points=new Set(targets.map(a=>targetPoint(a).join(',')))
    assert.equal(points.size,targets.length,levels[i].name)
    return points
  })
  for(const [i,points] of layouts.entries())for(const previous of layouts.slice(0,i))
    assert([...previous].some(p=>!points.has(p)),levels[i].name+' 复用前关全部点位')
})

for(const variant of variants)test('变体 '+variant+' 静态与巡逻目标的部件中心投影不穿过另一只动物',t=>{
  t.mock.method(Math,'random',()=>0)
  const overlaps=new Set()
  for(const i of levels.keys()){
    const g=start(i,0,variant)
    const {origin}=aimRay(g)
    const end=Math.max(0,...g.targets.filter(a=>a.radius).map(a=>a.period))*1000
    for(let ms=0;ms<=end;ms+=250){
      tick(g,ms)
      const parts=scene(g).filter(b=>b.t)
      const angles=g.targets.map(a=>{
        const [x,y,z]=targetPoint(a).map((v,j)=>v-origin[j])
        return [Math.atan2(x,-z),Math.atan2(-y,Math.hypot(x,z))]
      })
      for(const [k,[yaw,pitch]] of angles.entries()){
        for(const [j,[u,v]] of angles.slice(0,k).entries()){
          const dx=Math.atan2(Math.sin(yaw-u),Math.cos(yaw-u))
          assert(Math.hypot(dx,pitch-v)>.12,`${g.targets[k].id}/${g.targets[j].id} ${ms}ms 视角过近`)
        }
      }
      for(const a of g.targets){
        const others=parts.filter(b=>b.t!==a)
        for(const b of parts.filter(b=>b.t===a)){
          aim(g,[b.x,b.y,b.z])
          const hit=trace3d(g,others).t
          if(hit)overlaps.add([a.id,hit.id].sort().join('/'))
        }
      }
    }
  }
  assert.deepEqual([...overlaps],[])
})

test('十关地标几何不同，排除动物、车流、配色及横向平移',()=>{
  const shapes=new Map()
  for(const i of levels.keys()){
    const solids=scene(start(i,0,0)).filter(b=>!b.t&&b.part!=='vehicle'&&b.y>0&&b.h>=3)
    assert(solids.length,levels[i].name)
    const key=JSON.stringify(solids.map(b=>[b.y,b.z,b.w,b.h,b.d,b.shape,b.lean]).sort())
    assert(!shapes.has(key),levels[i].name+' 重复 '+shapes.get(key))
    shapes.set(key,levels[i].name)
  }
})

test('十关动物使用曲面，射线命中躯干中心但不命中外框空角',()=>{
  for(const variant of variants)for(const i of levels.keys()){
    const g=start(i,0,variant),parts=scene(g).filter(b=>b.t)
    for(const b of parts){
      assert.equal(b.shape,'sphere',b.t.id)
      assert.match(b.color,/^#[0-9a-f]{6}$/i)
      assert.equal(b.color,b.t.coat,b.t.id+' 使用实体保护色')
    }
    for(const a of g.targets){
      const b=parts.find(b=>b.t===a&&b.part==='body')
      // 单独将躯干移到相机正前，避免其他部件挡住被测空角。
      const view={layout:true,yaw:0,pitch:0}
      const body={...b,x:0,y:aimRay(view).origin[1],z:-35}
      assert.equal(trace3d(view,[body]).t,a,a.id)
      body.x+=b.w*.45
      body.y+=b.h*.45
      assert.equal(trace3d(view,[body]).t,undefined,a.id)
    }
  }
})

test('三维活体没有专属地影，十关不复用近景整排藏点',()=>{
  for(const i of levels.keys()){
    const layouts=variants.map(v=>{
      const g=start(i,0,v)
      const shapes=scene(g)
      assert(!shapes.some(b=>b.tone===-52&&b.shape==='sphere'&&b.h<.03))
      const rows=new Map()
      const used=new Set()
      for(const t of g.targets){
        assert.match(t.background,/^#[0-9a-f]{6}$/i)
        const foot=t.anchor??[t.x/10,(t.elevation||0)/10,t.y/10-35]
        used.add(foot.join(','))
        const [,y,z]=foot
        if(z< -25||y<=0)continue
        const row=y+','+z
        rows.set(row,(rows.get(row)||0)+1)
        assert(rows.get(row)<3,t.id+' 近景整排藏点')
      }
      return used
    })
    assert(![...layouts[0]].some(p=>layouts.every(set=>set.has(p))),levels[i].name+' 固定藏点')
  }
})

test('伪装取身后的静物，忽略前景。热成像与击倒分别覆盖伪装',()=>{
  const g=start(0,0,0),t=g.targets[0]
  const [x,y,z]=targetPoint(t)
  const block=(k,color)=>({x:x*k,y:12+(y-12)*k,z:z*k,w:4,h:4,d:2,color})
  const color=backdrop(t,[block(.8,'#222222'),block(1.2,'#081f50'),block(2,'#40c808')],'#ffffee')
  assert.equal(color,backdrop(t,[block(1.2,'#081f50')],'#abcdef'))
  assert.notEqual(color,'#ffffee')
  assert.equal(paintCoat(g,t,color),color)
  tick(g,1500)
  const still=pose(g,t).time
  tick(g,5000)
  assert.equal(pose(g,t).time,still)
  tick(g,6700)
  assert.notEqual(pose(g,t).time,still)
  g.heat=1000
  assert.equal(paintCoat(g,t,color),'#ff8d21')
  t.down=true
  assert.equal(paintCoat(g,t,color),null)
})
