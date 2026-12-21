import test from 'node:test'
import assert from 'node:assert/strict'
import {levels,start,tick,shoot} from '../game/model.js'
import {scene} from '../game3d/scene.js'
import {pan} from '../game3d/stage.js'
import {worldPoint,aimRay,viewProjection,project,trace3d} from '../game3d/camera.js'

const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-5,`${a} ≠ ${b}`)

test('实景中每个目标可命中，头部与躯干可分别瞄准',()=>{
  for(const index of levels.keys()){
    const g=start(index,0)
    const boxes=scene(g)
    for(const t of g.targets){
      const visible=new Set()
      for(const b of boxes.filter(b=>b.t===t)){
        // 将相机到长方体中心的射线延伸至 y=1 的瞄准平面。
        const f=11/(12-b.y)
        g.x=b.x*f*10
        g.y=350+b.z*f*10
        const hit=trace3d(g,boxes)
        if(hit.t===t)visible.add(hit.head?'head':'body')
      }
      assert.ok(visible.has('body'),t.id)
      assert.equal(visible.has('head'),true,t.id)
    }
  }
})

test('十关巡逻路径采样，城市几何不挡住目标中心',()=>{
  for(const index of levels.keys()){
    const g=start(index,0)
    for(let ms=0;ms<15000;ms+=250){
      tick(g,ms)
      const boxes=scene(g)
      for(const t of g.targets){
        g.x=t.x
        g.y=t.y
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
      g.x=t.x
      g.y=t.y
      const point=worldPoint(t.x,t.y)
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
