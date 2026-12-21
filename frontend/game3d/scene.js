import {levels,pose} from '../game/model.js'
import {addTarget} from './animals.js'

// 每个街区独立选择路面、石砖、步道、树冠和建筑外墙材质。
const districts=[
  ['#737e8a','#dec499','#d4b084','#5caa65','#f09367','#ffe1ac','#65b8b7'],
  ['#827581','#e3b98c','#dba47a','#8d9d52','#df805a','#edc782','#6f999c'],
  ['#697f89','#cbbba0','#b28c6c','#429f7f','#5ba7b7','#ebc875','#f68354'],
  ['#51556c','#918498','#8e7784','#477673','#696ca1','#b06c83','#517c96']
]
let cachedLevel,city
export function scene(g){
  const level=levels[g.index]
  const palette=districts[level.scene]
  if(cachedLevel!==level){
    city=buildCity(level,palette)
    cachedLevel=level
  }
  const boxes=city.slice()
  for(const t of g.targets){
    if(t.down&&!(g.falling===t&&g.flash))continue
    addTarget(boxes,t,pose(g,t))
  }
  return boxes
}

function buildCity(level,p){
  const boxes=[]
  const night=level.scene===3
  const white=night?'#bfaabb':'#fff1cc',glass=night?'#283354':'#36546b'
  const lane=level.avenue/10
  function box(x,y,z,w,h,d,color,part){boxes.push({x,y,z,w,h,d,color,part})}
  const paint=(x,z,w,d,color)=>box(x,.012,z,w,.02,d,color,'decor')
  function tower(x,z,w,h,i){
    const wall=p[4+i%3]
    const trim=['#c95240','#2b7975','#304e72'][i%3]
    box(x,h/2,z-4,w,h,8,wall)
    box(x,h,z-4,w+.5,.38,8.5,white)
    box(x-1,h+1,z-4,w*.42,2,3,trim)
    box(x,h+.7,z-4,w*.5,.35,3.4,wall)
    box(x,2,z,w-.7,3.8,.27,glass)
    for(const shift of [-.31,0,.31]){
      box(x+shift*w,1.8,z+.15,.2,3.6,.19,white)
      for(let y=6;y<h-1;y+=3.8){
        const light=night&&Math.sin(shift*23+y+i)>0
        box(x+shift*w,y,z+.06,w*.2,2.1,.22,light?'#ffcb77':glass)
        box(x+shift*w,y-1,z+.2,w*.24,.19,.49,white)
      }
    }
    for(let j=0;j<10;j++)box(x+w*(j-4.5)/10,3.68,z+.75,w/10,.55,1.68,j%2?trim:white)
    box(x,4.32,z+.11,w-.54,.78,.42,trim)
    for(const side of [-1,1]){
      box(x+side*w*.42,4.3,z+.35,.4,.4,.08,white)
      box(x+side*w*.43,h+1.2,z-5,.13,2.3,.13,glass)
    }
    box(x,4.32,z+.35,w*.34,.17,.1,white)
    box(x,1.65,z+.21,.18,3.3,.12,white)
    for(const shift of [-.16,.16])box(x+shift*w,1.73,z+.15,.075,3.23,.13,white)
    // 侧面带状窗沿街内延伸
    for(let y=6;y<h-1;y+=3.8)box(x,y,z-4,w+.06,1.56,5.7,glass)
  }
  function tree(x,z,k){
    paint(x+.43*k,z-.2*k,2.98*k,1.55*k,night?'#706980':'#ad9875')
    box(x,1.6*k,z,.43*k,3.2*k,.43*k,'#794d43')
    box(x,3.5*k,z,2.65*k,2.22*k,2.43*k,p[3])
    box(x-.36*k,4.74*k,z,1.86*k,1.11*k,1.91*k,night?'#638676':'#94c959')
    box(x+.93*k,3.6*k,z+.12*k,1.24*k,1.41*k,1.67*k,night?'#326358':'#39865a')
  }
  function car(x,z,color){
    paint(x,z,4.96,2.33,'#404759')
    box(x,.7,z,4.7,.87,2.12,color)
    box(x-.18,1.38,z,2.85,.76,1.93,glass)
    box(x-.18,1.76,z,2.97,.15,2,color)
    box(x-.18,1.40,z,.15,.68,2,color)
    for(const i of [-1,1]){
      box(x+1.43*i,.39,z,.73,.74,2.2,'#263143')
      box(x+1.43*i,.39,z,.42,.42,2.24,'#9baeba')
      box(x+2.12*i,.82,z,.4,.25,2.16,i>0?'#fff5b6':'#e4443c')
    }
  }
  function lamp(x,z){
    box(x,2.35,z,.14,4.7,.14,'#344860')
    box(x,4.65,z+.45,.26,.18,1.1,'#344860')
    box(x,4.53,z+1,.53,.16,.76,'#fff7b9')
    box(x,.32,z,.39,.64,.39,'#475a6a')
  }
  function boat(x,z){
    const accent=level.scene===2?'#ef963f':'#da5142'
    box(x,-.43,z,5.6,.61,1.8,'#233f58')
    box(x,-.08,z,6.1,.24,1.92,white)
    box(x,.11,z,6.2,.18,1.95,accent)
    box(x-.35,.64,z,3.45,.91,1.59,white)
    for(let i=-1;i<=1;i++)box(x-.35+i,.72,z,.82,.53,1.64,glass)
    box(x-.35,1.17,z,3.84,.18,1.86,accent)
    box(x-.58,1.55,z,.13,.81,.13,white)
    box(x-.27,1.81,z,.65,.31,.1,accent)
    for(const end of [-1,1])box(x+end*2.38,.41,z,.5,.51,1.15,'#2f5165')
  }
  for(const [,,u,v,,options] of level.targets){
    if(!options?.lamp)continue
    // 灯面位于动物后方，沿视线校正偏移，边框不计为动物。
    const z=v/10-36,x=u/10*(1-1/(z+1))
    box(x,1.48,z,6,2.92,.22,'#263f55')
    box(x,1.53,z+.13,5.76,2.54,.07,'#ffcf57')
    box(x,2.69,z+.18,5.54,.08,.04,'#fff4b1')
  }
  box(0,-.52,-70,220,1,64,p[1])
  box(0,-.5,-41.5,170,1,7,p[1])
  box(0,-.5,-32.5,170,1,11,p[0])
  box(0,-.5,-22.5,170,1,9,p[2])
  box(lane,-.49,-68,13,1,60,p[0])
  // 主街两侧保留车道入口，避免远侧人行道目标落到异色路面。
  box(lane,.02,-41.5,13,.04,7,p[1],'decor')
  for(let i=0;i<9;i++)paint(lane,-47-i*5,.23,2.6,'#f5c757')
  for(let i=-12;i<=12;i++){
    const x=i*4
    paint(x,-36.7,2,.15,'#f5cc70')
    paint(x,-25.7,.034,2.43,'#917975')
    paint(x,-19.25,.034,2.43,'#917975')
    if(Math.abs(x-lane)>8){
      box(x,.06,-38,3.91,.12,.29,white)
      box(x,.05,-27,3.91,.1,.29,white)
    }
  }
  for(let i=0;i<8;i++)paint(lane,-37+i*1.33,3.5,.57,white)
  for(let i=-8;i<=8;i++){
    const x=i*10+lane
    const h=15+Math.sin(i*17+level.scene)*9+Math.abs(i%2)*9
    box(x,h/2,-92,9.5,h,10,night?'#343e68':'#79abc6')
    box(x,h+1,-92,5,2,6,night?'#485884':'#93c3cb')
    for(let j=0;j<3;j++)box(x+j*2.6-2.6,h*.47,-86.9,1.36,h*.83,.28,night?'#59608b':'#97c6da')
  }
  for(const side of [-1,1]){
    for(let i=0;i<5;i++){
      const x=lane+side*(13+i*12)
      const h=10+((i*2+level.scene+side+2)%4)*3.8
      tower(x,-46,11.8,h,i+(side+1)+level.scene)
      tree(x+side*5,-44.4,.92+(i%2)*.2)
      if(i%2===0)lamp(x-side*4,-44.6)
    }
    for(let j=0;j<3;j++){
      tower(lane+side*13,-57-j*10,12,13+3*j,j+level.scene)
      tree(lane+side*5.5,-52-j*10,.8)
    }
    tower(side*46,-32,14,21,level.scene)
    tower(side*44,-20,12,14,level.scene+1)
    for(let i=0;i<4;i++)tree(side*37,-27-i*4,.98)
    lamp(side*35,-26)
  }
  // 平行停靠的汽车低于穿过其上方、指向远街的视线。
  car(8,-28.48,'#de563c')
  car(-14,-28.48,'#2391a5')
  car(32,-28.48,'#f1b735')
  car(-35,-36.6,'#69b6b0')
  for(const x of [-31,-18,14,30]){
    box(x,.38,-19,3.6,.76,1.16,'#b26547')
    box(x,.91,-19,3.5,.5,1.05,p[3])
  }
  for(let i=-9;i<=9;i++)box(i*4,.54,-18,.15,1.08,.15,glass)
  box(0,1.1,-18,72,.13,.15,glass)
  box(0,-1.28,-9,180,1,18,night?'#294466':'#3895a7')
  for(let i=0;i<18;i++)box((i*13)%47-23,-.77,-17+i%6*1.4,1+i%4,.03,.14,night?'#4a6082':'#6bc5cb','decor')
  boat(level.scene===2?1.5:-4.2,-13)
  for(let i=-3;i<=3;i++){
    const x=i*16+6
    box(x,-.42,-14.6,2.35,.58,7,'#956348')
    for(let n=0;n<10;n++)box(x,-.1,-17.8+.71*n,2.42,.12,.63,'#c98b59')
    for(const side of [-1,1]){
      box(x+side*1.16,-.16,-11.35,.31,1.28,.32,'#694734')
      box(x+side*1.16,.51,-11.35,.36,.1,.38,white)
    }
  }
  return boxes
}
