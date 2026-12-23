import test from 'node:test'
import assert from 'node:assert/strict'
import {levels,start,tick,shoot} from '../game/model.js'
import {scene} from '../game3d/scene.js'
import {pan} from '../game3d/stage.js'
import {targetPoint,aimRay,viewProjection,project,trace3d} from '../game3d/camera.js'
import {aim3d} from './aim.mjs'

const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-5,`${a} ≠ ${b}`)

test('灯下踪影屋顶和窄台真实承重，墙绘贴立面，镜头可抬过水平线',()=>{
  const g=start(1,0),boxes=scene(g)
  for(const i of [3,6]){
    const t=g.targets[i]
    const parts=boxes.filter(b=>b.t===t)
    const bottom=Math.min(...parts.map(b=>b.y-b.h/2))
    assert.ok(bottom>5)
    const base=boxes.find(b=>!b.t&&Math.abs(b.y+b.h/2-bottom)<1e-5&&
      Math.abs(b.x-t.x/10)<b.w/2&&Math.abs(b.z-(t.y/10-35))<b.d/2)
    assert.ok(base,t.id)
    for(const b of parts.filter(b=>b.y-b.h/2<bottom+.001)){
      assert.ok(Math.abs(b.x-base.x)+b.w/2<=base.w/2)
      assert.ok(Math.abs(b.z-base.z)+b.d/2<=base.d/2)
    }
  }
  const mural=boxes.filter(b=>b.t===g.targets[2])
  assert.ok(mural.length>5&&mural.every(b=>b.d<.06))
  pan(g,0,500)
  assert.ok(aimRay(g).dir[1]>0)
})

test('实景中每个目标可命中，头部与躯干可分别瞄准',()=>{
  for(const index of levels.keys()){
    const g=start(index,0)
    const boxes=scene(g)
    for(const t of g.targets){
      const visible=new Set()
      for(const b of boxes.filter(b=>b.t===t)){
        aim3d(g,t,[b.x,b.y,b.z])
        const hit=trace3d(g,boxes)
        if(hit.t===t)visible.add(hit.head?'head':'body')
      }
      assert.ok(visible.has('body'),t.id)
      assert.equal(visible.has('head'),true,t.id)
    }
  }
})

test('第二关花箱只遮下缘，墙绘外与灯箱边缘不计命中',()=>{
  const g=start(1,0),boxes=scene(g)
  const dog=g.targets[4]
  const legs=boxes.filter(b=>b.t===dog&&b.y<.15)
  assert.ok(legs.some(b=>{
    aim3d(g,dog,[b.x,b.y,b.z])
    return trace3d(g,[b]).t===dog&&trace3d(g,boxes).msg==='被遮挡'
  }))
  aim3d(g,dog)
  assert.equal(trace3d(g,boxes).t,dog)
  for(const [i,point] of [[2,[-18.85,11.5,-45.4]],[0,[-28.65,2.2,-36.6]]]){
    aim3d(g,g.targets[i],point)
    assert.equal(trace3d(g,boxes).msg,'被遮挡')
  }
})

test('第二关野狗四足交替抬落，暂停不换步',()=>{
  const g=start(1,0),dog=g.targets[1]
  const feet=()=>scene(g).filter(b=>b.t===dog&&b.y<.3&&b.w>b.h).map(b=>b.y-b.h/2)
  const first=feet()
  assert.equal(first.length,4)
  assert.equal(first.filter(y=>y>.01).length,2)
  tick(g,400)
  assert.deepEqual(feet().map(y=>y>.01),first.map(y=>y<=.01))
  const frozen=feet()
  g.phase='pause'
  tick(g,3000)
  assert.deepEqual(feet(),frozen)
})

test('十关巡逻路径采样，城市几何不挡住目标中心',ctx=>{
  // 用低顶小车检查静态视线，高车挡枪和恢复由 traffic.test.mjs 验证。
  ctx.mock.method(Math,'random',()=>0)
  for(const index of levels.keys()){
    const g=start(index,0)
    for(let ms=0;ms<15000;ms+=250){
      tick(g,ms)
      const boxes=scene(g)
      for(const t of g.targets){
        aim3d(g,t)
        assert.equal(trace3d(g,boxes).t,t,t.id+' @ '+ms)
      }
    }
  }
})

test('三维相机拖动限位、暂停冻结、开镜减速和遮挡空枪',()=>{
  const g=start(0,0)
  pan(g,100,0)
  const normal=g.x
  g.x=g.y=0
  g.scope=true
  tick(g,300)
  pan(g,100,0)
  assert.ok(g.x<0&&g.x>normal)
  pan(g,5000,5000)
  const ray=aimRay(g)
  assert.ok(ray.dir.every(Number.isFinite))
  g.phase='pause'
  pan(g,-100,-100)
  assert.deepEqual(aimRay(g),ray)
  g.phase='play'
  g.x=g.targets[0].x
  g.y=g.targets[0].y
  const wall={x:-5.75,y:6.5,z:-20.75,w:5,h:5,d:1}
  shoot(g,400,state=>trace3d(state,[...scene(state),wall]))
  assert.equal(g.notice,'被遮挡')
  assert.equal(g.left,3)
  assert.equal(g.shots,1)
})

test('透视投影方向、水平视场角、画面比例和放大倍率',()=>{
  const g=start()
  const {dir,origin}=aimRay(g)
  assert.deepEqual(origin,[0,12,0])
  close(Math.hypot(...dir),1)
  assert.ok(viewProjection(g,.5) instanceof Float32Array)
  const width=Math.hypot(11,35)*Math.tan(55*Math.PI/360)
  const edge=[width,1,-35]
  close(project(g,edge,.5)[0],1)
  const up=[0,1-dir[2]*width,-35+dir[1]*width]
  close(project(g,up,.5)[1],.5)
  g.zoom=2.6
  close(project(g,edge,.5)[0],2.6)
  close(project(g,up,1)[1],2.6)
})

test('每关初始位置均在对应视角的中心射线上，开镜不改变准星',()=>{
  for(const index of levels.keys()){
    const g=start(index)
    for(const t of g.targets){
      aim3d(g,t)
      const point=targetPoint(t)
      const {dir,origin}=aimRay(g)
      const length=Math.hypot(...point.map((v,i)=>v-origin[i]))
      point.forEach((v,i)=>close(origin[i]+length*dir[i],v))
      for(const zoom of [1,2.6]){
        g.zoom=zoom
        const [x,y]=project(g,point,9/16)
        close(x,0)
        close(y,0)
      }
    }
  }
})

test('最近可见表面决定命中，忽略装饰、倒下目标、镜后及射线外物体',()=>{
  const g=start()
  const t=g.targets[0]
  const head={x:0,y:1,z:-35,w:1,h:1,d:1,t,part:'head'}
  const wall={x:0,y:6.5,z:-17.5,w:2,h:2,d:1}
  const behind={...wall,y:17.5,z:17.5}
  assert.equal(trace3d(g,[head,wall]).msg,'被遮挡')
  assert.equal(trace3d(g,[wall,head]).msg,'被遮挡')
  assert.equal(trace3d(g,[behind,{...wall,x:5}]).msg,'未命中')
  const hit=trace3d(g,[{...wall,part:'decor'},{...wall,t:{down:true}},head])
  assert.equal(hit.t,t)
  assert.equal(hit.head,true)
  assert.equal(trace3d(g,[{...head,part:'body'}]).head,false)
})
