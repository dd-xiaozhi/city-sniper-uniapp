import {levels,pose} from '../game/model.js'
import {addTarget} from './animals.js'
import {marketProps,lettering} from '../game/market.js'

// 每个街区独立选择路面、石砖、步道、树冠和建筑外墙材质。
const districts=[
  ['#737e8a','#dec499','#d4b084','#5caa65','#f09367','#ffe1ac','#65b8b7'],
  ['#827581','#e3b98c','#dba47a','#8d9d52','#df805a','#edc782','#6f999c'],
  ['#697f89','#cbbba0','#b28c6c','#429f7f','#5ba7b7','#ebc875','#f68354'],
  ['#51556c','#918498','#8e7784','#477673','#696ca1','#b06c83','#517c96']
]
let cachedLevel,city
const paving='#deb084',gold='#ffcf64',mural='#efab66'
const tileStart=-760,tileWidth=39
export function scene(g){
  const level=levels[g.index]
  const palette=districts[level.scene]
  if(cachedLevel!==level){
    city=level.layout?buildMarket(level.layout):buildCity(level,palette)
    cachedLevel=level
  }
  const boxes=city.slice()
  for(const car of g.traffic?.cars||[]){
    for(const [x,b,w,h,d,color] of car.parts){
      boxes.push({x:(car.x+x)/10,y:(b+h/2+1)/10,z:(car.y+x*car.slope)/10-35,
        w:w/10,h:h/10,d:d/10,color,slope:car.slope,part:'vehicle'})
    }
  }
  for(const t of g.targets){
    if(t.down&&!(g.falling===t&&g.flash))continue
    let surface,light=238
    if(t.support&&!t.down){
      if(t.support==='awning')surface=level.layout.shops.find(([x,w])=>Math.abs(t.x-x)<w/2)[4]
      else if(t.support==='lamp')surface=gold
      else if(t.support==='mural')surface=mural
      else surface=paving
      // 店面朝向镜头，地面朝上。巡逻时接近接缝的区域稍暗。
      if(surface!==paving)light=201
      if(t.support==='street')light-=12*Math.cos((t.x-tileStart)*2*Math.PI/tileWidth)
    }
    addTarget(boxes,t,pose(g,t),surface,light)
  }
  return boxes
}

function buildMarket({shops,front,road,branch,trees,lamps}){
  const boxes=[]
  const cream='#fff0cd',glass='#23445a',red='#d74939'
  // 采用商街地面坐标，第三维为离地高度。路面装饰沿道路中心线倾斜。
  function box(x,y,h,w,d,height,color,part,slope=0){
    boxes.push({x:x/10,z:y/10-35,y:h/10,w:w/10,d:d/10,h:height/10,color,part,slope})
  }
  box(0,-320,-5,2200,1340,10,paving)
  for(let x=tileStart;x<780;x+=tileWidth)box(x,100,.04,.6,412,.07,'#c99872','decor')
  for(let y=-89;y<320;y+=33)box(0,y,.1,1620,.6,.08,'#c99872','decor')
  box(branch,-371,.25,84,834,.5,'#46566b','decor')
  for(let y=-730;y<0;y+=47)box(branch,y,.7,2,24,.2,gold,'decor')
  for(let i=1;i<road.length;i++){
    const [a,b]=road[i-1],[x,y]=road[i],s=(y-b)/(x-a)
    const mid=(a+x)/2,v=(b+y)/2
    box(mid,v,.55,x-a,88,.4,'#46566b','decor',s)
    for(const side of [-1,1]){
      if(side<0&&a<=branch&&x>=branch)continue
      box(mid,v+side*43,1,x-a,2,.4,cream,'decor',s)
    }
    for(let u=a+18;u<x-10;u+=42)box(u,b+s*(u-a),1,20,2,.4,gold,'decor',s)
  }
  for(let j=0;j<8;j++)box(branch-35+j*10,-18,1,6,28,.3,cream,'decor')
  for(let j=0;j<8;j++)box(-139,24+j*10,1,26,5,.3,cream,'decor')
  for(let j=-10;j<=10;j++){
    const h=170+65*Math.sin(j*7)
    box(j*113,-564,h/2,106,90,h,'#7f99ae')
    for(let a=-1;a<=1;a++)box(j*113+a*28,-518,h/2,16,3,h-28,'#b3c6cb')
  }
  // 横向转到街区尽头仍可看到街墙，主路两侧留出通车口。
  for(const side of [-1,1]){
    // 两侧临街铺面遮住道路尽头的进出点。
    box(side*700,187,54,490,120,108,'#bc876d')
    box(side*700,187,109,496,124,4,cream)
    for(let j=0;j<8;j++){
      const y=280-j*106,h=130+42*(j%3)
      box(side*1010,y,h/2,88,99,h,'#8b93a5')
      for(const shift of [-31,0,31])box(side*965,y+shift,h/2,3,18,h-30,'#b6c5c7')
    }
    for(const y of [-225,-93,320]){
      box(side*788,y,53,80,112,106,'#bc876d')
      box(side*788,y,106,85,116,5,cream)
      for(const shift of [-32,0,32])box(side*747,y+shift,60,4,19,67,glass)
    }
  }
  for(const [i,[x,w,h,wall,trim,name]] of shops.entries()){
    box(x,front-42,h/2,w,84,h,wall)
    box(x,front-42,h-2,w+3,87,4,cream)
    box(x-w*.32,front-48,h+9,32,31,18,glass)
    box(x-w*.32,front-48,h+19,35,34,3,cream)
    box(x,front+1,25,w-10,3,49,glass)
    for(let u=-w/2+10;u<w/2;u+=26){
      box(x+u,front+3,24,2,3,48,cream)
      box(x+u+8,front+3,34,13,2,16,'#6392a3')
    }
    const columns=Math.floor(w/38)
    for(let j=0;j<columns;j++){
      const u=x+(j-(columns-1)/2)*36
      for(let a=112;a<h-15;a+=42){
        if(i===2&&a<150||i===3&&a>168)continue
        box(u,front+1,a,25,3,29,cream)
        box(u,front+3,a,21,2,25,(j+i+a)%3?glass:gold)
        box(u,front+4,a,2,2,26,cream)
        box(u,front+4,a-15,28,8,3,cream)
      }
    }
    box(x,front+2,78,w-8,5,21,trim)
    if(i===3){
      for(const side of [-1,1])box(x+side*49,front+5,78,52,2,2,gold)
      const digits=['1110111','1010001','1010111','1010100','1110111']
      digits.forEach((row,r)=>[...row].forEach((bit,j)=>{
        if(bit==='1')box(x+(j-3)*3,front+5,84-r*3,3,2,3,cream)
      }))
    }else{
      const word=name.split('/').pop().replace(/ /g,'')
      lettering(word,(u,b,w,h)=>box(x+u,front+5,78+b+h/2,w,1,h,cream))
    }
    const span=w-6
    box(x,front+11,62,span,22,6,trim)
    for(let j=0;j<12;j++){
      const u=x+span*(j-5.5)/12
      box(u,front+22,57,span/12,2,9,j%2?cream:trim)
    }
    if(i===2){
      box(x,front+.5,115,w-12,1,45,mural)
      for(let j=-3;j<=3;j++)box(x+j*27,front+1.2,115,13,.4,18,'#e9a25e')
    }
    if(i===3){
      box(x,front+3,201,67,9,68,trim)
      box(x,front+9,201,55,4,55,cream)
      for(let j=0;j<12;j++){
        const a=j*Math.PI/6
        box(x+22*Math.cos(a),front+12,201+22*Math.sin(a),3,2,3,glass)
      }
      box(x,front+12,210,3,2,19,glass)
      box(x+7,front+12,201,16,2,3,red)
      box(x,front-34,h+6,88,62,12,trim)
      box(x,front-34,h+17,52,42,10,gold)
    }
  }
  for(const {x,y} of lamps){
    box(x,y-4,23,86,5,39,glass)
    box(x,y-1.5,23,80,.15,33,gold)
    for(const side of [-1,1])box(x+side*26,y-2,4,4,5,8,glass)
  }
  for(const {x,y,part,pieces} of marketProps){
    for(const {u,b,w,h,color,d,z,lean} of pieces){
      box(x+u,y+z,b+h/2,w,d,h,color,part)
      if(lean)boxes[boxes.length-1].lean=lean/h
    }
  }
  for(const [x,y] of [[-354,168],[165,175],[-217,216]]){
    box(x,y,6,56,10,12,'#b76041')
    box(x,y,14,55,10,4,'#478860')
  }
  for(const [x,y] of trees){
    box(x+6,y+2,.3,38,24,.2,'#bc866c','decor')
    box(x,y,22,6,6,44,'#885745')
    box(x,y,43,36,31,29,'#327a65')
    box(x-4,y,59,23,21,15,'#84b85f')
    box(x+12,y+4,47,18,19,19,'#60a95f')
  }
  for(const x of [-167,27,305,-530]){
    const y=x<0?-10:-65
    box(x,y,40,2,2,80,glass)
    box(x,y,82,29,4,3,glass)
    for(const side of [-1,1]){
      box(x+side*11,y,72,12,12,16,red)
      box(x+side*11,y,64,8,8,3,gold)
      box(x+side*11,y,59,2,2,8,red)
    }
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
