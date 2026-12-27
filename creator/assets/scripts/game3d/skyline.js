const sides=[-1,1],ink='#111831',milk='#fff4cf',gold='#ffbe46',ice='#5efffa',pink='#ff397c'

// 灯箱上的字标用连续笔画，斜边沿高度切变。
const strokes={
  A:[[0,0,3,10,6,0],[1,4,5,4]],B:[[0,0,0,10,5,10,6,9,6,6,5,5,0,5],[5,5,6,4,6,1,5,0,0,0]],
  E:[[6,10,0,10,0,0,6,0],[0,5,5,5]],F:[[0,0,0,10,6,10],[0,5,5,5]],
  I:[[3,0,3,10]],K:[[0,0,0,10],[6,10,0,5,6,0]],L:[[0,10,0,0,6,0]],
  N:[[0,0,0,10,6,0,6,10]],O:[[1,0,0,1,0,9,1,10,5,10,6,9,6,1,5,0,1,0]],
  P:[[0,0,0,10,5,10,6,9,6,6,5,5,0,5]],R:[[0,0,0,10,5,10,6,9,6,6,5,5,0,5],[3,5,6,0]],
  T:[[0,10,6,10],[3,10,3,0]],U:[[0,10,0,1,1,0,5,0,6,1,6,10]],
  V:[[0,10,3,0,6,10]],Y:[[0,10,3,5,6,10],[3,5,3,0]]
}

function facade(box){
  const b=(x,y,z,w,h,d,c,lean)=>box(x,y,z,w,h,d,c,'decor',undefined,lean)
  const oval=(x,y,z,w,h,d,c,lean)=>box(x,y,z,w,h,d,c,'decor','sphere',lean)
  function sign(x,y,z,w,h,base,accent,word){
    b(x,y,z,w+.24,h+.24,.38,ink)
    b(x,y,z+.21,w,h,.12,base)
    const u=Math.min(h*.061,w/(word.length*10+12))
    for(let i=0;i<word.length;i++){
      const left=x+(9*(i-word.length/2)+6)*u
      for(const line of strokes[word[i]])for(let j=2;j<line.length;j+=2){
        const [a,c,e,f]=line.slice(j-2,j+2),dy=f-c
        const lean=dy?(e-a)/dy:0
        b(left+(a+e)*u/2,y+((c+f)/2-5)*u,z+.31,
          u*(dy?1.42*Math.hypot(1,lean):Math.abs(e-a)+1.3),u*(Math.abs(dy)+1.35),.06,milk,lean)
      }
    }
    for(const s of sides)b(x-w*.36+s*u*1.7,y,z+.32,2.1*u,10*u,.07,accent,.32)
    b(x,y-h*.46,z+.32,w,h*.07,.09,accent)
  }
  function screen(x,y,z,r,orbit){
    const bg=orbit?'#4428b3':'#e8344b',fruit=orbit?pink:gold
    b(x,y,z,2.87*r,2.18*r,.56,ink)
    b(x,y,z+.3,2.74*r,2.06*r,.1,orbit?ice:gold)
    b(x,y,z+.37,2.64*r,1.96*r,.09,bg)
    const disc=(u,v,t,w,h,c,lean)=>oval(x+u*r,y+v*r,z+.47+t*.075,w*r,h*r,.09,c,lean)
    if(orbit){
      disc(0,0,0,2.16,1.02,ice,1.35)
      disc(0,0,1,1.99,.9,bg,1.35)
      disc(0,0,2,1.58,1.58,fruit)
      disc(-.09,.15,3,1.31,1.22,'#ff7e67')
      disc(-.16,.36,4,1,.76,gold)
      disc(0,-.21,5,1.86,.55,ice,2.3)
      disc(0,-.16,6,1.85,.42,bg,2.3)
      for(const s of sides){
        b(x+s*r,y-s*.66*r,z+.6,.06*r,.32*r,.08,milk)
        b(x+s*r,y-s*.66*r,z+.6,.25*r,.06*r,.08,milk)
      }
    }else{
      disc(-.24,-.12,0,1.51,1.51,milk)
      disc(-.24,-.12,1,1.36,1.36,fruit)
      disc(-.47,.66,2,.62,.38,'#37ecd4',-.87)
      disc(-.58,.15,2,.16,.32,milk,.42)
      for(const s of sides)disc(.85,s*.43,2,.32,.32,milk)
      b(x+.52*r,y-.18*r,z+.72,.56*r,1.33*r,.1,'#04a7ac',.2)
      for(const s of sides)b(x+(.52+s*.125)*r,y+(-.18+s*.62)*r,z+.8,.6*r,.09*r,.08,milk)
      disc(.52,-.18,6,.42,.42,milk)
      disc(.52,-.18,7,.3,.3,fruit)
    }
  }
  return {b,oval,sign,screen}
}

export function streetSigns(index,box){
  const {b,oval,sign,screen}=facade(box)
  function roof(x,y,z,w,h,base,accent,word){
    for(const s of sides)b(x+s*w*.36,y+.7,z,.19,1.6,.25,ink)
    sign(x,y+1.25+h/2,z,w,h,base,accent,word)
  }
  if(index===0){
    roof(-9.8,13.99,-46.8,11,3.6,'#087895',gold,'BAY')
    roof(16.2,21.59,-46.8,10,3.2,'#cc4553',milk,'AIR')
    screen(-9.8,9.26,-45.48,3.54,false)
    sign(16.2,13.6,-45.44,10.6,3.42,'#254197',ice,'NOVA')
    screen(28.2,8.96,-45.47,3.5,true)
    for(const x of [-24,-20,13,19.4,38]){
      const y=x>10&&x<21?17.7:8.1
      b(x,y,-45.52,2.13,1.24,.84,'#ced6cc')
      oval(x-.39,y,-45.07,1,1,.14,'#315068')
      oval(x-.39,y,-44.99,.37,.37,.08,milk)
      for(const s of sides){
        b(x+.59,y+s*.18,-45.06,.58,.11,.12,'#738e98')
        b(x+s*.79,y-.69,-45.5,.12,.13,1,ink)
      }
    }
  }else if(index===1){
    roof(-19,19.2,-46.2,11,3.6,'#a42b51',gold,'FLORA')
    sign(23.4,10.94,-45.04,10.5,3.14,'#9a452d',gold,'TEA')
    for(const s of sides)for(let i=-1;i<=1;i++){
      const x=8.3+s*6.3
      oval(x+i*.84,18.78+Math.abs(i)*.44,-45.27,1.52,2.63,.3,'#ffe488',i*.42)
    }
  }else if(index===2){
    sign(7,3.6,-59.62,13,2.66,'#085880',gold,'PORT')
    sign(-19,21,-56.56,13,2.6,'#c34724',milk,'BAY')
  }else if(index===3){
    sign(0,9.24,-60.9,19,2.66,'#2550ab',gold,'RUN')
    for(const s of sides)sign(16*s,14.27,-51.26,13,2.54,'#d93943',milk,'AIR')
  }else if(index===4){
    roof(-12,6.24,-51.6,8.8,2.54,'#11694e',gold,'PARK')
    for(const s of sides)oval(-12+s*.8,11.02,-51.6,1.24,2.31,.37,'#91d952',s*.53)
  }else if(index===5){
    sign(-18,4.34,-45.86,10,3.35,'#923398',gold,'FUN')
    sign(23,4.34,-48.86,10,3.35,'#d83565',ice,'POP')
    for(const x of [-18,23])for(const s of sides)
      oval(x+s*4,6.47,x<0?-45.86:-48.86,.92,.92,.65,gold)
  }else if(index===6){
    sign(10,7.98,-61.27,16,3.16,'#197b78',gold,'ART')
    sign(-19,7.98,-54.27,12,3.16,'#a53c35',milk,'RUN')
  }else if(index===7){
    for(const s of sides){
      sign(s*14.5,11.48,-53.7,8.9,2.29,'#134940',gold,'TEA')
      for(const t of sides)b(s*14.5+t*4.16,10.09,-53.7,.24,.97,.25,gold)
    }
  }else if(index===8){
    sign(-8,11,-61.8,15,3.32,'#154795',ice,'RAIL')
    for(const x of [-19,5]){
      b(x,11,-62.2,3.4,3.3,1.74,ink)
      for(const s of sides)b(x,11+s*.47,-61.24,.49,1.06,.22,gold,-s)
    }
  }
}

export function nightCity(box){
  const {b,oval,sign,screen}=facade(box)
  const violet='#9c72ff',blue='#459aff',steel='#384769',stripe='#bccadd'
  const paint=(x,z,w,d,c,y=.04)=>b(x,y,z,w,.012,d,c)
  b(0,-.5,-55,220,1,200,'#333657')
  // 十字路口的灯影与分缝只贴在路面上。
  paint(0,-60,18,168,'#141e39',.011)
  paint(0,-49.5,190,9,'#1d2846',.023)
  for(const s of sides){
    paint(s*.19,-20,.14,41,gold)
    paint(s*.19,-81,.14,52,gold)
    paint(s*8.76,-20,.19,41,stripe)
    paint(s*8.76,-81,.19,52,stripe)
    paint(s*50,-49.5,75,.16,gold)
    for(let i=0;i<15;i++)paint(s*4.5,-6-i*6-(i>5?21:0),.18,2.7,stripe)
    for(let i=0;i<9;i++){
      paint(s*(.98+i*.88),-43,.52,3.15,stripe)
      paint(s*10.8,-45.9-i*.9,2.84,.52,stripe)
      paint(s*(10+i*4),-23,.075,43,steel)
      paint(s*27,-11-i*4,36,.067,steel)
    }
    paint(s*4.54,-40.75,8,.34,stripe)
    for(let i=0;i<8;i++)paint(s*(.98+i*.94),-13.3,.57,2.84,'#8996af',.071)
    paint(s*4.48,-15.27,8,.29,stripe,.071)
    for(let i=0;i<4;i++){
      const x=s*(1.42+i*1.98),z=-28+(i*5%8)
      const glow=s<0?['#393058','#56315a','#7f3e70']:['#1e365a','#204566','#296681']
      paint(x,z,1.13,12+i,glow[0])
      paint(x+s*.14,z-3,.62,9+i,glow[1],.037)
      paint(x,z-5,.22,7+i,glow[2],.043)
      paint(x,z+7,.49,1.54,glow[0])
    }
    for(let i=0;i<6;i++){
      const x=s*(11.5+i*4.35),z=-36+(i*7%11)
      const glow=['#704369','#315676','#474479'][i%3]
      paint(x,z,1.38,12+i%3,glow,.056)
      paint(x+.94,z-3,.21,9,i%2?'#6597ad':'#bc5988',.056)
      paint(x-.48,z+8,.77,2.04,glow,.056)
    }
  }

  // 远处冠楼、中景街谷、两侧街角楼。玻璃反射竖带横跨多层，窗灯按楼层成组。
  function tower(x,z,w,h,light,k){
    const glass=['#23416a','#292a5b','#113754'][k%3],d=w*.83
    b(x,h/2,z-d/2,w,h,d,glass)
    b(x-w*.21,h/2,z+.04,w*.36,h,.14,k%2?'#3c4381':'#235586')
    b(x+w*.32,h/2,z+.04,w*.17,h,.15,steel)
    for(let i=0,y=3.3;y<h-1;i++,y+=3.2){
      b(x,y,z-d/2,w+.14,.49,d+.39,ink)
      if((i+k)%3!==0){
        const side=(i*7+k)%5-2
        b(x+side*w*.13,y-1.18,z+.16,w*(side?.37:.7),.94,.14,(i+k)%4?light:'#ffd596')
      }
    }
    for(const s of sides){
      b(x+s*w*.47,h/2,z+.24,.27,h,.29,light)
      b(x+s*w*.18,h/2,z+.24,.25,h,.27,ink)
    }
    b(x,h,z-d/2,w+.35,.55,d+.55,light)
    if(k%2){
      b(x,h+1.51,z-d/2,w*.76,3,d*.76,ink)
      b(x,h+3,z-d/2,w*.76,.37,d*.76,light)
      b(x-w*.19,h+5,z-d/2,.23,4,1,steel)
      b(x-w*.19,h+7,z-d/2,.31,.46,.44,pink)
    }else{
      for(const s of sides)b(x+s*w*.31,h+1.1,z-1,.32,3,1,light,s*.52)
    }
  }
  for(let i=-7;i<=7;i++){
    const x=i*13,h=23+(i+7)*17%34,z=-127+i%3*6
    b(x,h/2,z,12,h,12,'#24264e')
    b(x-2,h*.56,z+6,3.8,h*.88,.31,'#6154a0')
    b(x,h,z,12,.59,12,i%2?blue:violet)
  }
  tower(-5,-103,17,52,ice,3)
  tower(13,-91,14,32,violet,2)
  tower(-16,-79,15,28,pink,4)
  tower(27,-80,16,46,blue,5)
  b(0,3.8,-102,15,7.6,2,ink)
  for(const s of sides){
    b(6.9*s,3.8,-100.9,.26,7.6,.45,ice)
    b(0,7.4+s*.37,-100.9,14,.22,.45,ice)
  }
  b(0,10.7,-77,24,3.3,3.8,steel)
  b(0,10.7,-75,24,1.9,.38,'#64b5ee')
  for(let i=-5;i<=5;i++)b(i*2,10.7,-74.7,.23,2.5,.27,ink,i%2?.66:-.66)
  for(const s of sides)b(0,10.7+s*1.46,-74.7,24,.23,.3,gold)
  for(const s of sides){
    tower(s*45,-71,21,36,s>0?ice:gold,3)
    tower(s*61,-57,15,24,blue,2)
    tower(s*51,-35,18,30,s>0?pink:ice,4)
    tower(s*55,-18,19,27,violet,5)
    tower(s*32,-56,13,24,s>0?pink:violet,2)
  }
  tower(-18,-57,16,34,violet,1)
  tower(17,-61,15,26,ice,0)

  // 玻璃店窗、挑檐、发光檐口与街角双层电子屏。
  for(const s of sides){
    for(let i=0;i<5;i++){
      const x=s*(13.75+i*7.5),c=[gold,pink,ice,violet,blue][(i+(s+1))%5]
      b(x,3.65,-59.5,7.5,7.3,10,ink)
      b(x,2.13,-54.48,7.14,4.16,.19,i%2?'#694166':'#28607b')
      for(const side of sides){
        b(x+side*2.42,2,-54.33,1.98,3.63,.17,i%2?'#ffba76':'#9dceea')
        b(x+side*1.28,2,-54.24,.14,4,.25,ink)
        b(x+side*.21,1.64,-54.22,.09,.84,.13,milk)
      }
      b(x,4.34,-53.88,7.46,.37,1.72,c)
      b(x,4.16,-53.12,6.9,.13,.21,milk)
      if(i%2)sign(x,5.92,-54.23,7,2.07,ink,c,i===1?'POP':'TEA')
      else for(const side of sides)b(x,5.9+side*.36,-54.35,6.83,.27,.2,c)
    }
    const x=s<0?-18:17,z=s<0?-56.5:-60.5
    screen(x,16.65,z,5.12,s<0)
    sign(x,9.43,z,14.18,3.56,s<0?'#9b2065':'#05619b',s<0?ice:gold,s<0?'NOVA':'POP')
    sign(32*s,12,-55.6,11.9,4,s<0?'#2247b4':'#b32553',milk,s<0?'AIR':'BAY')
    // 路口悬臂信号灯和灯下光带。
    const u=8.96*s
    b(u,3,-46.5,.22,6,.24,steel)
    b(u-s*1.87,5.94,-46.5,3.96,.18,.22,steel)
    b(u-s*3.2,5.32,-46.5,.74,1.92,.42,ink)
    for(let i=-1;i<=1;i++)oval(u-s*3.2,5.32+i*.56,-46.25,.46,.46,.16,
      i===s?(s>0?'#ff3959':'#48ffb3'):steel)
    paint(s*6.3,-31,.33,8,s>0?'#873551':'#26695f')
  }

  function traffic(x,z,body,coach){
    const w=coach?10.8:4.75,h=coach?3.12:1.6
    paint(x,z,w+.49,2.64,ink,.065)
    b(x,h*.5,z,w,h*.59,2.09,body)
    b(x,h*.84,z,w*(coach?.97:.64),h*.38,1.98,ink)
    b(x,h*1.04,z,w*(coach?.99:.66),.13,2.03,body)
    if(coach){
      for(let i=-2;i<=2;i++)b(x+i*1.95,2.57,z+1,1.79,1,.09,'#8dbad6')
      b(x,1.35,z+1.05,w,.32,.11,ice)
    }else b(x,h*.84,z,.15,h*.38,2.01,body)
    for(const s of sides){
      oval(x+s*w*.32,.49,z,.95,.95,2.31,ink)
      oval(x+s*w*.32,.49,z+1.14,.51,.51,.16,stripe)
      b(x+s*(w/2-.24),.87,z,.51,.29,2.15,s*(z+49.5)>0?milk:pink)
    }
  }
  traffic(-18,-47.6,gold)
  traffic(-8.7,-51.3,'#e24561')
  traffic(3,-47.6,'#51a3f9')
  traffic(16.8,-51.2,'#e6ecfc',true)
  traffic(28,-47.6,'#37cbad')
}
