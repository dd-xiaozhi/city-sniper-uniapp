import {levels,perches,ledges,placements,nooks} from './levels.js'
import {blocks,createTraffic,drive} from './traffic.js'
export {levels}
export const species = {
  lion: { meshScale:1.11, idleMs:3200, fallMs:560, period:12, name:'狮子', color:'#ffb434', scale:1.12 },
  leopard: { meshScale:1, idleMs:2100, fallMs:420, period:9, name:'豹子', color:'#ffcf53', scale:1 },
  dog: { meshScale:.88, idleMs:1600, fallMs:380, period:8, name:'野狗', color:'#bc7046', scale:0.91 },
  bird: { meshScale:1, idleMs:1400, fallMs:360, period:9, name:'飞鸟', color:'#95c9df', scale:.92 },
  cat: { meshScale:.64, idleMs:2300, fallMs:390, period:8, name:'猫', color:'#e2ab76', scale:.81 },
  squirrel: { meshScale:.48, idleMs:1200, fallMs:330, period:7, name:'松鼠', color:'#d88756', scale:.76 },
}
for(const [typeId,s] of Object.entries(species)){
  s.initial={down:false,radius:0,period:s.period,size:1}
  const src='/static/sfx/'+typeId+'-'
  s.sounds=['lion','dog','leopard'].includes(typeId)?{idle:src+'idle.mp3',hit:src+'hit.mp3',down:src+'down.mp3'}:{}
}

// 程序绘制的模型与 HUD 图标共用类型。脚底固定，呼吸只改变竖向比例。
export function pose(g,t){
  const s=species[t.type]
  if(!t.down){
    const breath=t.support==='mural'?0:Math.sin(g.patrolMs*2*Math.PI/s.idleMs)
    // 静伏时每隔几秒换一次姿势，避免整张地图同步挥手。
    const ms=g.patrolMs+t.move*853
    const clock=t.radius||t.swimRadius||t.alert?ms:Math.floor(ms/6000)*1200+Math.min(ms%6000,1200)
    return {height:1+breath*.012,fall:0,time:clock/1000,alert:Math.min(1,(t.alert||0)/600)}
  }
  const ms=880-g.flash
  const fall=clamp((ms-140)/(s.fallMs-140),0,1)
  return {height:1+.12*Math.sin(Math.PI*Math.min(1,ms/140)),fall:fall*fall,time:g.patrolMs/1000,alert:0}
}
export const depth=y=>1+y/345
export const footY=t=>t.stance==='swim'?4:t.stance==='fly'||t.stance==='perch'?9:t.stance==='rest'||t.stance==='curl'?10:t.support?18:16
export const targetScale=t=>species[t.type].scale*(t.size??1)
export const aimY=t=>t.support?t.y-(t.elevation+footY(t)*targetScale(t))*depth(t.y):t.y
// 线稿坐标以脚底为原点，命中只取头部和躯干，不含舞动的四肢。
export function rig(t){
  if(t.stance==='swim')return {chest:18,head:54,r:26}
  if(t.stance==='perch'||t.stance==='fly')return {chest:41,head:83,r:31}
  if(t.stance==='curl'||t.stance==='rest')return {chest:43,head:79,r:30}
  return {chest:78,head:155,r:40}
}
export function hitShape(t){
  const {chest,head,r}=rig(t),unit=footY(t)/chest
  return {head:[0,(chest-head)*unit,r*.21,r*unit],body:[0,0,6,footY(t)*.37]}
}
export const paintCoat=(g,t,base=t.coat)=>t.down?null:g.heat?'#ff8d21':base
export const covers = [[-183,117,65,32],[95,-58,62,24],[310,125,55,32],[-148,-59,61,17]]
export const clamp = (v,l,h) => Math.min(h,Math.max(l,v))
export const focusRule={duration:4000,speed:.2}
export const reloadMs=1200
export const baits={
  meat:{name:'肉块',types:['lion','leopard','dog','cat']},
  grain:{name:'坚果谷物',types:['bird','squirrel']},
  ball:{name:'玩具球',types:['cat','dog']}
}
export function lure(g,kind){
  if(g.phase!=='play'||!g.baitReady||!Object.hasOwn(baits,kind))return 0
  const active=g.targets.filter(t=>!t.down&&baits[kind].types.includes(t.type))
  if(!active.length)return 0
  g.baitReady=g.baitMenu=false
  for(const t of active){
    t.alert=3600
    t.lured=3600
  }
  return active.length
}
export function hasPatrol(g){
  return g.targets.some(t=>!t.down&&t.radius)
}
export function useFocus(g){
  if(g.phase!=='play'||!g.focusReady||!hasPatrol(g))return
  g.focusReady=false
  g.focus=focusRule.duration
}
const ground=['#dec499','#deb084','#b6b6ac','#67b96c','#92cd77','#ffda9c','#3eaaac','#dcb486','#8796a1','#42486c']
export function groundColor(index,y){
  if(index===0)return y< -30?'#dec499':y>80?'#d4b084':'#737e8a'
  return ground[index]
}
function hideTarget(t,index,slot,variant){
  const pattern=(variant+index+slot)%3
  t.coat=groundColor(index,t.y)
  const id=placements[index][variant]?.[slot]
  const point=id>=0&&(ledges[index][id]??nooks[index][id-ledges[index].length])
  if(point){
    const [x,y,z,place,coat]=point
    t.anchor=[x,y,z]
    t.place=place
    t.coat=coat
    t.stance=(slot+variant)%2?'rest':'sit'
    t.radius=0
    return
  }
  if(index===1){
    const colors={ledge:'#998e84',street:'#deb084',mural:'#efab66',awning:'#b13d36',planter:'#ac684c',plaza:'#dc4942',roof:'#f7c37b'}
    t.coat=colors[t.support]
    const offset={mural:8,planter:-12,street:22,awning:10,roof:10}
    t.origin+=variant*(offset[t.support]||0)
    t.x=t.origin
    if(t.type==='bird')t.stance='perch'
    if(t.support==='ledge'&&variant){
      t.x=t.origin=variant===1?-337:-323
      t.stance='curl'
    }
    if(t.carrier&&variant){
      t.anchor=variant===1?[2.8,1.4,-36.6]:[10.81,1.02,-22]
      t.place=variant===1?'路口花丛间':'茶伞下的桌边'
    }
    return
  }
  if(index===0&&slot===0&&variant===2){
    t.anchor=[-14,1.835,-28.48]
    t.coat='#2391a5'
    t.place='蓝车行李架'
    t.stance='rest'
  }else if(index===0&&t.type==='leopard'&&variant){
    const car=variant===1
    t.anchor=car?[7.82,1.835,-28.48]:[16.2,3.96,-45.1]
    t.stance=car?'rest':'curl'
    t.place=car?'红车车顶':'店铺遮阳篷'
    t.coat=car?'#de563c':'#317e79'
  }else if(t.type==='bird'){
    t.radius=0
    t.stance='perch'
    if(pattern===2){
      t.stance='fly'
      t.radius=48
      t.place='上空'
      t.flightX=[0,0,9,-12,14,-8,7,-17,19,-21][index]
      t.anchor=[t.flightX,14+index%4,-32-index]
      t.coat=index===9?'#41315c':['#85c7e6','#f4ad86','#79c5d6','#766895'][levels[index].scene]
    }else{
      const [x,y,z,place,coat]=perches[index][pattern]
      t.anchor=[x,y,z]
      t.place=place
      t.coat=coat
    }
  }else if(t.type==='dog'&&[0,2,4].includes(index)&&slot<4&&variant!==2){
    t.stance='swim'
    t.place='水面'
    t.anchor=[index===0?variant-1:variant*3-3,index===0?-.78:0,index===4?-9.2:-10-index*.6]
    t.waterX=t.anchor[0]
    t.swimRadius=index?1.5:.75
    t.coat=index===0?'#3895a7':'#3697ac'
  }else if(t.type==='cat'&&index===4&&slot===2&&variant!==1){
    t.place='长凳下'
    t.stance='rest'
    t.radius=0
    t.coat='#976644'
    t.size=.72
    t.shelter='bench'
  }else if(!t.radius&&t.type!=='squirrel'&&pattern!==2&&index!==0){
    t.shelter=pattern===0?'stone':'wall'
    t.place=pattern===0?'石墩旁':'黄墙前'
    t.coat=pattern===0?'#96999a':'#e8ba53'
    t.stance=pattern===0?'curl':'sit'
  }else{
    t.place=t.y< -35?'远侧步道':t.y>85?'近处步道':'广场中部'
  }
}
export function start(index=0,now=Date.now(),variant=Math.floor(Math.random()*3)) {
  const level=levels[index]
  const targets=level.targets.map(([id,type,x,y,dir=1,options],i)=>{
    if(index===1&&i===(variant===1?3:6))type='bird'
    if(index>=2&&i>=4)type=['cat','leopard','lion','dog','squirrel'][(i+variant+index)%5]
    const stance=options?.radius?'walk':['stand','rest','sit'][(i+variant)%3]
    const t={id,type,x,y,dir,stance,move:(i*7+index*3+variant*4)%15,origin:x,...species[type].initial,...options}
    hideTarget(t,index,i,variant)
    if(t.anchor&&t.stance!=='fly'&&t.stance!=='swim'&&!t.carrier&&t.anchor[2]>-25){
      // 近景保持可辨，抑制透视放大导致的整只轮廓暴露。
      t.size*=Math.min(1,.62+Math.hypot(t.anchor[0],t.anchor[2])*.008)
    }
    if(index>=2&&!t.anchor){
      const shift=(variant===0?0:variant===1?1:-1)*(index===9?.25:1)
      t.x=t.origin=x+shift*(i%2?8:-7)
      t.y+=shift*(i%3-1)*4
    }
    return t
  })
  return {index,variant,layout:level.layout,targets,left:targets.length,phase:'play',ms:level.seconds*1000,last:now,
    heat:0,heatReady:true,baitReady:true,baitMenu:false,
    x:0,y:0,scope:false,zoom:1,shots:0,hits:0,heads:0,flash:0,notice:'',hint:0,scans:2,intel:2,clue:0,
    focusReady:true,focus:0,patrolMs:0,reload:0,traffic:level.layout&&createTraffic(level.layout)}
}
// 仅由宿主确认完成的激励入口调用。保留本局的命中和关卡状态。
export function revive(g){
  if(g.phase!=='lose'||g.revived)return
  g.revived=true
  g.ms=60000
  g.flash=g.hint=g.clue=g.focus=0
  g.falling=null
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
  g.heat=Math.max(0,g.heat-active)
  g.ms=Math.max(0,g.ms-dt)
  g.flash=Math.max(0,g.flash-dt)
  g.hint=Math.max(0,g.hint-dt)
  g.clue=Math.max(0,g.clue-dt)
  for(const t of g.targets){
    if(t.alert)t.alert=Math.max(0,t.alert-active)
    if(t.lured&&!t.down){
      t.lured=Math.max(0,t.lured-active)
      if(!t.radius&&!t.anchor&&!t.support&&!t.shelter)
        t.x=t.origin+t.dir*6*Math.sin(Math.PI*t.lured/3600)
    }
    if(t.down||(!t.radius&&!t.swimRadius))continue
    const a=g.patrolMs*2*Math.PI/(1000*t.period)
    t.x=t.origin+t.radius*Math.sin(a)
    if(t.anchor){
      t.anchor[0]=t.swimRadius?t.waterX+t.swimRadius*Math.sin(a):t.flightX+(t.x-t.origin)/10
      if(t.stance==='fly')t.anchor[1]=14+g.index%4+1.3*Math.sin(2*a)
    }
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
  for(const other of g.targets){
    if(other!==t&&!other.down&&Math.hypot(other.x-(t?.x??g.x),other.y-(t?.y??g.y))<195)
      other.alert=Math.max(other.alert||0,1500)
  }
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
