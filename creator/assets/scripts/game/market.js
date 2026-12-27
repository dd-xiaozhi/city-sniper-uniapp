import {levels} from './levels.js'

// 商街固定陈设共用局部坐标。每块记录中心横坐标、底边高度、宽高、颜色、厚度和朝向镜头的偏移。
const cream='#fff0cb',ink='#213950',wood='#a95335',leaf='#207967',gold='#ffc34e',pink='#eb5261'
const glyphs={
  花:['001001000','111111111','001001000','001010010','010010110','110011000','010010000','010010001','010011111'],
  开:['011111110','001000100','001000100','001000100','111111111','001000100','001000100','010000100','100000100'],
  了:['111111110','000000100','000001000','000010000','000010000','000010000','000010000','000010000','001110000'],
  刚:['111111001','100001001','110101101','110101101','101001101','110101101','110101001','100001001','100011011'],
  出:['000010000','010010010','010010010','011111110','000010000','100010001','100010001','100010001','111111111'],
  炉:['010001000','010000100','010111111','111100001','110111111','010100000','010100000','101100000','101000000'],
  金:['000010000','000101000','011000110','101111101','000010000','011111110','001010100','000010000','111111111'],
  禾:['000001100','011110000','000010000','111111111','000010000','000111000','001010100','010010010','100010001'],
  A:['010','101','111','101','101'],B:['110','101','110','101','110'],
  C:['111','100','100','100','111'],E:['111','100','110','100','111'],
  F:['111','100','110','100','100'],H:['101','101','111','101','101'],
  I:['111','010','010','010','111'],L:['100','100','100','100','111'],
  N:['1001','1101','1111','1011','1001'],O:['111','101','101','101','111'],
  R:['110','101','110','101','101'],T:['111','010','010','010','010'],
  U:['101','101','101','101','111'],Y:['101','101','010','010','010']
}

export function lettering(word,draw){
  const chars=Array.from(word,c=>glyphs[c])
  const unit=14/chars[0].length
  let x=(1-chars.reduce((n,c)=>n+c[0].length+1,0))*unit/2
  for(const rows of chars){
    rows.forEach((row,j)=>{
      const strokes=/1+/g
      let run
      while((run=strokes.exec(row))){
        const w=run[0].length*unit
        draw(x+run.index*unit+w/2,7-(j+1)*unit,w,unit+.05)
      }
    })
    x+=(rows[0].length+1)*unit
  }
}

function bouquet(add,x,h){
  add(x,h,11,10,leaf)
  add(x,h,8,8,'#66ac62')
  add(x,h+3,13,1.8,cream)
  for(const [u,v,color] of [[-7,10,pink],[7,11,'#f67832'],[1,16,cream],[0,9,'#bf3053']]){
    add(x+u,h+v-2,9,5,color)
    add(x+u,h+v-4,5,9,color)
    add(x+u,h+v-1,3,3,gold)
  }
}

function bread(add,x,h){
  add(x,h,21,10,wood)
  add(x,h+3,25,6,'#c36a2e')
  add(x,h+5,22,7,'#e98529')
  add(x,h+9,17,5,gold)
  for(const u of [-6,0,6]){
    add(x+u,h+10,3,4,cream)
    add(x+u-1,h+8,2,3,cream)
  }
}

function poster(add,copy){
  const flowers=copy==='花开了'
  const color=flowers?'#98314c':'#843025'
  add(-24,10,29,27,flowers?'#ffa446':'#ffdb8a')
  if(flowers)bouquet(add,-24,13)
  else{
    bread(add,-24,14)
    for(const x of [-29,-24,-19])add(x,30,2,4,cream)
  }
  add(15,13,44,2,color)
  add(15,33,44,1,color)
  lettering(copy,(u,b,w,h)=>add(15+u,23+b,w,h,color))
}

function person(add,{action,shirt,pants,palm}){
  const sport=['lift','reach','balance'].includes(action)
  const dark=action==='lift'||action==='carry'
  const skin=dark?'#c4794b':'#ffba81',shade=dark?'#844430':'#d77a55'
  const hair=action==='shop'?'#693841':'#2a2939'
  // 运动垫和鞋底，脚尖朝外。弓步屈膝，伸展者两脚分开。
  if(sport){
    add(0,0,44,1,action==='reach'?'#e87d63':'#399698',17)
    add(0,1,40,.5,'#9ed9bb',14)
  }
  const base=sport?1.5:0
  for(const side of [-1,1]){
    const step=action==='balance'?13:sport?7:4
    const x=step*side,knee=action==='balance'&&side<0?-13:side*(step+3)/2
    const leg=side<0?pants:ink
    add((3*side+knee)/2,12,5,11,leg,6,0,3*side-knee)
    add((x+knee)/2,base+2,4,11-base,leg,5,0,knee-x)
    add(x,base+3,4.2,2,cream,5.2)
    add(x+side,base,7,3,shirt,6)
    add(x+side,base,7.4,1,cream,6.3)
  }
  add(0,20,12,5,pants,7)
  add(0,23,13,14,shirt,8)
  add(0,23,13,2,cream,8.3)
  add(-5,25,2,11,'#28384d',.6,4)
  add(2,32,3,2,cream,.5,4.2)
  if(action==='shop'){
    add(0,20,14,7,shirt,8.5)
    add(0,21,14,1.5,cream,8.8)
    add(2,25,1.5,11,wood,1,4.3,-7)
  }else if(action==='lift'||action==='carry'){
    for(const h of [26,29])add(0,h,12,1.3,cream,.5,4.2)
  }
  add(0,36,6,2,cream,7)
  add(0,37,4,4,shade,5)
  add(0,40,10,10,skin,8)
  add(0,39,7,2,skin,7)
  add(-5,42,2,5,shade,6)
  add(0,48,11,4,hair,9)
  add(3,51,6,2,hair,7)
  add(-4,46,3,3,hair,8.4)
  for(const x of [-2.8,1.5])add(x,44,1.3,1.8,ink,.6,4)
  add(-.5,41,2.5,1,shade,.6,4)
  if(sport){
    add(0,47,11.5,2,cream,9.3)
    if(action==='reach')add(5,49,5,5,hair,6)
  }else if(action==='shop'){
    add(4.5,37,3,13,hair,8.5)
    add(0,48,14,1.5,gold,10)
  }else add(-2,47,14,2,shirt,10)
  for(const s of [-1,1]){
    add(s*7,32,4,5,shirt,6)
    if(action==='balance'){
      add(s*13,32,9,3.5,skin,4)
      add(s*17,32,2,4,cream,4.5)
      if(s<0){
        add(-23,palm-3,12,3,skin,6)
        add(-19,palm-1,3,2,skin,3,2)
      }else add(20,33,6,3,skin,4)
    }else if(action==='reach'){
      add(s*9,36,3.6,11,skin,4,0,s*3)
      add(s*6,46,3.5,12,skin,4,0,-s*9)
      add(s*1.6,57,3,4,skin,4)
    }else if(action==='lift'){
      add(s*11,32,8,4,skin,4)
      add(s*14,35,3.5,9,skin,4)
      add(s*14,42,11,2,ink,3)
      for(const edge of [-4,4])add(s*14+edge,40,3,6,'#505177',5)
      add(s*14,41,4,4,skin,4,2)
    }else if(s<0&&action!=='shop'){
      add(-8,26,3.5,7,shade,4)
      add(-6,26,3.5,9,skin,4,4,5)
      if(action==='sip'){
        add(-4,34,5,6,cream,5,6)
        add(-4,39,6,1.5,ink,6,6)
      }else bouquet((x,h,w,l,c)=>add(x,h,w,l,c,1,6+h*.05),-5,29)
      add(-4,32,4,3,skin,3,8)
    }else{
      add(s*8,21,3.4,12,skin,4)
      if(s>0&&action==='shop'){
        add(10,17,6,5,wood,2)
        add(10,18,3,3,cream,2.5)
        add(10,9,9,9,'#ed8251',6)
        add(10,12,5,2,cream,.5,3)
      }
      add(s*8,19,4,4,skin,5,1)
    }
  }
}

function marketLife({lamps,people}){
  const groups=[]
  function group(x,y,part){
    const pieces=[]
    groups.push({x,y,part,pieces})
    return (u,b,w,h,color,d=1,z=0,lean=0)=>{
      // 灯箱图案位于玻璃与动物之间，按画笔顺序分层。
      if(part==='poster'){d=.01;z=-1.3+Math.min(22,pieces.length)*.05}
      pieces.push({u,b,w,h,color,d,z,lean})
    }
  }
  for(const l of lamps)poster(group(l.x,l.y,'poster'),l.copy)
  for(const p of people)person(group(p.x,p.y,'person'),p)
  // 花市阶梯花架和面包店木制展示车。
  for(const [x,y,flowers] of [[-178,-48,true],[440,-68,false]]){
    const add=group(x,y,'stall')
    for(const s of [-1,1]){
      add(s*17,0,5,11,ink,9)
      add(s*17,2,2,3,gold,9.5)
    }
    add(0,6,47,11,wood,12)
    add(0,8,44,6,'#dc8651',12.4)
    add(0,16,50,2,cream,14)
    if(flowers){
      for(const u of [-14,0,14])bouquet((x,h,w,l,c)=>add(x,h,w,l,c,4,h*.12),u,17)
    }else{
      for(const s of [-1,1])add(s*21,17,2,26,wood,4)
      for(let i=-3;i<=3;i++)add(i*8,40,8,6,i%2?cream:pink,18)
      for(const u of [-11,11])bread((x,h,w,l,c)=>add(x,h,w,l,c,4,h*.12),u,18)
    }
  }
  const cafe=group(279,-63,'cafe')
  cafe(0,0,16,2,ink,9)
  cafe(0,2,3,14,ink,4)
  cafe(0,15,28,3,wood,14)
  cafe(0,18,28,1,cream,14)
  for(const x of [-7,4]){
    cafe(x,19,6,7,cream,6)
    cafe(x,21,6,3,leaf,6.5)
    cafe(x,26,7,1,ink,7)
  }
  const bench=group(143,207,'bench')
  for(const s of [-1,1])bench(s*18,0,4,19,ink,6)
  for(const h of [13,18])bench(0,h,46,4,wood,3,3)
  bench(0,8,46,3,'#ec9354',12,3)
  bench(0,10,46,1,cream,12.2,3)
  return groups.sort((a,b)=>a.y-b.y)
}

export const marketProps=marketLife(levels[1].layout)
