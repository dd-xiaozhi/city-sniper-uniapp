import {species} from '../game/model.js'

export const horizontalFov=55*Math.PI/180

export function worldPoint(x,y){
  return [x/10,1,y/10-35]
}

export function targetPoint(t){
  const p=worldPoint(t.x,t.y)
  if(t.support){
    const center=t.stance==='curl'?.62:t.stance==='rest'?.77:1.01
    p[1]=t.elevation/10+center*species[t.type].meshScale*t.size
  }
  return p
}

export function aimRay(g){
  const origin=[0,12,0]
  // 高处目标可能越过地平线，不能再用射线和地面的交点表示视角。
  if(g.layout){
    const {yaw=0,pitch=Math.atan2(11,35)}=g
    const r=Math.cos(pitch)
    return {origin,dir:[r*Math.sin(yaw),-Math.sin(pitch),-r*Math.cos(yaw)]}
  }
  const delta=worldPoint(g.x,g.y).map((v,i)=>v-origin[i])
  const length=Math.hypot(...delta)
  return {origin,dir:delta.map(v=>v/length)}
}

// aspect = 画布宽 / 高。右、上、前轴分别作为投影矩阵的行，按 WebGL 列主序存放。
export function viewProjection(g,aspect){
  const {origin,dir:[x,y,z]}=aimRay(g)
  const horizontal=Math.hypot(x,z)
  const rx=-z/horizontal,rz=x/horizontal
  const ux=-rz*y,uy=horizontal,uz=rx*y
  const sx=g.zoom/Math.tan(horizontalFov/2),sy=sx*aspect
  const near=.1,far=300
  const a=(far+near)/(far-near),b=-2*far*near/(far-near)
  const height=origin[1]
  return new Float32Array([
    sx*rx,sy*ux,a*x,x,
    0,sy*uy,a*y,y,
    sx*rz,sy*uz,a*z,z,
    0,-height*sy*uy,b-height*a*y,-height*y
  ])
}

export function project(g,[x,y,z],aspect){
  const m=viewProjection(g,aspect)
  const row=i=>x*m[i]+y*m[i+4]+z*m[i+8]+m[i+12]
  const w=row(3)
  return [row(0)/w,row(1)/w]
}

function distance({origin,dir},box){
  if(box.lean){
    origin=[origin[0]-box.lean*(origin[1]-box.y),origin[1],origin[2]]
    dir=[dir[0]-box.lean*dir[1],dir[1],dir[2]]
  }
  // 还原渲染器对车体做的 z += slope * dx，保留射线参数供最近面比较。
  if(box.slope){
    origin=[origin[0],origin[1],origin[2]-box.slope*(origin[0]-box.x)]
    dir=[dir[0],dir[1],dir[2]-box.slope*dir[0]]
  }
  const center=[box.x,box.y,box.z],size=[box.w,box.h,box.d]
  let enter=-Infinity,exit=Infinity
  for(let i=0;i<3;i++){
    const delta=center[i]-origin[i],half=size[i]/2
    if(dir[i]===0){
      if(Math.abs(delta)>half)return Infinity
      continue
    }
    const a=(delta-half)/dir[i],b=(delta+half)/dir[i]
    enter=Math.max(enter,Math.min(a,b))
    exit=Math.min(exit,Math.max(a,b))
    if(enter>exit||exit<=0)return Infinity
  }
  return enter>0?enter:exit
}

export function trace3d(g,boxes){
  const ray=aimRay(g)
  let nearest=Infinity,hit
  for(const box of boxes){
    if(box.part==='decor'||box.t?.down)continue
    const d=distance(ray,box)
    if(d<nearest){
      nearest=d
      hit=box
    }
  }
  if(!hit)return {msg:'未命中'}
  const {t,part}=hit
  if(part==='vehicle')return {msg:'被车辆挡住'}
  if(!t)return {msg:'被遮挡'}
  const head=part==='head'
  return {t,head,msg:(head?'爆头  ':'命中  ')+species[t.type].name}
}
