import {perches,ledges,nooks} from '../game/levels.js'
import {levels,pose} from '../game/model.js'
import {backdrop} from './camera.js'
import {addTarget} from './animals.js'
import {venue,furnishings,wheel} from './venues.js'
import {nightCity,streetSigns} from './skyline.js'
import {crowd} from './crowd.js'
import {marketProps,lettering} from '../game/market.js'

// 每个街区独立选择路面、石砖、步道、树冠和建筑外墙材质。
const districts=[
  ['#737e8a','#dec499','#d4b084','#5caa65','#f09367','#ffe1ac','#65b8b7'],
  ['#827581','#e3b98c','#dba47a','#8d9d52','#df805a','#edc782','#6f999c'],
  ['#697f89','#cbbba0','#b28c6c','#429f7f','#5ba7b7','#ebc875','#f68354'],
  ['#51556c','#918498','#8e7784','#477673','#696ca1','#b06c83','#517c96']
]
let cachedLevel,city
function shelters(boxes,g){
  const box=(x,y,z,w,h,d,color,part='prop',shape,lean)=>boxes.push({x,y,z,w,h,d,color,part,shape,lean})
  if(g.index===1){
    streetSigns(1,box)
    // 石台两侧的街花和路边座位，避开车辆及行人的移动范围。
    for(const x of [-32.8,2.8,28.5]){
      box(x,.7,-36.6,5.7,1.4,1.5,'#998e84')
      for(const side of [-1,1]){
        box(x+side*2,1.82,-36.6,1.2,.84,1.36,'#996145')
        box(x+side*2,2.61,-36.6,1.62,1.22,1.35,'#588444','prop','sphere')
        box(x+side*2,3.16,-36.3,.46,.51,.45,'#ffd551','prop','sphere')
      }
    }
    for(const [x,z,shade] of [[-16,-19,'#338984'],[10,-22,'#bf5045'],[32,-19,'#db934c'],[-4,-25,'#498b90']]){
      box(x,1.54,z,.12,3.08,.12,'#573832')
      box(x,3,z,4.68,1.08,4.68,shade,'prop','sphere')
      box(x,3.53,z,.36,.15,.36,'#f8deb1')
      box(x,.93,z,2.28,.18,1.44,'#ffd8a4')
      for(const side of [-1,1]){
        box(x+side*1.64,.34,z,.71,.68,.91,shade)
        box(x+side*1.97,1,z,.12,.76,.91,shade)
      }
    }
    for(const x of [-21.1,-17.1,8.3,12.7,36.6,40.9]){
      const y=x<0?9.7:x<15?6.5:18.3
      const z=x<15?-44.2:-46.15
      box(x,y+.24,z,1.01,.49,.54,'#aa6748')
      box(x+.11,y+.75,z,1.38,1.02,.72,'#488153','prop','sphere')
    }
    box(-20.1,9.59,-44.8,4,.22,1.68,'#efab66')
    return
  }
  for(const [x,y,z,,coat] of [...perches[g.index],...ledges[g.index]]){
    // 独立的檐板和托架与藏点共用坐标，空位也保留，不能用设施猜目标。
    if(z>=-40&&y<5)continue
    const side=Math.round(Math.abs(x+z))%2?1:-1
    const edge=x+.97*side+.46*x/z
    if(g.index===4){
      for(const k of [0,1,2])box(edge+side*k*.34,y+.57+k*.37,z+.46,1.32,1.44,1.06,
        k===1?'#548d49':'#387349','prop','sphere')
    }else if(g.index===7){
      box(edge,y+.86,z+.46,1.08,1.72,.38,'#913e32')
      for(const k of [0,1,2])box(edge,y+.24+k*.63,z+.46,1.29,.15,.67,'#20736e')
    }else if(g.index===3||g.index===6){
      box(edge,y+.83,z+.46,.14,1.66,.2,'#8798af')
      box(edge+.41*side,y+1.23,z+.46,1.4,.76,.14,coat)
      box(edge+.41*side,y+1.13,z+.55,1.4,.16,.05,'#f2e5cb')
    }else if(g.index===5||g.index===2&&y<10){
      for(const k of [0,1]){
        const dx=edge+side*.48*k
        box(dx,y+.59+k*.93,z+.34,1.16,1.11,.47,k?'#e7b267':coat)
        box(dx+.28,y+.59+k*.93,z+.81,.19,1.11,.06,'#d8d3bd')
      }
    }else{
      const metal=g.index===9?'#374866':'#536873'
      box(edge,y+.67,z+.46,1.22,1.34,.42,metal)
      for(const k of [0,1,2])box(edge,y+.4+k*.31,z+.69,.97,.085,.08,coat)
      box(edge+.51*side,y+1.6,z+.46,.13,.58,.15,metal)
    }
    box(x,y-.1,z-.35,3.16,.2,2,coat)
    for(const side of [-1,1])box(x+side*1.08,y-.48,z-.7,.12,.76,1.05,coat)
  }
  if(g.index===4){
    for(const [x,y,z] of ledges[4].slice(4)){
      box(x,y/2,z-.6,.47,y,1.02,'#704936')
      box(x,y-.21,z,4.15,.42,2.3,'#996a41')
      box(x+.6,y+1.2,z-2.65,4.8,4.2,3.63,'#4c8151','prop','sphere')
    }
  }
  if(g.index===5){
    for(const i of [2,3,9]){
      const [x,y,z]=ledges[5][i]
      for(const side of [-1,1])box(x+side*1.08,y/2,z-.7,.29,y,.41,'#378e97')
      box(x,y-.4,(z-75)/2,1.7,.24,z+75,'#3c8594')
    }
  }
  if(g.index===8)for(const [x,y,z] of ledges[8].slice(11,13)){
    box(x,y/2,z-.4,.4,y,.5,'#365571')
    box(x,y-.12,z-.4,3.6,.24,.85,'#365571')
  }
  if(g.index===9)for(const side of [-1,1]){
    box(side*44,17.65,-34,5.4,.4,5.5,'#384769')
    box(side*44,17.92,-31.4,5.5,.12,.18,'#5efffa')
    for(const dx of [-1,1])box(side*(44+dx),18.35,-35,1.83,1.1,1.65,'#196451','prop','sphere')
  }
  // 支撑、靠背、侧翼和矮前沿都参与深度测试。面向观察点留出头身窗口。
  for(const [x,y,z,,coat,kind] of nooks[g.index]){
    const edge=g.index===9?'#6272a2':'#e0c39c'
    const part=(u,v,q,w,h,d,c=coat,shape)=>box(x+u-q*x/-z,y+v,z+q,w,h,d,c,'prop',shape)
    part(0,-y/2,0,3.9,y,2.25)
    const side=(Math.abs(Math.round(x+z))%2?1:-1)
    // 前景错开中线，保留头身中心，不把动物夹在成对的立柱中间。
    if(kind==='garden'||kind==='reel'){
      part(.94*side,.66,.88,1.35,1.44,.54,coat,'sphere')
      part(-1.34*side,.24,.79,1.15,.52,.62,coat,'sphere')
    }else if(kind==='rack'||kind==='bay'){
      part(.65*side,1.52,1.12,.24,3.05,.18,coat)
      part(1.16*side,.61,.97,1.61,1.22,.21,coat)
      part(1.16*side,1.23,.97,1.64,.09,.26,edge)
    }else{
      part(.95*side,.51,.82,1.28,1.02,.24,coat)
      part(1.26*side,1.28,.83,.75,.57,.36,coat)
      part(1.26*side,1.29,1.03,.54,.1,.06,edge)
    }
    if(kind==='garden'){
      for(const s of [-1,1]){
        part(s*1.32,.67,.15,1.35,s===side?2.24:1.46,1.35,coat,'sphere')
        part(s*.74,1.1,-1.13,2.48,2.64,1.31,coat,'sphere')
        for(let j=-1;j<=1;j++)part(s*1.32+j*.39,1.22+.16*(j+1),.63,.25,.32,.27,j?edge:'#d36951','sphere')
      }
    }else if(kind==='reel'){
      for(const s of [-1,1]){
        part(s*1.47,.82,0,1.05,s===side?1.6:1.2,1.62,coat,'sphere')
        for(const v of [.18,1.42])part(s*1.47,v,0,1.34,.26,1.81,edge,'sphere')
      }
      part(0,.86,-1.32,3.7,1.72,.56)
      for(const v of [.52,.81,1.1])part(side*1.47,v,.74,.76,.08,.08,edge)
    }else if(kind==='steps'||kind==='stack'){
      for(let i=0;i<3;i++){
        const h=kind==='steps'?.46+i*.42:1.3+i*.28
        part(0,h/2,-1.36-i*.58,4.4,h,.58)
        part(0,h,-1.36-i*.58,4.4,.07,.6,edge)
      }
      for(const s of [-1,1])part(s*1.48,.48,0,1.04,.96,.89)
      if(kind==='stack'){
        for(const s of [-1,1])part(s*1.48,.5,.45,.14,.96,.05,edge)
        part(side*1.45,1.3,-.26,.93,.7,.64)
      }else{
        for(let i=0;i<3;i++)part(side*1.78,.54+i*.22,-i*.72,.1,1.08+i*.44,.1,edge)
        part(side*1.78,1.66,-.74,.13,.12,2.12,edge)
      }
    }else{
      const rack=kind==='rack'
      part(0,1.5,-1.15,4.08,3,.32)
      for(const s of [-1,1]){
        part(s*1.84,1.5,0,.18,3,2.35)
        part(s*1.45,.48,0,.72,.96,1.62,rack?edge:coat)
      }
      part(0,3.1,0,4.42,.22,2.72,edge)
      if(rack){
        for(let i=-2;i<=2;i++){
          part(i*.77,3.56,0,.68,.75,1.08,i%2?coat:edge)
          part(i*.77,3.58,.56,.32,.15,.04,i%2?edge:coat)
        }
      }else{
        part(0,3.21,0,4.56,.4,2.86,coat,'sphere')
        for(let i=-3;i<=3;i++)part(i*.6,3.14,1.27,.61,.16,.31,i%2?edge:coat)
      }
    }
    part(0,.17,.96,3.94,.34,.27,kind==='garden'?'#795338':coat)
  }
  const decoys=g.index>=2?[
    {x:-188,y:154,shelter:'stone',coat:'#96999a'},
    {x:185,y:163,shelter:'bench',coat:'#925935'},
    {x:g.index%2?-389:389,y:46,shelter:'wall',coat:'#e8ba53'}
  ]:[]
  for(const t of g.targets.concat(decoys)){
    const x=t.x/10,z=t.y/10-35
    if(t.shelter==='stone'){
      box(x+.82+.62*x/z,.45,z+.62,1.22,.88,.54,t.coat,'prop','sphere')
      for(const s of [-1,1]){
        const u=x+2.66*s
        box(u,.21,z,1.48,.42,1.36,t.coat)
        box(u,.7,z,1.44,1.16,1.26,t.coat,'prop','sphere')
      }
    }else if(t.shelter==='wall'){
      box(x-1.14+.35*x/z,.72,z+.35,1.05,1.44,.42,t.coat)
      box(x-1.14+.35*x/z,1.48,z+.35,1.24,.11,.57,'#bd914e')
      box(x,1.35,z-1.28,5.8,2.7,.33,t.coat)
      box(x,2.75,z-1.28,6,.12,.56,'#ffde8e')
      for(const s of [-1,1])box(x+2.74*s,1.32,z-1.27,.25,2.64,.52,'#996031')
    }else if(t.shelter==='bench'){
      for(const s of [-1,1])box(x+1.58*s,.65,z-.22,.18,1.3,1.16,'#423739')
      for(let i=0;i<4;i++)box(x,1.32,z-.68+i*.29,3.88,.12,.25,t.coat)
      for(const y of [1.65,2])box(x,y,z-.74,3.86,.29,.15,t.coat)
    }
  }
}
const paving='#deb084',gold='#ffcf64',mural='#efab66'
const tileStart=-760,tileWidth=39
export function scene(g){
  const level=levels[g.index]
  const palette=districts[level.scene]
  if(cachedLevel!==g.targets){
    city=level.layout?buildMarket(level.layout):buildCity(level,palette,g.index)
    shelters(city,g)
    const sky=g.index===9?'#302341':['#aed6dc','#efb38b','#90d5df','#997690'][level.scene]
    for(const t of g.targets)t.background=backdrop(t,city,sky)
    cachedLevel=g.targets
  }
  const boxes=city.slice()
  if(g.index===5)wheel(boxes,g.patrolMs)
  crowd(boxes,g)
  for(const car of g.traffic?.cars||[]){
    for(const [x,b,w,h,d,color] of car.parts){
      boxes.push({x:(car.x+x)/10,y:(b+h/2+1)/10,z:(car.y+x*car.slope)/10-35,
        w:w/10,h:h/10,d:d/10,color,slope:car.slope,part:'vehicle'})
    }
  }
  for(const t of g.targets){
    if(t.down&&!(g.falling===t&&g.flash))continue
    addTarget(boxes,t,pose(g,t))
  }
  return boxes
}


function buildMarket({shops,front,road,branch,trees,lamps}){
  const boxes=[]
  const cream='#fff0cd',glass='#23445a',red='#d74939'
  // 采用商街地面坐标，第三维为离地高度。路面装饰沿道路中心线倾斜。
  function box(x,y,h,w,d,height,color,part,slope=0,shape){
    boxes.push({x:x/10,z:y/10-35,y:h/10,w:w/10,d:d/10,h:height/10,color,part,slope,shape})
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
      digits.forEach((row,r)=>Array.from(row).forEach((bit,j)=>{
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
    if(part==='person')continue
    for(const {u,b,w,h,color,d,z,lean} of pieces){
      box(x+u,y+z,b+h/2,w,d,h,color,part)
      if(lean)boxes[boxes.length-1].lean=lean/h
    }
  }
  for(const [x,y] of [[-354,168],[165,175],[-217,216]]){
    box(x,y,6,56,10,12,'#b76041')
    box(x,y,14,55,10,4,'#478860')
  }
  // 广场前沿的成组花槽与木椅。
  for(let i=-5;i<=5;i++){
    const x=i*52,y=248+6*Math.sin(i)
    if(i%2){
      box(x,y,4,38,16,8,'#ba744c')
      for(let k=-1;k<=1;k++){
        box(x+k*11,y,10,16,15,13,'#48894a','prop',0,'sphere')
        box(x+k*11,y+3,16,5,5,5,k?gold:red,'prop',0,'sphere')
      }
    }else{
      for(const s of [-1,1])box(x+s*13,y,4,3,12,8,glass)
      for(let k=-1;k<=1;k++)box(x,y+k*4,8,36,3,2,'#9f5f43')
      box(x,y-6,13,36,2,8,'#c88951')
    }
  }
  for(const [x,y] of trees){
    box(x+6,y+2,.3,38,24,.2,'#bc866c','decor')
    box(x,y,22,6,6,44,'#885745')
    box(x,y,43,36,31,32,'#327a65',undefined,0,'sphere')
    box(x-4,y,56,27,24,22,'#84b85f',undefined,0,'sphere')
    box(x+12,y+4,47,19,21,21,'#60a95f',undefined,0,'sphere')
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

function buildCity(level,p,index){
  const boxes=[]
  const night=level.scene===3
  const white=night?'#bfaabb':'#fff1cc',glass=night?'#283354':'#36546b'
  const lane=level.avenue/10
  function box(x,y,z,w,h,d,color,part,shape,lean){boxes.push({x,y,z,w,h,d,color,part,shape,lean})}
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
    box(x,3.5*k,z,2.95*k,2.55*k,2.43*k,p[3],undefined,'sphere')
    box(x-.36*k,4.54*k,z,2.12*k,1.73*k,1.91*k,night?'#638676':'#94c959',undefined,'sphere')
    box(x+.93*k,3.6*k,z+.12*k,1.44*k,1.61*k,1.67*k,night?'#326358':'#39865a',undefined,'sphere')
  }
  function car(x,z,color){
    paint(x,z,4.96,2.33,'#404759')
    box(x,.7,z,4.7,.87,2.12,color)
    box(x,.64,z+1.09,4.74,.21,.11,'#3b424c')
    box(x,1.01,z+1.07,4.35,.061,.09,'#ead8c2')
    box(x-.18,1.38,z,2.85,.76,1.93,glass)
    box(x-.18,1.76,z,2.97,.15,2,color)
    box(x-.18,1.40,z,.15,.68,2,color)
    for(const i of [-1,1]){
      for(const s of [-1,1]){
        box(x+1.43*i,.44,z+s*1.04,.9,.88,.46,'#263143',undefined,'sphere')
        box(x+1.43*i,.44,z+s*1.24,.49,.49,.14,'#a9bcc6',undefined,'sphere')
      }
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
  furnishings(index,level.targets,box)
  if(index===9){
    nightCity(box)
    return boxes
  }
  streetSigns(index,box)
  if(index>=2){
    venue(index,box)
    return boxes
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
