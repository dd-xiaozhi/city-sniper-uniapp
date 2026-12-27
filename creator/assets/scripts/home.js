const navy='#10243b',mint='#66f4c5',gold='#ffcf42'

export function drawHome(ctx,h,bottom,canChoose,spatial,notice,logo){
  const y=Math.min(h*.85,h-bottom-52)
  function fade(top,base,...colors){
    const g=ctx.createLinearGradient(0,top,0,base)
    colors.forEach((color,i)=>g.addColorStop(i/(colors.length-1),color))
    return g
  }
  function paint(fill,stroke,width){
    if(fill){ctx.fillStyle=fill;ctx.fill()}
    if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=width;ctx.stroke()}
  }
  function box(x,t,w,b,r,fill,stroke,width){
    ctx.beginPath()
    ctx.moveTo(x+r,t)
    ctx.arcTo(x+w,t,x+w,t+b,r)
    ctx.arcTo(x+w,t+b,x,t+b,r)
    ctx.arcTo(x,t+b,x,t,r)
    ctx.arcTo(x,t,x+w,t,r)
    ctx.closePath()
    paint(fill,stroke,width)
  }
  function shape(fill,stroke,width,...points){
    ctx.beginPath()
    ctx.moveTo(points[0],points[1])
    for(let i=2;i<points.length;i+=2)ctx.lineTo(points[i],points[i+1])
    if(fill)ctx.closePath()
    paint(fill,stroke,width)
  }
  function label(text,x,t,size,color,edge,weight){
    ctx.font='bold '+size+'px "Microsoft YaHei", sans-serif'
    if(edge){
      ctx.strokeStyle=edge
      ctx.lineWidth=weight
      ctx.strokeText(text,x,t)
    }
    ctx.fillStyle=color
    ctx.fillText(text,x,t)
  }
  ctx.save()
  ctx.lineJoin=ctx.lineCap='round'
  ctx.textAlign='center'
  ctx.textBaseline='middle'
  if(logo){
    ctx.imageSmoothingQuality='high'
    ctx.drawImage(logo,35,Math.max(50,h*.16-59),330,330*512/1440)
  }
  ctx.fillStyle=fade(y-180,h,'rgba(6,21,40,0)','rgba(6,21,40,.53)','rgba(6,21,40,.9)')
  ctx.fillRect(0,y-180,400,h-y+180)
  ctx.translate(200,y)

  if(canChoose){
    box(-94,-99,188,42,21,navy,'#95b6cd',1.5)
    box(spatial?1:-91,-96,90,36,18,fade(-96,-60,'#abffe3',mint,'#3bdeb0'))
    for(const side of [-1,1]){
      const color=(side>0)===spatial?navy:'#e4f3ff'
      const x=46*side-21
      if(side<0){
        box(x-6,-86,13,12,2,null,color,1.8)
        shape(null,color,1.8,x-9,-82,x-9,-71,x+3,-71)
      }else{
        shape(null,color,1.8,x,-87,x+8,-83,x+8,-74,x,-69,x-8,-74,x-8,-83,x,-87)
        shape(null,color,1.8,x-8,-83,x,-79,x+8,-83)
        shape(null,color,1.8,x,-79,x,-70)
      }
      label(side<0?'原版':'三维',46*side+11,-78,16,color)
    }
  }

  // 金色按钮的下沿和面板分别着色，保持暗底上的厚度。
  box(-108,-37,216,78,23,'#06182b','#ffec99',1.5)
  box(-106,-36,212,73,21,'#ed7812',navy,4)
  box(-103,-33,206,62,18,fade(-33,29,'#fff08a',gold,'#ffaf14'),'#ffea74',2)
  box(-100,-30,200,56,15,null,'#dc841c',1.4)
  ctx.beginPath()
  ctx.moveTo(-97,-13)
  ctx.quadraticCurveTo(-97,-27,-82,-27)
  ctx.lineTo(82,-27)
  ctx.quadraticCurveTo(97,-27,97,-13)
  paint(null,'#fff9be',3)
  for(const side of [-1,1]){
    for(const x of [81,91])shape(null,x===81?'#994613':'#df8212',4,side*x,-10,side*(x-6),-2,side*x,6)
  }
  shape('#fff',null,0,72,-36,74,-29,81,-27,74,-25,72,-18,70,-25,63,-27,70,-29)
  ctx.save()
  ctx.transform(1,0,-.11,1,0,0)
  label('开始游戏',0,-1,30,'#fff5a8','#fff5a8',1.2)
  label('开始游戏',0,-3,30,navy,navy,.8)
  ctx.restore()

  // 奖杯
  ctx.save()
  ctx.translate(-152,-13)
  for(const side of [-1,1]){
    ctx.beginPath()
    ctx.moveTo(side*13,-17)
    ctx.lineTo(side*25,-17)
    ctx.quadraticCurveTo(side*25,1,side*10,2)
    paint(null,navy,9)
    paint(null,gold,3.5)
  }
  box(-4,3,8,12,2,gold,navy,3)
  box(-14,13,28,9,3,'#557696',navy,3.5)
  box(-8,15,16,5,1,gold)
  ctx.beginPath()
  ctx.moveTo(-17,-20)
  ctx.quadraticCurveTo(-16,6,0,8)
  ctx.quadraticCurveTo(16,6,17,-20)
  ctx.closePath()
  paint(fade(-18,8,'#fff492',gold,'#ff8619'),navy,3)
  box(-19,-24,38,7,3,'#ffe260',navy,3)
  shape(null,'#fffbd5',2,-15,-21,-4,-21)
  shape(null,'#fffbd5',2,-12,-13,-11,-8)
  shape(navy,null,0,0,-14,2,-9,8,-9,4,-5,5,1,0,-2,-5,1,-4,-5,-8,-9,-2,-9)
  shape('#fff',null,0,-16,-30,-14,-24,-8,-22,-14,-20,-16,-14,-18,-20,-24,-22,-18,-24)
  ctx.restore()
  label('荣誉',-152,25,18,'#fff',navy,5)

  // 带瞄准镜的步枪
  ctx.save()
  ctx.translate(152,-13)
  ctx.rotate(-.58)
  box(11,-4,24,6,2,'#cde7f6',navy,3)
  box(28,-6,8,10,2,'#729bb8',navy,3)
  shape('#dfedfa',navy,3,-12,0,4,0,8,13,0,14,-3,6,-8,6,-11,12,-17,12)
  shape(gold,navy,3.5,-34,-6,-16,-6,-9,-2,-13,3,-23,3,-33,8)
  shape(null,'#fff7c4',2,-30,-3,-21,-3)
  box(-16,-7,34,11,3,fade(-7,4,'#f4ffff','#79adca'),navy,3)
  box(-10,-13,13,6,1,navy)
  box(-16,-17,22,7,2,'#92b4cd',navy,2.5)
  box(2,-20,8,12,2,mint,navy,3)
  for(const x of [4,8,12])shape(null,navy,1.8,x,-3,x,0)
  ctx.restore()
  label('武器库',152,25,18,'#fff',navy,5)

  if(notice){
    const t=canChoose?-142:-87
    ctx.font='bold 17px "Microsoft YaHei", sans-serif'
    const w=ctx.measureText(notice).width+44
    box(-w/2,t-21,w,42,16,navy,mint,1.5)
    label(notice,0,t,17,'#fff')
  }
  ctx.restore()
  return (x,t)=>{
    if(canChoose&&Math.abs(t-y+78)<=22&&Math.abs(x-200)<=94)return x<200?'classic':'spatial'
    if(Math.abs(t-y)<=41){
      if(Math.abs(x-200)<=108)return 'start'
      if(Math.abs(x-48)<=38)return 'honor'
      if(Math.abs(x-352)<=38)return 'armory'
    }
    return ''
  }
}
