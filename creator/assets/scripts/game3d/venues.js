const pair=[-1,1],tau=Math.PI*2
const ivory='#fff2cf',ink='#243b55',sun='#ffc44e',coral='#ee5945',aqua='#39bfc3'

// 给每条巡逻线和两端的头尾留出视线，近景物件按相机高度投影到目标所在深度。
export function furnishings(index,targets,box){
  const clear=(x,z,w,h)=>targets.every(([, ,u,v,,options])=>{
    const depth=35-v/10
    const scale=-z/depth
    if(scale>1.05||12-12*scale>h+.65)return true
    return Math.abs(x-u*scale/10)>w/2+scale*(2.5+(options?.radius||0)/10)+.55
  })
  const wood='#a5603f',teal='#186974',green='#469763',silver='#b5d5df'
  function group(x,z,n){
    const stripe=[coral,aqua,sun,'#597dc7'][n%4]
    const b=(u,y,v,w,h,d,c,shape)=>box(x+u,y,z+v,w,h,d,c,'prop',shape)
    const ball=(u,y,v,w,h,d,c)=>b(u,y,v,w,h,d,c,'sphere')
    b(.18,.065,.12,3.7,.04,1.86,['#b98760','#866751','#8e8979','#429463','#69a454','#df995c','#b37450','#ac775a','#596877','#343861'][index])
    if(index===2){
      // 缠带货箱与木托盘。
      for(const s of pair)b(0,.17,.58*s,3.25,.22,.26,wood)
      for(let i=0;i<2+n%2;i++){
        const u=i===2?-.36:i*1.56-.78,y=i===2?2.28:.94
        b(u,y,0,1.48,1.32,1.31,i===0?stripe:'#d99455')
        for(const side of pair)b(u+.48*side,y,0,.1,1.35,1.34,ivory)
        b(u,y,.68,.46,.29,.06,ink)
      }
    }else if(index===3||index===6){
      // 场边跨栏、运动球和带靠背的替补席。
      for(const s of pair)b(s*1.23,.51,0,.18,.94,.8,ink)
      b(0,.91,0,3.5,.22,.92,ivory)
      if(n%2){
        for(let i=-1;i<=1;i++){
          b(i*1.12,1.43,-.39,1.02,1.04,.22,stripe)
          b(i*1.12,1.08,0,1.02,.18,.87,stripe)
        }
      }else for(let j=-3;j<=3;j+=2)b(j*.47,.91,0,.44,.24,.94,coral)
      ball(1.43,.5,.86,.9,.9,.9,index===6?'#f28336':ivory)
      ball(1.43,.5,.86,.93,.12,.93,ink)
    }else if(index===5||index===7){
      // 游乐园售票亭和古城摊檐。
      const roof=index===7?'#40606b':stripe
      b(0,.72,0,3.1,1.38,1.52,index===7?wood:stripe)
      b(0,1.45,0,3.4,.18,1.8,ivory)
      for(const s of pair)b(s*1.37,2.11,0,.14,1.5,.15,ink)
      for(let j=-3;j<=3;j++)b(j*.53,2.88,0,.54,.38,2.1,index===5&&j%2?ivory:roof)
      b(0,3.2,0,3.13,.32,1.44,roof)
      if(index===7)for(const s of pair)ball(s*1.28,2.2,.69,.66,.87,.66,coral)
      else for(let j=-1;j<=1;j++)ball(j*.58,1.76,.25,.53,.53,.53,[sun,coral,aqua][j+1])
    }else if(index===8){
      // 行李手推车。
      for(const s of pair){
        ball(s*1.08,.32,.42,.56,.56,.36,ink)
        b(-1.43,1.19,s*.53,.15,1.48,.13,silver)
      }
      b(0,.58,0,3.16,.23,1.45,ink)
      for(let j=-1;j<=1;j++){
        const h=1.18+.28*j
        b(j*.91,.71+h/2,0,.84,h,1.04,[teal,stripe,wood][j+1])
        b(j*.91,.74+h,0,.42,.16,.16,ink)
        b(j*.91,.6+h*.6,.53,.85,.13,.04,ivory)
      }
    }else if(index===9){
      for(const s of pair){
        b(1.23*s,.58,0,.34,1.12,.7,silver)
        b(1.23*s,1.22,0,.38,.21,.74,aqua)
      }
      b(0,1.42,0,3.4,.42,1.65,ink)
      for(let j=-2;j<=2;j++)b(j*.65,1.67,0,.59,.08,1.56,'#698ef5')
      b(0,1.42,.85,2.86,.12,.1,'#53ffef')
    }else{
      b(0,.41,0,3.4,.81,1.49,wood)
      b(0,.86,0,3.58,.12,1.62,ivory)
      for(let j=-1;j<=1;j++){
        ball(j,1.19,0,1.62,1.13,1.5,j?green:'#83bf54')
        ball(j+.18,1.5,.51,.35,.36,.35,j?sun:coral)
      }
      if(index===4){
        b(0,2,0,.4,3.8,.44,wood)
        ball(0,4,0,3.6,3.8,3.1,teal)
        ball(-.38,4.87,.27,2.85,2.4,2.67,green)
      }
    }
  }
  if(index===4){
    // 矮花丛给远处目标留出视线。
    for(let i=-8;i<=8;i++){
      const x=i*4.7,z=-26+5*Math.sin(i*2)
      if(!clear(x,z,3,1.4))continue
      for(let k=-1;k<=1;k++){
        box(x+k,.54,z+k*.4,1.57,1.12,1.43,k?green:teal,'prop','sphere')
        box(x+k,.99,z+k*.4+.35,.41,.51,.41,k?ivory:coral,'prop','sphere')
      }
    }
  }
  if(index===2||index===8){
    for(let i=-6;i<=6;i++){
      const x=i*5.5+1,z=index===2?-26:-25
      if(!clear(x,z,2.3,1.1))continue
      for(const s of pair)box(x+.8*s,.38,z,.2,.74,.61,ink,'prop')
      box(x,.87,z,2.24,.55,.33,ivory,'prop')
      for(let j=-1;j<=1;j++)box(x+.68*j,.87,z+.18,.36,.55,.07,coral,'prop',undefined,.34)
    }
  }
  let n=index
  for(const z of [-44,-37,-30,-24,-18]){
    for(let i=-5;i<=5;i++){
      const x=i*7.4+2.6*Math.sin(i*5+index+z)
      const h=index===4?6.2:index===5||index===7?3.4:index===2?3:2.35
      if(index===0&&(z!==-24&&z!==-37||Math.abs(x-3)<4))continue
      if(index===8&&(z===-37||z===-30))continue
      if(Math.abs(x)<1.6||!clear(x,z,4,h))continue
      group(x,z,n++)
    }
  }
  // 水面用航标与波纹，场地前沿用步道、设施和灯柱形成视差。
  const water=index===0||index===2||index===4
  const base=index===0?-.78:0
  const accent=[aqua,coral,sun,coral,'#8abe4a','#f96999',aqua,coral,'#428bd1','#5bf5fa'][index]
  for(let j=-5;j<=5;j++){
    const x=j*4.8
    if(water){
      const z=index===2&&j===-1?-7.6:-8.6+1.2*Math.sin(j*4+index)
      for(let k=0;k<3;k++)box(x+.64*k,base+.086,z+k*.76,1.7-k*.26,.028,.11,'#8ee5dc','decor')
      if(j%2===0)continue
      box(x,base+.17,z,1.18,.52,1.18,accent,'prop','sphere')
      box(x,base+.52,z,.42,.51,.42,ivory,'prop')
      box(x,base+.89,z,.49,.39,.49,coral,'prop','sphere')
    }else{
      box(x,.04,-8.6,4.74,.12,4.47,index===9?'#373965':'#cbac8c','prop')
      for(const s of pair)box(x,.12,-8.6+s*2.1,4.67,.06,.13,ivory,'prop')
      if(j%2===0){
        group(x,-9.3,n++)
        continue
      }
      const z=-11.3
      box(x,.38,z,1,.76,1,ink,'prop')
      box(x,2.06,z,.19,3.3,.19,ink,'prop')
      box(x,3.86,z,.78,.93,.78,ivory,'prop','sphere')
      box(x,4.32,z,.93,.15,.93,ink,'prop')
      box(x+.66,2.75,z,1.27,1.37,.09,accent,'prop')
      for(const s of pair)box(x+.63,2.75+s*.35,z+.06,.86,.11,.07,ivory,'prop')
    }
  }
  if(index===0)return
  // 中景按用途布置成组实物，保留原有台面、通道和支撑点。
  const prop=(x,y,z,w,h,d,c,lean)=>box(x,y,z,w,h,d,c,'prop',undefined,lean)
  const oval=(x,y,z,w,h,d,c)=>box(x,y,z,w,h,d,c,'prop','sphere')
  if(index===2){
    // 装卸区：叉车门架、双叉托盘、驾驶棚与绕线筒。
    const x=-4.7,z=-34
    prop(x,.95,z,3.55,1.04,1.94,sun)
    prop(x-1.23,1.61,z,1,.42,1.86,'#da7331')
    prop(x+.06,1.68,z,.81,.52,1.14,ink)
    prop(x-.31,2.07,z,.15,.84,1.14,ink)
    for(const s of pair){
      for(const j of pair){
        oval(x+s*1.19,.59,z+j*.94,1.18,1.18,.52,ink)
        oval(x+s*1.19,.59,z+j*1.17,.63,.63,.11,silver)
        prop(x+.16+s*.95,2.31,z+j*.81,.14,1.89,.14,ink)
      }
      prop(x+1.87,2,z+s*.67,.21,4,.21,ink)
      prop(x+3,.75,z+s*.67,2.5,.15,.24,silver)
    }
    prop(x+.16,3.31,z,2.43,.23,2,ink)
    oval(x-.61,3.58,z,.36,.34,.36,coral)
    prop(x+1.87,3.76,z,.23,.34,1.56,ink)
    prop(x+3.1,.96,z,2,.28,2,wood)
    for(const s of pair)prop(x+3.1+s*.48,1.64,z,.91,1.12,1.88,s<0?teal:aqua)
    for(const [u,v] of [[2.3,-21],[4.1,-21.6],[-10,-28],[16,-33]]){
      prop(u,.71,v,1.31,1.25,1.31,teal)
      for(const h of [.17,1.39])oval(u,h,v,1.89,.31,1.89,wood)
      for(const h of [.51,.78,1.05])prop(u,h,v+.66,1.17,.09,.07,silver)
    }
  }
  if(index===3){
    // 草地训练区：便携球门、斜撑、网绳和跳高落垫。
    for(const s of pair){
      prop(2+s*3,1.35,-35,.17,2.7,.18,ivory)
      prop(2+s*3,1.35,-36.35,.12,2.7,.13,silver)
      for(const h of [.11,2.63])prop(2+s*3,h,-35.7,.16,.16,1.55,ivory)
      prop(6+s*2.44,1.64,-25,.12,3.28,.14,ink)
      prop(6+s*2.44,.18,-25,.53,.35,1.08,coral)
      prop(6+s*1.1,.48,-26.65,2.16,.94,2.9,'#346fbb')
      prop(6+s*1.1,.99,-26.65,2.16,.16,2.9,aqua)
    }
    prop(2,2.67,-35,6.18,.19,.18,ivory)
    for(let j=-5;j<=5;j++)prop(2+j*.5,1.29,-36.35,.05,2.56,.05,silver)
    for(let j=1;j<=5;j++)prop(2,.5*j,-36.35,6,.046,.05,silver)
    for(let j=-2;j<=2;j++)prop(6+j,2.28,-24.91,1,.11,.11,j%2?ivory:sun)
    for(const [x,z] of [[-9,-26],[8,-35],[-2,-33]]){
      prop(x,.98,z,.1,1.96,.11,ivory)
      prop(x+.42,1.74,z,.81,.49,.08,coral)
      oval(x+.8,.43,z+.59,.78,.78,.78,ivory)
    }
  }
  if(index===4){
    // 湖岸：弧形石滩、香蒲、水边木桩。草坪保留小径和野餐空间。
    for(const [x,z] of [[-7,-18.3],[-3.1,-16.5],[.2,-16.2],[6.8,-16.4],[8.3,-16.8],[13.6,-16.9]]){
      oval(x,.37,z,2.23,.94,1.48,'#728e85')
      oval(x-.73,.3,z+.44,1.44,.7,1.33,'#a4aaa0')
      for(let j=-1;j<=1;j++){
        const h=1.26+.28*Math.cos(j*3+x)
        prop(x+j*.32,h/2,z-.46,.095,h,.13,green,j*.14)
        oval(x+j*(.32+h*.07),h,z-.46,.19,.56,.19,j?wood:sun)
      }
    }
    for(const [x,z] of [[-6.7,-24.1],[5.7,-32.7],[17.8,-37.6]]){
      prop(x,.09,z,4.9,.09,3.2,ivory)
      for(let j=-2;j<=2;j++)prop(x+j*.94,.15,z,.49,.04,3.19,coral)
      prop(x+.69,.61,z+.32,1.68,.91,1.21,wood)
      prop(x+.69,1.1,z+.32,1.83,.16,1.34,sun)
      for(const s of pair)prop(x+.69+s*.53,1.4,z+.32,.1,.55,.15,wood)
      prop(x+.69,1.68,z+.32,1.14,.13,.15,wood)
      for(const s of pair)oval(x-1.2,.44,z+s*.62,1.36,.57,1.13,s>0?teal:sun)
    }
    for(const [x,z] of [[-26,-42],[10.6,-39],[-31,-26]]){
      prop(x,2.7,z,.68,5.4,.65,wood)
      for(let j=-2;j<=2;j++){
        const h=5.3+1.1*Math.cos(j*1.3)
        oval(x+j*1.13,h,z,3.56,3.2,3.43,j%2?'#58a65a':'#87bd52')
        oval(x+j*1.37,h-1.25,z+1.34,1.09,3.35,.78,green)
      }
    }
  }
  if(index===5){
    // 环形广场的旋转茶杯和弧形排队栏。
    for(let j=0;j<5;j++){
      const x=Math.cos(j*tau/5)*5.44,z=-30+Math.sin(j*tau/5)*4.42
      const c=[sun,aqua,'#d64b83',coral,'#8061bf'][j]
      oval(x,.23,z,3.74,.43,3.45,ivory)
      oval(x,.99,z,3,1.76,2.89,c)
      oval(x,1.56,z,3.07,.31,2.92,ivory)
      oval(x,1.69,z,2.54,.14,2.43,teal)
      oval(x+1.54,1.21,z,.92,.97,.36,c)
    }
    for(let i=-3;i<=3;i++){
      const z=-21.9-i*i*.17
      prop(i*1.45,.65,z,.11,1.3,.11,ink)
      oval(i*1.45,1.35,z,.33,.33,.33,sun)
      if(i<3)prop(i*1.45+.72,.92,z-.17*(i+.5),1.45,.15,.16,coral)
    }
  }
  if(index===6){
    // 操场后沿的班级公告栏，球场侧边的训练球车。
    for(const s of pair)prop(-2+s*2.6,1.62,-38,.21,3.24,.24,ink)
    prop(-2,2.12,-38,5.86,2.31,.33,teal)
    prop(-2,3.41,-38,6.34,.24,1.04,'#d76841')
    for(let j=-2;j<=2;j++){
      prop(-2+j*1.05,2.13,-37.81,.87,1.52,.08,j%2?ivory:sun)
      for(const h of [1.96,2.36])prop(-2+j*1.05,h,-37.74,.63,.12,.07,teal)
    }
    for(const [x,z] of [[-6.3,-24.4],[10,-37.3],[-19,-33]]){
      for(const s of pair){
        oval(x+s*1.32,.3,z,.56,.58,.68,ink)
        prop(x+s*1.43,1.17,z,.14,1.67,1.1,ivory)
      }
      for(const h of [.59,1.48])prop(x,h,z,3,.14,1.17,teal)
      for(const h of [1.05,1.94])for(let j=-1;j<=1;j++){
        oval(x+j*.93,h,z,.91,.91,.91,'#f67a39')
        oval(x+j*.93,h,z,.93,.083,.93,ink)
      }
    }
  }
  if(index===7){
    // 仪仗鼓、石灯龛和垂穗旗分列步道外侧，正门留空。
    for(const [x,z] of [[-4.85,-24],[5.5,-34],[-11,-42],[11,-21]]){
      prop(x,.22,z,1.79,.44,1.79,'#89726b')
      prop(x,1.11,z,.63,1.5,.63,'#b59779')
      prop(x,1.83,z,1.62,.26,1.62,ink)
      prop(x,2.35,z,1.11,.97,1.1,sun)
      for(const s of pair)prop(x+.51*s,2.35,z+.55,.13,1,.12,wood)
      for(let j=0;j<3;j++)prop(x,2.92+j*.21,z,2-j*.48,.24,2-j*.48,teal)
      oval(x,3.65,z,.44,.51,.44,sun)
    }
    for(const [x,z] of [[6.3,-42],[-10.4,-19],[17,-29]]){
      for(const s of pair)prop(x+s*.85,1,z,.27,2,1.12,wood,s*.27)
      oval(x,2.2,z,3.12,3.12,1.97,'#ae322c')
      oval(x,2.2,z+.84,2.64,2.64,.45,ivory)
      oval(x,2.2,z+1.05,1.27,1.27,.14,coral)
      prop(x+2.11,2.7,z,.13,5.4,.13,wood)
      prop(x+2.85,3.8,z,1.42,2.66,.11,coral)
      prop(x+2.85,3.9,z+.07,.72,1.42,.05,sun)
      for(let j=-1;j<=1;j++)prop(x+2.85+j*.51,2.2,z,.12,.62,.1,sun)
    }
  }
  if(index===8){
    // 站台候车座、时钟与自助购票机，双轨上方不放置障碍。
    for(const [x,z] of [[-12,-26],[-2,-43],[10,-20.8]]){
      for(const s of pair)prop(x+s*1.65,.56,z,.23,1.12,.97,ink)
      prop(x,.93,z,4.95,.18,1.25,silver)
      for(let j=-1;j<=1;j++){
        prop(x+j*1.6,1.07,z,1.53,.23,1.16,'#317cc1')
        prop(x+j*1.6,1.68,z-.51,1.53,1.34,.22,teal)
      }
    }
    for(const [x,z] of [[-2.6,-27],[13,-43],[-14,-20.5]]){
      prop(x,1.59,z,1.97,3.16,1.19,teal)
      prop(x,2.24,z+.6,1.55,1.26,.11,ink)
      prop(x,2.24,z+.67,1.31,.97,.06,'#92eddb')
      prop(x,1.24,z+.66,1.6,.25,.39,ivory)
      prop(x,.61,z+.61,1,.26,.09,ink)
      prop(x,3.09,z,2.12,.28,1.29,sun)
    }
    prop(-.5,2.4,-27,.21,4.8,.21,ink)
    oval(-.5,4.55,-27,2.12,2.12,.49,ink)
    oval(-.5,4.55,-26.8,1.83,1.83,.25,ivory)
    prop(-.29,4.84,-26.65,.15,.72,.12,ink,.65)
    prop(-.77,4.49,-26.65,.61,.14,.1,ink)
  }
  if(index===9){
    // 夜间车道留出路口和斑马线，街沿设发光隔离桩。
    for(const [x,z,c] of [[-6.6,-34,'#fc5585'],[2.2,-37,'#5793df'],[6.7,-17.8,'#9753da']]){
      prop(x,.83,z,2.72,1.14,4.84,c)
      prop(x,1.67,z,2.38,1.14,2.87,ink)
      prop(x,2.26,z,2.46,.22,2.85,c)
      prop(x,2.52,z,.98,.34,.57,sun)
      for(const s of pair){
        for(const j of pair)oval(x+s*1.29,.49,z+j*1.47,.55,.93,.95,'#101635')
        prop(x+s*.87,.98,z+2.44,.68,.29,.12,x<0?'#ff4359':ivory)
        prop(x+s*.87,.079,z+3.3,.48,.03,1.68,x<0?'#843559':'#5384b6')
      }
      prop(x,.51,z+2.44,.74,.28,.09,ivory)
    }
    for(const [x,z] of [[-9.1,-30.2],[9.2,-36.5],[-9.1,-24.1],[9.2,-18.1]]){
      for(const j of [-1,0,1]){
        prop(x,.66,z+j*1.47,.29,1.32,.31,ink)
        prop(x,1.19,z+j*1.47,.32,.27,.34,j?'#5af6ff':'#ff6ac1')
      }
    }
  }
  for(const s of pair){
    for(let i=0;i<4;i++){
      const x=s*(4.1+i*8.6),z=-14.1
      if(!clear(x,z,2.8,2.5))continue
      if(index===2){
        // 系泊浮台与黑黄护舷。
        box(x,.22,z,4.7,.38,3.1,'#88583c','prop')
        for(let k=-2;k<=2;k++)box(x+k*.92,.48,z,.86,.14,3,k%2?'#d99052':'#e7ae6d','prop')
        for(const t of pair){
          box(x+t*1.7,.9,z+.98,.55,.9,.54,ink,'prop')
          box(x+t*1.7,1.29,z+.98,.65,.18,.65,sun,'prop')
        }
      }else if(index===4){
        for(let k=-2;k<=2;k++){
          box(x+k*.73,.15,z+Math.cos(k),1.39,.18,1.17,green,'prop','sphere')
          if(k%2)box(x+k*.73,.36,z+Math.cos(k),.52,.41,.52,'#ff8a9a','prop','sphere')
        }
      }else if(index===3||index===6){
        for(let k=-1;k<=1;k++){
          const u=x+k*1.16
          box(u,.16,z,.77,.26,.77,ink,'prop')
          box(u,.58,z,.51,.7,.51,coral,'prop')
          box(u,.78,z,.55,.13,.55,ivory,'prop')
          box(u,.99,z,.31,.3,.31,coral,'prop')
        }
      }else{
        box(x,.55,z,3.3,1.1,1.4,index===9?ink:wood,'prop')
        box(x,1.08,z,3.51,.19,1.5,ivory,'prop')
        for(let k=-1;k<=1;k++){
          box(x+k,1.42,z,1.36,1.09,1.3,index===9?teal:green,'prop','sphere')
          box(x+k+.1,1.84,z+.31,.43,.45,.43,k?accent:sun,'prop','sphere')
        }
      }
    }
  }
}

export function wheel(boxes,time){
  for(let i=0;i<16;i++){
    const a=i*tau/16+time*.00014,u=13*Math.cos(a),v=13*Math.sin(a)
    const x=3+u,y=16+v
    const add=(x,y,z,w,h,d,color,shape,lean)=>boxes.push({x,y,z,w,h,d,color,shape,lean,part:'wheel'})
    if(Math.abs(v)<.23)add(3+u/2,16+v/2,-61.4,Math.abs(u),.23,.23,ivory)
    else add(3+u/2,16+v/2,-61.4,.23*Math.hypot(1,u/v),Math.abs(v),.23,ivory,undefined,u/v)
    add(x,y-.6,-59.3,.16,1.4,.17,ink)
    add(x,y-1.25,-58.9,2.9,2.6,2.3,[coral,sun,aqua,'#f34b83'][i%4],'sphere')
    add(x,y-1,-57.85,1.8,.88,.27,ink)
    add(x,y-.28,-58.85,2.7,.34,2.3,sun)
  }
}

export function venue(index,box){
  const b=(x,y,z,w,h,d,c)=>box(x,y,z,w,h,d,c,'decor')
  const oval=(x,y,z,w,h,d,c)=>box(x,y,z,w,h,d,c,'decor','sphere')
  const stripe=(x,z,w,d,c,t=.02)=>b(x,t/2,z,w,t,d,c)
  // 斜梁的端点在同一竖直面，按斜率补偿视觉厚度。
  function beam(x,y,u,v,z,r,c,d=r){
    const h=Math.abs(v-y)
    if(h<r*.65)return b((x+u)/2,(y+v)/2,z,Math.abs(u-x)+r,r,d,c)
    const lean=(u-x)/(v-y)
    box((x+u)/2,(y+v)/2,z,r*Math.hypot(1,lean),h,d,c,'decor',undefined,lean)
  }
  function arch(x,y,z,r,t,c,start=0,end=tau,n=32){
    for(let i=0;i<n;i++){
      const a=start+(end-start)*i/n,f=start+(end-start)*(i+1)/n
      beam(x+r*Math.cos(a),y+r*Math.sin(a),x+r*Math.cos(f),y+r*Math.sin(f),z,t,c)
    }
  }
  const floor=['#b6b6ac','#67b96c','#92cd77','#ffda9c','#de9566','#dcb486','#8796a1','#505581'][index-2]
  b(0,-.5,-55,220,1,200,floor)

  if(index===2){
    // 箱港：双桁架、吊具、红色吃水线和分层驾驶台。
    const sea='#258fad',steel='#285477',orange='#ff8538'
    const cargo=[aqua,coral,sun,'#3673a1','#f28d49']
    stripe(0,-100,220,110,sea)
    stripe(0,14,220,58,sea)
    for(let i=0;i<72;i++)stripe(i*37%123-61,i%3?-46-i%17:-14+i%16,1+i%6,.16,i%2?'#7ddedd':'#58b7cf',.04)
    for(const x of [-19,34]){
      const z=x<0?-58:-74
      b(x,.65,z,15,1.3,8,steel)
      for(const s of pair){
        beam(x+5*s,1,x+1.8*s,20,z,1.3,orange,3)
        beam(x+s*14,21,x,27,z,.21,steel)
        b(x,21+s,z,34,.48,2,orange)
        b(x+s*4,2,z+1,2.4,2,3,ink)
      }
      for(let i=0;i<16;i++)beam(x-16+i*2,20+2*(i%2),x-14+i*2,22-2*(i%2),z,.26,orange)
      b(x,24,z,.9,7,1.3,orange)
      b(x,27.7,z,.6,.5,.6,coral)
      b(x,12,z,7,.9,2,orange)
      b(x+3,19,z+1,3.4,3,3,ivory)
      b(x+3,19,z+2.55,2.8,1.8,.2,steel)
      for(const s of pair)b(x+11+s,16.6,z,.13,7,.13,ink)
      b(x+11,13,z,5,.5,1,sun)
      b(x+11,11.6,z,5,2.3,2.5,coral)
    }
    b(7,1,-64,42,2,8,coral)
    b(7,3.5,-64,44,3,8.2,ink)
    for(let i=0;i<4;i++)b(-14-i*.55,1+i,-64,2+i*1.1,1,7-i*.25,i?ink:coral)
    b(5,5.1,-64,48,.35,8.5,ivory)
    for(let i=0;i<7;i++){
      for(let j=0;j<1+(i%3);j++){
        const x=i*4.6-11
        b(x,6.55+2.6*j,-64,4.5,2.5,6,cargo[(i+2*j)%5])
        for(let k=-2;k<=2;k++)b(x+k*.8,6.55+2.6*j,-60.94,.14,2.2,.15,steel)
      }
    }
    b(22,9,-64,7,8,6,ivory)
    b(22,13,-64,9,3,7,ivory)
    for(let i=-3;i<=3;i++)b(22+i*1.15,13,-60.4,.86,1.6,.3,ink)
    b(22,14.7,-64,9.4,.5,7,coral)
    b(21,17,-64,.23,5,.23,ivory)
    b(21,18,-64,3,.28,.3,ivory)
    for(const s of pair){
      for(let i=0;i<7;i++)for(let j=0;j<=i%3;j++)b(s*(43+5*i),1.55+3*j,-48-i%2*3,4.9,3,5,cargo[(i+j)%5])
      for(const x of [7,20,33])stripe(x*s,-30,.24,29,ivory)
      for(let i=0;i<14;i++)stripe(s*(1+3*i),-42,1.8,.8,i%2?ink:sun)
      for(let i=0;i<5;i++){
        const x=s*(i*6+4)
        b(x,.32,-14.6,.65,.64,.65,ink)
        b(x,.72,-14.6,1.14,.22,.84,sun)
        stripe(x,-27,3,.36,sun)
      }
    }
    for(const z of [-36,-19])stripe(0,z,88,.32,sun,.04)
  }

  if(index===3){
    // 田径场：扇形看台、高杆灯和悬挑顶棚。
    const track='#dd6352',blue='#3976bd'
    for(let i=-6;i<=6;i++)stripe(i*7,-30,7,30,i%2?'#55b56c':'#77c875')
    for(const z of [-41,-15]){
      stripe(0,z,110,9,track,.03)
      for(let i=-3;i<=3;i++)stripe(0,z+i*1.4,110,.11,ivory,.048)
      for(let i=-3;i<=3;i++)stripe(7+i*.56,z+i*1.4,.22,1.34,ivory,.05)
    }
    for(const x of [-25,0,25])stripe(x,-28,.18,16,ivory,.035)
    for(const s of pair){
      stripe(s*21,-28,.16,9,ivory,.035)
      for(const z of [-32.5,-23.5])stripe(s*23,z,4,.16,ivory,.037)
      const x=s*24
      b(x,12,-68,.64,24,.64,ink)
      b(x,24,-68,8,4,1,ink)
      for(let j=-2;j<=2;j++)for(let k of pair)b(x+1.5*j,24+k*.88,-67.4,1.18,1.22,.25,'#fffcbc')
      for(let j=0;j<7;j++){
        b(s*(44+j*2),1+j*.8,-33,2,2+j*1.6,25,blue)
        b(s*(44+j*2),2.1+j*1.6,-33,2,.2,25,ivory)
      }
    }
    for(let i=0;i<48;i++){
      const a=i*tau/48
      stripe(5*Math.cos(a),-28+5*Math.sin(a),.24+.55*Math.abs(Math.sin(a)),.24+.55*Math.abs(Math.cos(a)),ivory,.04)
    }
    for(let j=-4;j<=4;j++){
      const x=j*8,z=-51+.26*j*j
      for(let k=0;k<8;k++){
        const h=1.2+k*1.23
        b(x,h/2,z-k*1.7,8,h,1.7,'#c4d6db')
        for(let i=-1;i<=1;i++)b(x+i*2.25,h+.39,z-k*1.7,2.08,.78,1.36,[blue,coral,ivory,sun][(j+8+Math.floor(k/2))%4])
      }
      b(x,8,z-14,.6,16,.8,ink)
      if(Math.abs(j)>1){
        b(x,16,z-9,8,1,13,ivory)
        b(x,15.6,z-2.4,8,.7,.35,blue)
        beam(x-3,16,x,20,z-11,.35,aqua)
        beam(x,20,x+3,16,z-11,.35,aqua)
      }
    }
    b(0,15,-63,21,9,2,ink)
    for(const s of pair){
      b(s*7,15,-61.9,3.7,6,.3,s<0?coral:blue)
      for(const m of pair){
        b(s*3+m*1.2,15,-61.85,.52,4,.3,ivory)
        b(s*3,15+m*2,-61.85,2.9,.5,.3,ivory)
      }
      b(0,15+s,-61.85,.55,.55,.3,sun)
    }
    for(let i=-7;i<=7;i++)b(i*3,.4,-10,2.93,.8,.5,i%2?blue:ivory)
  }

  if(index===4){
    // 湖湾：叠瀑、拱桥、林线和临水木栈道。
    const lake='#43c0c3',wood='#b86b43',pine='#26866d'
    stripe(0,-98,220,104,lake)
    stripe(0,14.5,220,61,lake)
    for(let i=-3;i<=3;i++){
      const x=i*18,h=17+8*Math.sin(4*i)
      oval(x,0,-83-i%3*4,32,h*2,26,i%2?'#52a68a':'#64b592')
      b(x,2,-71,18,4,12,pine)
    }
    for(let i=0;i<8;i++){
      const x=4+i*2.7,h=12+3*Math.cos(i*2)
      b(x,h/2,-67,2.8,h,9,i%2?'#789aa0':'#658b89')
      b(x,h,-67,3,1.4,9.3,'#7bc756')
      if(i>0&&i<7){
        b(x,5.7,-62,2.74,11.4,1.8,'#74dcdf')
        b(x-.6,5.9,-61,.62,11.4,.28,'#b7fff4')
        oval(x,.6,-60,4.8,2.1,3.4,'#e0fff6')
      }
    }
    for(let i=0;i<18;i++){
      const x=(i%2?-1:1)*(i*2.7+13),z=-56-i%4*3,h=7+i*7%11
      b(x,h*.26,z,.8,h*.52,.8,wood)
      oval(x,h*.66,z,h*.45,h*.83,h*.46,i%3?'#429f5d':'#91cd50')
    }
    for(let i=-11;i<=11;i++){
      const x=i*1.6-7,y=5-i*i*.035
      b(x,y,-53,1.64,.9,4.5,wood)
      b(x,y+1.2,-50.9,.24,1.9,.24,coral)
      b(x,y+2.1,-50.9,1.66,.22,.34,coral)
      if(i%4===0)b(x,y*.5,-53,.76,y,3.8,'#815141')
    }
    for(let i=0;i<58;i++){
      const x=i*23%87-43
      stripe(x,i%2?-47-i%12:-15+i%10,.7+i%4,.14,'#aeefe4',.045)
    }
    for(let i=0;i<10;i++){
      const x=i*9-40
      stripe(x,-44,9,4+i%4,'#73bc67')
      stripe(x,-17,9,5+i%3,'#71b763')
      for(let j=0;j<3;j++)stripe(x+j*.75,-22-i*7%16,.47,.18,'#caea80',.04)
    }
    for(let j=-8;j<=8;j++)stripe(j*5,-30+4*Math.sin(j*.58),5,4.7,'#efce95')
    for(let i=-12;i<=12;i++){
      b(-6+i*.43,.24,-13,.4,.44,4,wood)
      if(i%6===0)b(-6+i*.43,.5,-11.2,.29,1,.3,'#73493d')
    }
    for(let i=0;i<8;i++)oval(2+i*.74,.1,-11-i*7%4,1.05,.14,.82,'#7bd467')
  }

  if(index===5){
    // 摩天轮：双圈轮缘、辐条和始终竖直的彩色吊舱。
    const pink='#f34b83',violet='#8058be',pop=[coral,sun,aqua,pink]
    const cx=3,cy=16
    for(const s of pair){
      beam(cx+s*8,0,cx,cy,-62,1.15,violet,2)
      beam(cx+s*8,0,cx,cy,-59,.86,ivory,1)
    }
    arch(cx,cy,-61,13,.62,pink)
    arch(cx,cy,-61,11.5,.33,ivory)
    oval(cx,cy,-58,4.8,4.8,2,sun)
    oval(cx,cy,-57,2.8,2.8,1,pink)
    for(const x of [-41,-18,23,44]){
      const z=x<0?-51:-54
      b(x,2,z,13,4,9,'#f49da1')
      for(let j=-5;j<=5;j++){
        const h=6-Math.abs(j)
        b(x+j*1.22,4+h/2,z,1.22,h,10,j%2?coral:ivory)
        b(x+j*1.22,3.7,z+5,1.22,1,1,j%2?coral:ivory)
      }
      b(x,1.6,z+4.51,3.8,3.2,.25,violet)
      b(x,11.3,z,.22,3,.22,ink)
      b(x+1.1,12,z,2.2,1.3,.23,sun)
      for(const s of pair)oval(x+s*5,4,z+5,1.3,1.3,1.3,sun)
    }
    for(let i=-22;i<22;i++){
      const h=14+6*Math.sin(i*.58)
      beam(i*3,h,i*3+3,14+6*Math.sin((i+1)*.58),-75,.63,coral)
      if(i%2===0)b(i*3,h/2,-75,.51,h,.55,aqua)
    }
    for(let j=-5;j<=5;j++){
      stripe(j*8,-30,4,30,'#ffbc83')
      for(let i=0;i<5;i++)stripe(j*8+4,-19-i*5.7,1.1,1.1,ivory,.035)
    }
    for(let i=0;i<4;i++)oval(0,.032+i*.01,-30,24-6*i,.02,18-4*i,[pink,ivory,aqua,sun][i])
    for(let i=-15;i<=15;i++)b(i*1.45,.45,-12,1.4,.9,1,pop[(i+16)%4])
  }

  if(index===6){
    // 红砖校园：错位钟楼、连廊和双篮架。
    const brick='#d3664e',tile='#267b82',glass='#417697'
    for(const s of pair){
      const x=-6+s*23,z=s<0?-61:-68
      b(x,6,z,37,12,12,brick)
      b(x,12.5,z,38,1,13,tile)
      for(let j=0;j<3;j++){
        const y=2+j*4
        b(x,y-1.6,z+6,37,.48,.85,ivory)
        for(let i=-4;i<=4;i++){
          b(x+i*3.9,y,z+6,2.84,2.62,.38,glass)
          b(x+i*3.9,y,z+6.2,.16,2.62,.12,ivory)
          b(x+i*3.9,y+1.34,z+6,3.24,.3,1,ivory)
        }
      }
      for(let i=-4;i<=4;i++){
        const u=s*(38+i*3),h=5+Math.sin(i)*2
        b(u,1.8,-51+i%2,.46,3.6,.46,ink)
        oval(u,h,-51+i%2,4.7,h*1.37,4.7,i%2?'#75bd58':'#42a077')
      }
      const u=s*16
      b(u,2.6,-48,.25,5.2,.32,tile)
      b(u,5.2,-48,4,2.6,.36,ivory)
      b(u,5,-47.75,2,1.6,.22,coral)
      b(u,5,-47.6,1.6,1.2,.12,ivory)
      b(u,4.45,-47,1.5,.18,1.42,coral)
    }
    b(-6,10,-58,11,20,12,brick)
    for(const s of pair)b(-6+5*s,10,-52,.74,20,.84,ivory)
    for(const y of [6,12,20])b(-6,y,-58,12,.63,13,ivory)
    for(let i=0;i<6;i++)b(-6,20.75+i,-58,12-i*2,1,13-i*2,tile)
    b(-6,27,-58,.3,3,.3,ivory)
    b(-4.7,28,-58,2.6,1.3,.24,coral)
    for(const x of [-8,-6,-4]){
      b(x,2.3,-51.93,1.84,4.6,.32,ink)
      b(x,9,-51.93,1.25,3,.32,glass)
    }
    oval(-6,16,-51.8,7.3,7.3,1,ink)
    oval(-6,16,-51.47,6.6,6.6,.82,ivory)
    for(let i=0;i<12;i++)b(-6+2.7*Math.cos(i*tau/12),16+2.7*Math.sin(i*tau/12),-51,.33,.42,.16,ink)
    beam(-6,16,-7.6,17,-50.8,.35,ink)
    beam(-6,16,-4.3,17.8,-50.8,.29,ink)
    stripe(0,-30,37,22,'#3eaaac')
    for(const x of [-18,0,18])stripe(x,-30,.22,20,ivory,.05)
    for(const s of pair){
      stripe(0,-30+10*s,36,.2,ivory,.05)
      stripe(14*s,-30,8,7,'#f47b4d',.032)
      for(const z of [-33.5,-26.5])stripe(14*s,z,8,.15,ivory,.05)
    }
    for(const x of [-10,0,10])for(let i=0;i<36;i++){
      const a=i*tau/36
      stripe(x+3.5*Math.cos(a),-30+3.5*Math.sin(a),.22+.56*Math.abs(Math.sin(a)),.22+.56*Math.abs(Math.cos(a)),ivory,.05)
    }
    for(let i=-6;i<=6;i++){
      b(i*4,.32,-13,3.95,.64,1.3,brick)
      b(i*4,.83,-13,3.86,.42,1.25,'#62a65a')
    }
  }

  if(index===7){
    // 古城三门：斗拱、飞檐、金色脊饰，街边悬灯。
    const jade='#20736e',red='#c63b31',gold='#ffcf61',stone='#95716a'
    function lantern(x,y,z){
      oval(x,y,z,2.12,2.66,2.12,'#ff4736')
      for(const s of pair)b(x,y+1.27*s,z,1.23,.31,1.21,gold)
      b(x,y-2,z,.25,1.3,.25,coral)
    }
    function roof(x,y,z,w){
      for(let j=0;j<4;j++){
        b(x,y+j*.71,z,w-j*2,.75,8-j*1.7,j?jade:ink)
        for(const s of pair)beam(x+s*(w/2-2-j),y+j*.71,x+s*(w/2+1-j),y+1.4+j*.71,z,.61,j?jade:gold,8-j*1.7)
      }
      b(x,y+2.9,z,w-6,.3,2,gold)
      b(x,y-.41,z,w,.22,8.1,gold)
    }
    for(const s of pair){
      for(let i=0;i<4;i++){
        const x=s*(27+i*12),z=-65+i*3
        b(x,4,z,12,8,9,'#f6dfb0')
        roof(x,8,z,13)
        for(let j=-2;j<=2;j++){
          b(x+j*2.2,3.4,z+4.53,1.87,6,.2,red)
          b(x+j*2.2,4.6,z+4.74,1.42,2.7,.24,ink)
        }
        lantern(x,6,z+6)
      }
      for(const x of [9,20]){
        const h=x===9?20:14
        b(s*x,h/2,-55,1.45,h,2,red)
        for(const y of [.6,2,h-4,h-2])b(s*x,y,-55,2.3,1,2.8,y<3?stone:gold)
        for(let i=0;i<3;i++)b(s*x,h-2+i*.6,-55,3+i,.49,4+i,i%2?red:jade)
      }
      roof(s*15,14,-55,13)
      b(s*14.5,11.5,-55,11,2.9,2,red)
      lantern(s*14.5,8.6,-54)
      lantern(s*7,12.5,-53)
    }
    b(0,17,-55,20,5,3,red)
    b(0,17,-53.4,12,3.7,.4,gold)
    b(0,17,-53.1,11.5,3.2,.3,jade)
    for(let i=-2;i<=2;i++)oval(i*2,17,-52.9,1.2,1.2,.34,gold)
    roof(0,20,-55,24)
    b(0,22.8,-55,13,2,4,red)
    roof(0,24,-55,17)
    for(let j=-7;j<=7;j++)stripe(j*4,-30,.09,31,'#bf936b')
    for(let i=0;i<12;i++)stripe(0,-15-i*2.7,65,.08,'#c19872')
    stripe(0,-31,8,33,red,.033)
    for(const s of pair){
      for(const x of [3.4,3.7])stripe(x*s,-31,.11,33,gold,.05)
      for(let i=0;i<9;i++)stripe(2.95*s,-16-i*3.5,.44,.55,gold,.05)
    }
    for(let i=-9;i<=9;i++){
      b(i*2,.32,-13,1.98,.64,.82,stone)
      b(i*2,.73,-13,2,.2,1,ivory)
    }
  }

  if(index===8){
    // 火车站：玻璃拱顶、钢桁架、站台雨棚与流线列车。
    const rail='#365571',blue='#176ba0',glass='#79c6d1'
    b(-8,5,-71,44,10,8,glass)
    for(let i=-10;i<=10;i++){
      const x=2*i,h=Math.sqrt(21*21-x*x)*.78
      b(x-8,10+h/2,-71,2,h,6,glass)
      b(x-8,5+h/2,-67.8,.24,h+10,.5,rail)
    }
    for(const z of [-72,-63]){
      arch(-8,9,z,18,.76,rail,0,Math.PI,24)
      for(const x of [-26,10])b(x,4.5,z,.76,9,.8,rail)
      b(-8,9,z,37,.68,1,rail)
    }
    for(let i=1;i<12;i++){
      const a=i*Math.PI/12
      const x=-8+18*Math.cos(a),y=9+18*Math.sin(a)
      b(x,y,-67.5,.41,.43,9,ivory)
      beam(-8,9,x,y,-63,.32,rail)
    }
    arch(-8,9,-62.7,10,.5,ivory,0,Math.PI,20)
    for(const x of [-42,-31,17,28,39,50]){
      b(x,5,-58,.53,10,.55,rail)
      b(x,10,-58,11,.54,10,blue)
      for(const s of pair)beam(x,7,x+4*s,10,-58,.4,rail)
      b(x,9.55,-53,8,.3,.4,'#ffed98')
    }
    b(0,.46,-51,120,.92,8,rail)
    for(const i of [-2,-1,0,1]){
      const x=i*19+3
      b(x,3.5,-51,18.6,4.25,4.1,ivory)
      b(x,5.72,-51,18,.32,3.4,'#bdcfd4')
      b(x,2.3,-51,18.6,.58,4.23,blue)
      b(x,3.98,-51,18.6,1.99,4.2,ink)
      for(let j=-3;j<=3;j++)b(x+2*j,4,-48.84,1.7,1.3,.22,'#5989a0')
      for(const s of pair){
        b(x+s*8,3.5,-48.82,1.2,3.73,.27,blue)
        b(x+s*8,4,-48.63,.85,1.45,.12,glass)
        for(const n of pair)oval(x+6*s+n,.98,-49,.99,.99,.43,ink)
      }
      beam(x-3,5.9,x+1,7,-51,.15,rail)
      beam(x+1,7,x-1,8,-51,.15,rail)
    }
    oval(31.3,3.15,-51,13,3.74,4.1,ivory)
    oval(32,4.1,-51,7,2.32,3.93,ink)
    b(33,2.31,-48.99,4,.54,.24,blue)
    for(const x of [-40,-18,4,26,48]){
      b(x,4,-55,.27,8,.28,ink)
      b(x,8,-53,.2,.21,5,ink)
    }
    b(0,8,-51,110,.1,.1,ink)
    for(const z of [-39,-32]){
      stripe(0,z,140,5,'#526475')
      for(let i=-35;i<=35;i++)stripe(i*1.5,z,.53,4,'#846758',.033)
      for(const s of pair)stripe(0,z+s*1.25,140,.26,'#d3e1dc',.06)
    }
    for(const z of [-43,-27,-16]){
      stripe(0,z,110,.41,sun)
      for(let i=-12;i<=12;i++)stripe(i*4,z+.74,2,.25,ivory)
    }
    for(let j=-7;j<=7;j++)b(j*3,.32,-12,2.84,.64,1.27,j%2?blue:ivory)
  }
}
