import {drawFace} from './faces.js'

const wardrobe={
  lion:['#f3ad44','#ba5027','#94384b','#ffcf50'],
  leopard:['#f7bc43','#cd712a','#207878','#fff1ba'],
  dog:['#c48351','#814232','#4173a1','#ffb637'],
  bird:['#4ba8b9','#25577e','#e56a37','#ffe497'],
  cat:['#a6abc7','#626188','#573868','#f4a3be'],
  squirrel:['#dd702c','#91381f','#306d59','#ffcf59']
}

// 左右各一条动线：肘、腕、指尖朝向、落脚横距、抬脚高度。横坐标朝身体外侧为正。
const steps=[
  [[61,-83,41,-62,124,28,0],[62,-136,80,-177,21,65,26]], // 迪斯科指天
  [[73,-99,76,-145,-8,49,12],[69,-89,76,-49,164,28,0]], // 机械钟摆
  [[55,-82,9,-101,298,26,0],[73,-119,84,-129,75,66,32]], // 甩袖侧踢
  [[71,-120,62,-151,-24,24,0],[70,-121,62,-151,-24,52,13]], // 秀肌肉
  [[68,-116,84,-98,115,54,0],[58,-72,21,-72,267,20,26]], // 摊手问号
  [[58,-75,82,-100,26,28,29],[71,-122,59,-158,-51,31,0]], // 敬礼踏步
  [[63,-92,84,-68,138,48,0],[60,-83,82,-58,145,40,0]], // 鸭步
  [[51,-78,14,-72,278,27,0],[63,-74,17,-95,287,63,37]], // 抱臂踢腿
  [[59,-131,65,-171,-17,61,33],[64,-136,68,-163,27,28,0]], // 投降扭胯
  [[69,-96,84,-71,152,29,0],[68,-106,84,-111,86,66,40]], // 横向滑翔
  [[61,-71,44,-43,214,40,0],[58,-85,78,-124,5,21,19]], // 挥手小跑
  [[63,-86,29,-60,232,52,0],[69,-87,34,-57,240,38,0]], // 叉腰跺脚
  [[69,-123,84,-157,35,48,22],[58,-73,82,-53,131,27,0]], // 对角拉弓
  [[48,-72,6,-68,275,26,0],[62,-86,82,-116,6,51,23]], // 托盘亮相
  [[72,-108,84,-130,38,68,36],[69,-111,84,-135,48,29,0]] // 谢幕
]
const fingers=[1,2,0,2,0,0,2,2,0,0,0,2,1,1,0]

export function drawActor(c,type,beat,move,coat,stance,alert=0){
  let [fur,shadow,jacket,trim]=wardrobe[type]
  let ink='#271d28',pants='#34344d',sole='#fff0cf'
  if(coat){
    const n=parseInt(coat.slice(1),16),rgb=[n>>16,n>>8&255,n&255]
    const limit=255/Math.max(...rgb)
    const tone=k=>'rgb('+rgb.map(v=>Math.round(v*Math.min(k,limit))).join(',')+')'
    fur=coat
    shadow=tone(.94)
    jacket=tone(.94)
    trim=tone(1.035)
    pants=tone(.92)
    sole=tone(1.055)
    ink=tone(.78)
  }
  const swim=stance==='swim',rest=stance==='curl'||stance==='rest'
  const wings=stance==='fly'||stance==='perch'
  const low=swim||rest||wings
  const sides=[-1,1],pose=steps[move]
  const t=(beat%16+move*.375)%16
  // 每个乐句末尾留出一拍，手脚停在夸张姿势上。
  const time=Math.floor(t/4)*3+Math.min(t%4,3)
  const a=time*Math.PI/6
  const swing=Math.sin(a*4),bounce=Math.sin(a*8)
  const punch=Math.min(1,Math.max(0,(Math.cos(a*4)+.85)*.7))
  const kick=punch*punch*(3-2*punch)
  const weight=(pose[0][6]?1:-1)*kick
  const lean=weight*5+3*swing
  const dip=3*bounce+(move===6||move===11?6*kick:0)
  const startled=Math.min(1,Math.max(0,alert))
  const headY=swim?-54:rest?-79:wings?-83:-155
  const chest=swim?-18:rest?-43:wings?-41:-78
  c.save()
  if(coat)c.globalAlpha=1
  c.lineCap=c.lineJoin='round'
  c.strokeStyle=ink
  function path(color,width,x,y,...p){
    c.beginPath()
    c.moveTo(x,y)
    for(let i=0;i<p.length;i+=6)c.bezierCurveTo(p[i],p[i+1],p[i+2],p[i+3],p[i+4],p[i+5])
    if(color){
      c.closePath()
      c.fillStyle=color
      c.fill()
    }
    if(width){c.lineWidth=width;c.stroke()}
  }
  function line(...p){path(null,1.7,...p)}
  // 两条连续曲线沿肘膝折弯，内弧收紧，外弧留量。
  function limb(x,y,m,n,u,v,r,color){
    const l=Math.hypot(m-x,n-y)||1,h=Math.hypot(u-m,v-n)||1
    const dx=(y-n)*r/l,dy=(m-x)*r/l,ex=(n-v)*r/h,ey=(u-m)*r/h
    const j=m+(dx+ex)*.59,k=n+(dy+ey)*.59
    path(color,2.5,x+dx,y+dy,
      x+dx+(m-x)*.58,y+dy+(n-y)*.58,m+dx,n+dy,j,k,
      m+ex,n+ey,u+ex-(u-m)*.46,v+ey-(v-n)*.46,u+ex*.75,v+ey*.75,
      u+ex*.65+(u-m)*.27,v+ey*.65+(v-n)*.27,u-ex*.65+(u-m)*.27,v-ey*.65+(v-n)*.27,u-ex*.75,v-ey*.75,
      u-ex-(u-m)*.52,v-ey-(v-n)*.52,m-ex,n-ey,2*m-j,2*n-k,
      m-dx,n-dy,x-dx+(m-x)*.43,y-dy+(n-y)*.43,x-dx,y-dy,
      x-dx-(m-x)*.36,y-dy-(n-y)*.36,x+dx-(m-x)*.36,y+dy-(n-y)*.36,x+dx,y+dy)
  }
  function shoe(x,y,angle){
    c.save()
    c.translate(x,y)
    c.rotate(angle)
    path(jacket,2.6,-10,-5,-6,-9,2,-10,7,-7,12,-1,17,-3,23,1,
      29,4,30,12,23,13,13,15,-3,13,-12,11,-14,5,-11,0,-10,-5)
    path(sole,2,-12,6,0,8,16,11,27,6,29,11,28,14,23,14,10,16,-5,14,-13,12,-14,10,-14,8,-12,6)
    path(trim,0,-9,-3,-3,0,-3,4,5,6,-8,6,-10,4,-9,-3)
    line(5,1,6,-1,8,-2,10,-3)
    line(10,3,12,1,13,0,15,-1)
    c.restore()
  }
  function hand(x,y,angle,style){
    c.save()
    c.translate(x,y)
    c.rotate(angle)
    path(trim,2,-9,6,-10,3,-10,0,-8,-2,-4,0,4,0,8,-2,10,0,10,4,9,6,5,8,-5,8,-9,6)
    if(style===0){
      path(fur,2.2,-7,0,-10,-4,-17,-9,-14,-13,-12,-16,-9,-12,-7,-10,
        -9,-20,-11,-26,-7,-26,-4,-27,-4,-17,-3,-14,
        -3,-21,-4,-30,0,-30,4,-30,2,-19,2,-14,
        4,-21,6,-26,9,-24,12,-23,8,-14,8,-11,
        11,-15,14,-20,16,-17,19,-14,11,-7,9,-3,6,2,-3,3,-7,0)
    }else if(style===1){
      path(fur,2.2,-7,0,-9,-3,-15,-8,-14,-12,-13,-15,-9,-13,-7,-11,
        -8,-20,-9,-31,-5,-31,0,-31,-2,-18,-1,-15,
        3,-17,5,-15,6,-14,11,-15,14,-11,12,-7,11,0,3,4,-7,0)
      line(0,-14,1,-10,4,-8,6,-11)
      line(6,-13,7,-9,9,-8,11,-10)
    }else{
      path(fur,2.2,-8,-1,-14,-7,-14,-13,-9,-16,-6,-20,-3,-18,0,-18,
        4,-21,7,-17,8,-16,15,-14,14,-8,10,-5,7,2,-2,3,-8,-1)
      line(-11,-9,-6,-15,1,-11,4,-10,8,-6,0,-6,-2,-6)
      line(0,-17,0,-16,0,-15,0,-13)
      line(6,-16,6,-14,6,-13,6,-12)
    }
    line(-6,-9,-4,-8,-1,-7,0,-4)
    c.restore()
  }
  // 尾巴在躯干后方，游泳时没入水面。
  if(!swim&&!wings){
    c.save()
    c.translate(lean,rest?-34:-55+dip)
    c.rotate(.1*swing)
    if(type==='squirrel'){
      path(fur,3,-19,4,-56,31,-102,10,-98,-33,-96,-80,-43,-75,-46,-42,
        -47,-26,-64,-25,-74,-34,-76,-18,-53,-9,-27,-19)
      path(shadow,0,-48,0,-85,8,-100,-32,-84,-49,-91,-23,-71,-7,-48,0)
      line(-80,-27,-82,-49,-61,-54,-59,-41)
    }else if(type!=='bird'){
      path(shadow,2.5,-23,2,-73,14,-79,-14,-78,-34,-78,-42,-68,-41,-68,-34,
        -66,-15,-56,-4,-21,-13,-16,-7,-17,-1,-23,2)
      if(type==='lion')path(shadow,2.4,-78,-30,-88,-37,-84,-45,-87,-51,-74,-48,-62,-43,-69,-29,-72,-33,-74,-30,-78,-30)
      if(!coat&&(type==='leopard'||type==='cat'))path(ink,0,-77,-26,-74,-23,-71,-24,-67,-26,-66,-21,-65,-20,-64,-18,-67,-15,-72,-15,-75,-17)
    }
    c.restore()
  }
  if(!swim)for(const s of sides){
    c.save()
    c.scale(s,1)
    const leg=pose[s<0?0:1]
    if(rest||wings){
      if(!wings||stance==='perch'){
        limb(14,-35,rest?51:20,-28,rest?43:19,-16,9,pants)
        shoe(rest?44:19,-16,0)
      }else{
        path(trim,2,9,-34,24,-31,26,-17,36,-13,37,-9,29,-11,25,-14,25,-5,20,-5,18,-13,16,-10,12,-10,13,-16,17,-24,10,-27,9,-34)
      }
    }else{
      const raised=leg[6]*kick
      const x=29+(leg[5]-29)*kick
      const y=-16-raised
      const bend=raised*.49+s*4*swing
      limb(15+s*lean,-58+dip,23+bend,-37-raised*.91+dip*.44,x,y,11,pants)
      line(18+bend,-36-raised*.89+dip*.44,21+bend,-34-raised,25+bend,-34-raised,27+bend,-35-raised)
      shoe(x,y,-raised*.012)
    }
    c.restore()
  }
  // 上衣、翻领和下摆沿同一条重心线扭动。
  c.save()
  c.translate(lean*.56,chest+(low?0:dip*.54))
  if(low)c.scale(1,swim?.47:.7)
  c.transform(1,.07*swing,-lean/65,1,0,0)
  path(jacket,2.8,-12,-37,-27,-34,-42,-31,-41,-19,-40,-10,-30,-7,-29,6,
    -29,14,-37,19,-31,26,-17,34,16,32,32,26,37,20,29,14,30,6,
    31,-7,43,-11,41,-21,39,-31,21,-34,12,-37)
  path(pants,1.8,-32,21,-17,26,13,27,32,21,34,25,34,28,30,29,17,33,-20,34,-31,28,-34,26,-34,24,-32,21)
  path(fur,1.7,-15,-37,-9,-15,-7,-10,1,-4,10,-16,11,-22,16,-37)
  path(trim,2,-18,-39,-20,-31,-26,-25,-24,-21,-19,-22,-14,-19,-9,-15,-8,-24,-10,-34,-18,-39)
  path(trim,2,18,-39,21,-33,25,-28,24,-22,17,-23,13,-20,8,-16,7,-27,10,-32,18,-39)
  line(0,-5,-2,5,3,16,1,23)
  line(-28,10,-20,16,-17,14,-11,17)
  line(27,14,22,18,19,16,15,19)
  path(trim,1.5,10,-6,14,-4,20,-5,25,-7,26,5,19,9,14,6,11,5,11,-1,10,-6)
  line(12,-2,17,0,21,-1,24,-3)
  c.restore()
  for(const s of sides){
    c.save()
    c.scale(s,1)
    const [ex,ey,wx,wy,angle]=pose[s<0?0:1]
    const ax=31+s*lean*.28,ay=chest-(low?6:21)+dip*.4
    if(wings){
      // 翼尖分叉随拍点展开，停栖时收低。
      const flap=(stance==='fly'?31:18)*swing+kick*12+12*startled
      path(fur,2.8,ax,ay-6,52,-61,73,-63-flap,110,-84-flap,
        112,-76-flap,105,-63-flap,90,-55-flap*.8,
        97,-56-flap*.8,108,-60-flap*.8,111,-60-flap*.8,
        111,-48-flap*.8,97,-39-flap*.55,84,-36-flap*.45,
        93,-35-flap*.45,99,-36-flap*.4,102,-34-flap*.4,
        96,-25-flap*.4,85,-21-flap*.28,69,-22-flap*.24,
        76,-18-flap*.2,78,-15-flap*.2,76,-13-flap*.2,56,-11,37,-24,ax-5,ay+5)
      path(shadow,1.7,ax-3,ay,47,-41,63,-50,83,-58-flap*.7,79,-47-flap*.5,71,-41,64,-39,
        67,-39,70,-38,72,-36,57,-28,45,-29,ax-3,ay)
      line(46,-42,51,-44,58,-45,64,-48-flap*.35)
    }else{
      const reach=kick+.09*swing*(1-kick)
      let mx=49+(ex-49)*reach,my=-75+(ey+75)*reach
      let x=45+(wx-45)*reach,y=-52+(wy+52)*reach
      let rotation=162+(angle-162)*kick+11*swing
      if(rest){
        mx=54+(ex-54)*kick*.6
        my=chest+3+(ey+85)*kick*.3
        x=65+(wx-65)*kick*.8
        y=chest-6+(wy+52)*kick*.52
        rotation=78+(angle-78)*kick*.68
      }else if(swim){
        mx=54+8*kick;my=chest+3
        x=76+7*swing*s;y=chest-12-13*kick
        rotation=58+21*swing*s
      }else if(startled){
        mx+=(66-mx)*startled;my+=(-110-my)*startled
        x+=(74-x)*startled;y+=(-153-y)*startled
        rotation+=(12-rotation)*startled
      }
      limb(ax,ay,mx,my,x,y,8.6,fur)
      if(!coat&&type==='leopard'){
        const a=(x+mx)/2,b=(y+my)/2
        path(ink,0,a-3,b-1,a-3,b-6,a+4,b-4,a+3,b+1,a,b-1,a+1,b+5,a-3,b+4)
      }
      limb(ax,ay,(ax+mx)*.5,(ay+my)*.5,mx,my,11,jacket)
      const cuffX=mx*.84+ax*.16,cuffY=my*.84+ay*.16
      limb(cuffX,cuffY,(mx+cuffX)/2,(my+cuffY)/2,mx,my,11.4,trim)
      hand(x,y,rotation*Math.PI/180,fingers[move])
    }
    c.restore()
  }
  c.save()
  c.translate(0,headY)
  c.rotate(.085*swing+.08*weight-.1*startled)
  const scale=swim?.69:rest||wings?.78:.93
  c.scale(scale,scale)
  drawFace(c,type,time*4/3,coat)
  c.restore()
  c.restore()
}
