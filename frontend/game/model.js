import {levels} from "./levels.js"
import {blocks,createTraffic,drive} from './traffic.js'
export {levels}
export const species = {
  lion: { meshScale:1.11, idleMs:3200, fallMs:560, period:12, name:'狮子', color:'#ffb434', scale:1.12, head:[14,-6,12,12], body:[-6,2,15,9] },
  leopard: { meshScale:1, idleMs:2100, fallMs:420, period:9, name:'豹子', color:'#ffcf53', scale:1, head:[16,-5,8,8], body:[-3,2,17,8] },
  dog: { meshScale:.88, idleMs:1600, fallMs:380, period:8, name:'野狗', color:'#bc7046', scale:0.91, head:[14,-6,9,9], body:[-4,2,15,8] },
}
for(const [typeId,s] of Object.entries(species)){
  s.typeId=typeId
  s.initial={down:false,radius:0,period:s.period,size:1}
  const src='/static/sfx/'+typeId+'-'
  s.sounds={idle:src+'idle.mp3',hit:src+'hit.mp3',down:src+'down.mp3'}
}

// 程序绘制的模型与 HUD 图标共用类型。脚底固定，呼吸只改变竖向比例。
export function pose(g,t){
  const s=species[t.type]
  if(!t.down){
    const breath=t.lamp||t.support==='mural'?0:Math.sin(g.patrolMs*2*Math.PI/s.idleMs)
    return {height:1+breath*.042,fall:0}
  }
  const ms=880-g.flash
  const fall=clamp((ms-140)/(s.fallMs-140),0,1)
  return {height:1+.12*Math.sin(Math.PI*Math.min(1,ms/140)),fall:fall*fall}
}
export const depth=y=>1+y/345
// 相位随走过的距离变化，转身后保持对角足交替着地。
export const gait=t=>(t.x-t.origin)*t.dir*.35
export const footY=t=>!t.support?16:t.stance==='rest'?13:t.stance==='curl'?11:18
export const targetScale=t=>species[t.type].scale*(t.size??1)
export const aimY=t=>t.support?t.y-(t.elevation+footY(t)*targetScale(t))*depth(t.y):t.y
export const hitShape=t=>t.stance==='curl'?{head:[5,2,7,7],body:[-7,-1,10,9]}:species[t.type]
export const covers = [[-183,117,65,32],[95,-58,62,24],[310,125,55,32],[-148,-59,61,17]]
export const clamp = (v,l,h) => Math.min(h,Math.max(l,v))
export const focusRule={duration:4000,speed:.2}
export const reloadMs=1200
export function hasPatrol(g){
  return g.targets.some(t=>!t.down&&t.radius)
}
export function useFocus(g){
  if(g.phase!=='play'||!g.focusReady||!hasPatrol(g))return
  g.focusReady=false
  g.focus=focusRule.duration
}
export function start(index=0,now=Date.now()) {
  const level=levels[index]
  const offset=level.layout?0:Math.floor(Math.random()*3)
  const targets=level.targets.map(([id,type,x,y,dir=1,options],i)=>{
    const stance=options?.radius?'walk':options?.lamp?'rest':['stand','rest','sit'][(i+offset)%3]
    const t={id,type,x,y,dir,stance,origin:x,...species[type].initial,...options}
    if(!t.support)t.blend??=.96
    return t
  })
  return {index,layout:level.layout,targets,left:targets.length,phase:'play',ms:level.seconds*1000,last:now,
    x:0,y:0,scope:false,zoom:1,shots:0,hits:0,heads:0,flash:0,notice:'',hint:0,scans:1,intel:1,clue:0,
    focusReady:true,focus:0,patrolMs:0,reload:0,traffic:level.layout&&createTraffic(level.layout)}
}
// 仅由宿主确认完成的激励入口调用。保留本局的命中和关卡状态。
export function revive(g){
  if(g.phase!=='lose'||g.revived)return
  g.revived=true
  g.ms=60000
  g.flash=g.hint=g.clue=g.focus=0
  g.falling=null
  g.scans=g.intel=1
  g.focusReady=true
  g.phase='pause'
}
export function tick(g,now) {
  const dt=Math.max(0,now-g.last)
  g.last=now
  if(g.phase==='win'||g.phase==='lose'){
    if(g.phase==='win')g.reload=Math.max(0,g.reload-dt)
    if(g.celebrate)g.celebrate=Math.max(0,g.celebrate-Math.max(0,dt-g.flash))
    g.flash=Math.max(0,g.flash-dt)
  }
  if(g.phase!=='play') return
  // 仅减慢效果内的巡逻时间，跨过结束时刻的帧仍按剩余时长正常行走。
  const active=Math.min(dt,g.ms)
  if(active&&g.traffic)drive(g.traffic,active)
  g.reload=Math.max(0,g.reload-active)
  const slow=Math.min(active,g.focus)
  g.patrolMs+=active-slow+slow*focusRule.speed
  g.focus-=slow
  g.ms=Math.max(0,g.ms-dt)
  g.flash=Math.max(0,g.flash-dt)
  g.hint=Math.max(0,g.hint-dt)
  g.clue=Math.max(0,g.clue-dt)
  for(const t of g.targets){
    if(t.down||!t.radius)continue
    const a=g.patrolMs*2*Math.PI/(1000*t.period)
    t.x=t.origin+t.radius*Math.sin(a)
    t.dir=Math.cos(a)>=0?1:-1
  }
  g.zoom+=clamp((g.scope?2.6:1)-g.zoom,-dt/125,dt/125)
  if(!g.ms) g.phase='lose'
}
export function drag(g,dx,dy) {
  if(g.phase!=='play') return
  const [left,right,top,bottom]=g.layout?.bounds||[-355,355,-160,215]
  g.x=clamp(g.x-dx/g.zoom,left,right)
  g.y=clamp(g.y-dy/g.zoom,top,bottom)
}
export function trace(g) {
  if((g.layout?.covers||covers).some(([x,y,w,h])=>g.x>=x&&g.x<=x+w&&g.y>=y&&g.y<=y+h)) return {msg:'被花箱挡住'}
  const car=g.traffic?.cars.find(c=>blocks(c,g.x,g.y,depth(c.y)))
  for(const t of g.targets.slice().sort((a,b)=>b.y-a.y)){
    if(car&&car.y>t.y)break
    if(t.down) continue
    const s=species[t.type]
    const scale=targetScale(t)
    const x=(g.x-t.x)*t.dir/scale,y=(g.y-aimY(t))/scale/depth(t.y)
    const localY=footY(t)+(y-footY(t))/pose(g,t).height
    const inside=([cx,cy,rx,ry])=>((x-cx)/rx)**2+((localY-cy)/ry)**2<=1
    const shape=hitShape(t),head=inside(shape.head)
    if(head||inside(shape.body)) return {t,head,msg:(head?'爆头  ':'命中  ')+s.name}
  }
  return {msg:car?'被车辆挡住':'未命中'}
}
export function shoot(g,now,hitTest=trace) {
  tick(g,now)
  if(g.phase!=='play'||!g.scope||g.reload) return
  const {t,head,msg}=hitTest(g)
  g.notice=msg
  g.shots++
  g.reload=reloadMs
  g.flash=t?880:470
  g.falling=t
  if(t){
    t.down=true
    g.hits++
    if(head) g.heads++
    g.left--
    g.hint=0
    g.clue=0
    if(!g.left){g.phase='win';g.celebrate=2600}
    return t
  }
}
