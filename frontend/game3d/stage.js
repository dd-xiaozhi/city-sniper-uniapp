import {clamp} from '../game/model.js'
import {aimRay,horizontalFov,project,trace3d,targetPoint} from './camera.js'
import {createRenderer} from './renderer.js'
import {scene} from './scene.js'

// 复用关卡的瞄准坐标，但手势按相机角度换算，镜内灵敏度随视场收窄。
export function pan(g,dx,dy){
  if(g.phase!=='play')return
  const {dir:[x,y,z]}=aimRay(g)
  const step=Math.tan(horizontalFov/2)/(200*g.zoom)
  const pitch=Math.asin(-y)
  if(g.layout){
    g.yaw=clamp(Math.atan2(x,-z)-dx*step/Math.cos(pitch),-1.24,1.24)
    g.pitch=clamp(pitch-dy*step,-.36,.9)
    return
  }
  const yaw=clamp(Math.atan2(x,-z)-dx*step/Math.cos(pitch),-1.12,1.12)
  const radius=110/Math.tan(clamp(pitch-dy*step,.09,.88))
  g.x=radius*Math.sin(yaw)
  g.y=350-radius*Math.cos(yaw)
}

export function createStage(canvas){
  const renderer=createRenderer(canvas)
  return {
    ...renderer,
    resize(w,h){canvas.width=w;canvas.height=h},
    drag:pan,
    trace:g=>trace3d(g,scene(g)),
    offset(g,t){
      const point=targetPoint(t)
      const {dir,origin}=aimRay(g)
      if(dir.reduce((s,v,i)=>s+v*(point[i]-origin[i]),0)<=0)return [Math.sign(-dir[2]*point[0]+dir[0]*point[2])*400,0]
      const aspect=canvas.width/canvas.height
      const [x,y]=project(g,point,aspect)
      return [200*x,-200*y/aspect]
    }
  }
}
