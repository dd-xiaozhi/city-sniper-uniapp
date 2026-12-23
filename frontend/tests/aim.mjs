import {aimRay,horizontalFov,targetPoint} from '../game3d/camera.js'
import {pan} from '../game3d/stage.js'

// 通过实际拖动限位对准目标，支持视平线上方的点。
export function aim3d(g,t,point=targetPoint(t)){
  const {origin,dir}=aimRay(g)
  const [x,y,z]=point.map((v,i)=>v-origin[i])
  const pitch=Math.asin(-dir[1]),yaw=Math.atan2(dir[0],-dir[2])
  const f=200*g.zoom/Math.tan(horizontalFov/2)
  pan(g,(yaw-Math.atan2(x,-z))*f*Math.cos(pitch),(pitch-Math.atan2(-y,Math.hypot(x,z)))*f)
}
