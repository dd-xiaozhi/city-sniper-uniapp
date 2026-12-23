import {species,covers,levels,depth,pose,aimY,footY,gait} from './model.js'
import {marketProps} from './market.js'

const lampGold='#f9c552',mural='#efab66',roof='#dbc59f',paving='#e4b884'
const tileStart=-960,tileWidth=41

// 与静态街景共用底色，巡逻经过砖缝时平滑变暗，前景车流和镜头不参与取色。
function marketFur(layout,t){
  let base=paving,light=0
  if(t.support==='lamp')base=lampGold
  if(t.support==='mural')base=mural
  if(t.support==='roof')base=roof
  if(t.support==='awning')base=layout.shops.find(([x,w])=>Math.abs(t.x-x)<w/2)[4]
  if(t.support==='street')light=-Math.round(5*Math.cos((t.x-tileStart)*2*Math.PI/tileWidth))
  const rgb=parseInt(base.slice(1),16)
  function tone(delta){
    const shift=delta+light
    return 'rgb('+[(rgb>>16)+shift,((rgb>>8)&255)+shift,(rgb&255)+shift]+')'
  }
  return {body:tone(-6),shade:tone(-16),pattern:tone(-23),highlight:tone(10),eye:tone(-39)}
}

export function brushes(c) {
  function rect(x,y,w,h,color,r=0){
    c.fillStyle=color
    if(!r) return c.fillRect(x,y,w,h)
    c.beginPath()
    c.moveTo(x+r,y)
    c.arcTo(x+w,y,x+w,y+h,r)
    c.arcTo(x+w,y+h,x,y+h,r)
    c.arcTo(x,y+h,x,y,r)
    c.arcTo(x,y,x+w,y,r)
    c.fill()
  }
  function poly(color,...p){
    c.fillStyle=color
    c.beginPath()
    c.moveTo(p[0],p[1])
    for(let i=2;i<p.length;i+=2)c.lineTo(p[i],p[i+1])
    c.fill()
  }
  function dot(x,y,r,color){
    c.fillStyle=color
    c.beginPath()
    c.arc(x,y,r,0,Math.PI*2)
    c.fill()
  }
  function label(str,x,y,size,color='#fff',weight=700,align='center'){
    c.fillStyle=color
    c.textAlign=align
    c.textBaseline='middle'
    c.font=weight+' '+size+'px sans-serif'
    c.fillText(str,x,y)
  }
  const ink='#302533'
  function animal(type,x,y,dir=1,scale=1,blend=0,stride=0,stance='stand',lift=0,fur){
    const lion=type==='lion',cat=type==='leopard'
    const hidden=fur||blend
    const dark=fur?.shade||'rgba(0,0,0,'+(1-blend)+')'
    const glint=fur?.highlight||'rgba(255,255,255,'+((1-blend)*1.45)+')'
    const k=species[type].scale
    const color=fur?.body||(blend?dark:species[type].color)
    const ink=fur?.pattern||(blend?glint:'#302533')
    const eye=fur?.eye||ink
    c.save()
    c.translate(x,y)
    c.scale(dir*scale*k,scale*k)
    const shade=hidden?dark:lion?'#bc5e20':cat?'#b87623':'#613b37'
    if(stance==='curl'){
      rect(-18,-10,24,19,color,9)
      poly(shade,-13,-6,-18,1,-18,6,-7,9,1,7,-7,3)
      poly(color,-15,0,-23,3,-21,8,-11,11,7,10,9,7,-10,8,-19,5)
      dot(-22,3,2,ink)
      dot(5,1,9,shade)
      for(const u of [1,9])dot(u,-6,2.5,color)
      rect(-1,-4,12,11,hidden?glint:'#f9bc49',5)
      rect(-3,3,9,4,hidden?glint:'#fff2ba',2)
      rect(1,0,4,1,eye)
      rect(8,0,3,1,eye)
      dot(2,4,1.4,eye)
      c.restore()
      return
    }
    const rest=stance==='rest',sit=stance==='sit'
    const near=Math.max(0,lift),far=Math.max(0,-lift)
    if(rest||sit){
      poly(color,-14,2,-23,5,-32,3,-34,6,-24,9,-14,8)
      if(cat)poly(color,-33,3,-38,-1,-41,1,-36,6,-33,6)
    }else{
      poly(shade,-17,4,-8,5,-13-stride,17-far,-18-stride,17-far,-15-stride,14-far,-17,10)
      poly(shade,3,6,9,6,6+stride,17-near,1+stride,17-near)
      poly(color,-15,3,-25,-3,-29,cat?-14:-9,-25,cat?-15:-10,-22,-6,-13,-2)
      if(cat)poly(color,-29,-13,-35,-13,-38,-18,-34,-20,-32,-17,-26,-15)
      if(lion||cat)dot(cat?-36:-27,cat?-19:-10,hidden?2:3,hidden?color:ink)
    }
    rect(-19,-6,34,16,color,7)
    if(rest){
      rect(-16,9,15,3,shade,1.5)
      rect(6,9,20,4,color,2)
      rect(15,5,8,3,shade,1.5)
    }else if(sit){
      poly(shade,-18,5,-14,1,-5,8,0,15,-3,17,-18,17)
      rect(-9,15,11,3,color,1)
      poly(color,5,6,14,5,13,15,17,18,8,18)
    }else{
      poly(color,-18,4,-10,3,-7+stride,14-near,-4+stride,18-near,-11+stride,18-near,-14,11)
      poly(color,8,3,14,3,14-stride,15-far,17-stride,18-far,10-stride,18-far)
    }
    poly(hidden?glint:'#fff0bc',-8,6,5,5,12,-1,10,9,-5,9)
    if(cat){
      for(let i=0;i<5;i++){
        dot(-15+5*i,-3+i%2,1.7,ink)
        dot(-13+5*i,2+i%2,1.5,ink)
      }
      dot(-24,rest||sit?6:-6,1.8,ink)
      dot(-28,rest||sit?5:-12,2,ink)
    } else if(lion){
      poly(hidden?dark:'#91381f',1,-6,4,-15,12,-20,23,-17,28,-7,25,3,16,10,5,6)
      poly(hidden?glint:'#cc5019',2,-7,8,-16,17,-19,26,-13,17,-3,10,5)
    } else {
      poly(ink,-16,-6,5,-6,1,3,-10,1)
      poly(hidden?dark:ink,6,-8,5,-20,15,-11,20,-19,21,-6)
    }
    if(lion||cat){
      dot(10,-12,3,shade)
      dot(21,-12,3,shade)
    }
    rect(8,-13,15,14,hidden&&lion?glint:color,5)
    rect(14,-6,cat||lion?10:14,7,hidden?glint:'#fff0ce',3)
    dot(cat||lion?22:26,-5,2.4,eye)
    dot(16,-8,1.65,eye)
    if(lion&&hidden){
      poly(shade,4,-9,7,-14,6,-8,9,-3)
      poly(shade,7,0,11,3,15,3,13,6)
      dot(16.4,-8.4,.52,glint)
      rect(16,-2,4,.65,shade)
      rect(17,-1,4,.5,shade)
    }
    if(cat)dot(11,-9,1.4,ink)
    c.restore()
  }
  function building(x,y,w,wall,trim,sign,night){
    const base=-98
    rect(x,y,w,base-y,wall)
    rect(x,y,10,base-y,'#29396633')
    rect(x-3,y-6,w+6,7,'#fff2d2')
    rect(x,y+1,w,5,'#3b426334')
    rect(x+16,y-23,32,17,wall)
    rect(x+14,y-25,36,4,'#ffffff')
    for(let j=y+16;j<base-90;j+=48){
      for(let i=x+16;i<x+w-22;i+=36){
        rect(i,j,23,31,'#ffefd5')
        const lit=night&&(i-x+j-y)%5!==0
        rect(i+2,j+2,19,26,lit?'#ffb861':'#395773')
        poly(lit?'#ffed9c':'#60869b',i+2,j+2,i+21,j+2,i+2,j+22)
        rect(i+10,j+2,2,26,'#ffefd5')
        rect(i-2,j+28,27,4,'#fff6df')
        rect(i,j+32,25,4,'#49355133')
      }
    }
    rect(x+7,base-54,w-14,54,'#325064')
    for(let i=x+12;i<x+w-22;i+=28){
      rect(i,base-37,23,32,'#638f9e')
      poly('#83b1b8',i,base-37,i+23,base-37,i,base-13)
    }
    rect(x+5,base-71,w-10,22,trim,3)
    label(sign,x+w/2,base-60,12)
    for(let i=0;i<12;i++){
      const a=x+i*w/12,b=a+w/12+0.4
      poly(i%2?'#fff4dc':trim,a,base-48,b,base-48,b-4,base-36,a-4,base-36)
      rect(a-4,base-36,b-a,6,i%2?'#ead9bc':trim,2)
    }
  }
  function tree(x,y,k){
    c.save()
    c.translate(x,y)
    c.scale(k,k)
    poly('#1e345333',-10,0,9,-5,52,6,22,10)
    rect(-5,-57,10,58,'#794840')
    poly('#236857',-33,-45,-26,-76,-7,-90,20,-83,34,-58,26,-33,1,-26)
    poly('#4fa557',-33,-45,-26,-76,-7,-90,20,-83,11,-54,-10,-37)
    poly('#94cc55',-26,-76,-7,-90,20,-83,-1,-66,-29,-57)
    poly('#388856',11,-54,20,-83,34,-58,16,-39)
    c.restore()
  }

  function city(g){
    const theme=levels[g.index].scene
    const avenue=levels[g.index].avenue
    const px=(x,y)=>(x-g.x)*depth(y)
    const sky=c.createLinearGradient(0,-430,0,-202)
    sky.addColorStop(0,['#6abdee','#73c4db','#4ea5c9','#685c99'][theme])
    sky.addColorStop(1,theme===3?'#ffb587':'#ffecc4')
    rect(-500,-850,1000,740,sky)
    dot(109-g.x*.09,-275,34,'#fff3c7')
    for(let i=-9;i<=9;i++){
      const x=i*46-g.x*.16,y=-247+Math.cos(i*9)*37
      rect(x,y,42,120,'#92b4ca')
      rect(x+29,y,13,120,'#7b9fb9')
      for(let j=0;j<3;j++)rect(x+4+j*8,y+6,4,84,'#b9d4dc')
      rect(x+10,y-9,21,9,'#92b4ca')
    }
    rect(-500,-217,1000,1100,'#eac290')
    // 共用消失点的道路、建筑侧面和路缘。水平移动时按深度产生视差。
    function strip(x,w,y,end,color){
      poly(color,px(x,y),y,px(x+w,y),y,px(x+w,end),end,px(x,end),end)
    }
    strip(avenue-61,122,-217,180,'#58657c')
    for(let y=-210;y<180;y+=18)strip(avenue-2,4,y,y+8,'#ffe4a5')
    for(const side of [-1,1]){
      strip(avenue+side*58,2,-217,180,'#fff2d6')
      for(let j=0;j<3;j++){
        const y=-206+j*37,x=px(avenue+side*89,y)
        const high=y-55-j*21
        const w=side*(58+j*15)
        rect(Math.min(x,x+w),high,Math.abs(w),y-high,['#afc4cf','#8faec0','#7895b1'][j])
        for(let k=0;k<4;k++)rect(x+side*(5+k*11),high+6,side*6,y-high-12,'#557592')
        tree(px(avenue+side*64,y),y,.28+j*.13)
      }
    }
    const shops=[['#eba27d','#bd4941','B A K E'],['#ffce80','#16857f','M A R K E T'],['#78bdb4','#295677','B A Y'],['#f7ab89','#d95239','C A F E'],['#fce4ab','#16857f','M A R T']]
    const blocks=[]
    for(const side of [-1,1]){
      for(let i=0;i<5;i++){
        const near=px(avenue+side*(88+i*184),-98)
        const x=side<0?near-132:near
        if(x>275||x< -405)continue
        const y=-237-((i+theme+(side+1)/2)%3)*29
        blocks.push({x,y,style:shops[(i+theme+side+5)%5]})
      }
    }
    for(const {x,y} of blocks){
      const edge=x< -66?x+132:x,back=edge*.72
      poly('#54647b',edge,y,back,y-19,back,-167,edge,-98)
      for(let j=1;j<=4;j++){
        const dx=(back-edge)*j/5
        rect(edge+dx,y+12-j*4,(back-edge)/10,55,'#374c66')
      }
      poly('#e4d2bb',x,y-5,x*.72,y-23,(x+132)*.72,y-23,x+132,y-5)
      poly('#4f3d3933',x,-98,x+132,-98,x+149,-79,x+18,-79)
    }
    for(const {x,y,style} of blocks)building(x,y,132,...style,theme===3)
    for(let x=-690;x<720;x+=49){
      if(Math.abs(x-avenue)>80)strip(x,1,-98,-36,'#d3a777')
    }
    for(const x of [-345,-180,-18,173,385]){
      if(Math.abs(x-avenue)>65)tree(px(x,-88),-88,.83)
    }
    rect(-500,-35,1000,145,'#65758b')
    rect(-500,-35,1000,7,'#445268')
    for(let i=-700;i<700;i+=52){
      if(Math.abs(i-avenue)>89)strip(i,27,34,38,'#ffe198')
    }
    for(let i=-23;i<103;i+=15)strip(avenue-92,38,i,i+8,'#e5e7dd')
    for(const y of [-39,105]){
      for(let i=-720;i<720;i+=32)if(Math.abs(i-avenue)>70||y>0)strip(i,31,y,y+5,'#fff4d6')
    }
    for(const x of [-363,97,371]){
      c.save()
      c.translate(px(x,84),84)
      const paint=['#d9513e','#147e93','#ee9b34','#bd4953'][theme]
      rect(-5,-28,92,38,'#30415888',13)
      for(const i of [14,64]){dot(i,-1,9,ink);dot(i,-1,4,'#aabbc7')}
      rect(0,-31,82,29,paint,8)
      poly('#324967',9,-31,19,-47,52,-47,69,-31)
      poly('#ffd59e',19,-47,23,-52,54,-52,52,-47)
      poly('#88aabc',53,-46,57,-49,74,-36,68,-32)
      rect(34,-47,4,16,paint)
      rect(1,-29,79,4,'#ffffff59')
      rect(73,-21,9,6,'#fff3bd',2)
      rect(4,-12,75,3,'#3a253944')
      c.restore()
    }
    rect(-500,110,1000,67,'#eac290')
    for(let i=-650;i<650;i+=43)strip(i,1,111,179,'#cb976a')
    rect(-500,177,1000,610,theme===3?'#36517a':'#459caa')
    rect(-500,177,1000,28,'#315775')
    for(let i=0;i<76;i++)rect((i*97-g.x*1.42+2000)%920-460,215+i*6,19+i%7*5,2,'#c6ffff70')
    for(let i=-610;i<610;i+=40)rect(px(i,180),155,5,29,'#274456')
    rect(-500,151,1000,6,'#39566c')
    rect(-500,151,1000,2,'#f3e6c2')
    if(theme===2){
      for(const x of [-304,-85,112,294]){
        const a=px(x,243)
        poly('#174460',a-73,222,a+73,222,a+49,245,a-56,245)
        rect(a-58,204,33,18,'#fff0d1')
        rect(a-53,208,22,7,'#2a5870')
        for(let i=0;i<3;i++){
          rect(a-21+i*27,197,25,25,['#b95039','#388387','#f1983b'][i])
          for(let j=0;j<4;j++)rect(a-18+i*27+j*5,200,2,19,'#17243b40')
        }
        rect(a-68,250,123,4,'#f5ffffa8')
      }
    }else{
      for(let i=-600;i<600;i+=160)tree(px(i,308),308,1.55)
    }
    // 码头前景护栏
    rect(-500,338,1000,500,'#213e50')
    for(let i=-600;i<600;i+=56)rect(px(i,339),305,8,51,'#173c52')
    rect(-500,302,1000,10,'#254c64')
    if(theme===3){
      rect(-500,-300,1000,700,'#3b205c55')
      for(let x=-500;x<530;x+=152){
        const a=px(x,-86)
        rect(a,-158,4,72,'#28354e')
        rect(a-2,-98,8,12,'#28354e')
        for(const r of [30,21,13])dot(a+2,-158,r,'#ffdb6f32')
        dot(a+2,-158,8,'#fff6ac')
        poly('#ffe6a039',a-5,-152,a+9,-152,a+35,-76,a-31,-76)
      }
    }
  }
  function marketStreet(g){
    const {shops,front,road,branch}=g.layout
    const px=(x,y)=>(x-g.x)*depth(y)
    const cream='#fff0cd',glass='#25455d',gold='#ffcf64',red='#d74939'
    const sky=c.createLinearGradient(0,-480,0,-243)
    sky.addColorStop(0,'#756298')
    sky.addColorStop(.55,'#fa937a')
    sky.addColorStop(1,'#ffe5ac')
    rect(-500,-980,1000,810,sky)
    dot(116-g.x*.15,-334,31,'#fff4c5')
    for(let i=-14;i<=14;i++){
      const x=i*41-g.x*.19,y=-264+41*Math.sin(i*7)
      rect(x,y,39,130,'#8a869e')
      for(let j=0;j<3;j++)rect(x+5+j*10,y+7,4,87,'#b49fa6')
    }
    rect(-500,-203,1000,1100,paving)
    for(let j=-180;j<540;j+=32)rect(-500,j,1000,1,'#cd9e73')
    for(let x=tileStart;x<960;x+=tileWidth)poly('#cf9e73',px(x,-200),-200,px(x+1,-200),-200,px(x+1,550),550,px(x,550),550)
    function band(a,b,x,y,w,color){
      poly(color,px(a,b),b,px(x,y),y,px(x,y+w),y+w,px(a,b+w),b+w)
    }
    const lane='#485770'
    band(branch-42,-203,branch+42,-203,253,lane)
    for(let i=-197;i<-22;i+=35)band(branch-2,i,branch+2,i,17,gold)
    for(let i=1;i<road.length;i++){
      const [a,b]=road[i-1],[x,y]=road[i],s=(y-b)/(x-a)
      band(a,b-44,x,y-44,88,lane)
      band(a,b+42,x,y+42,4,cream)
      if(a>branch||x<branch)band(a,b-44,x,y-44,3,cream)
      for(let u=a+14;u<x-10;u+=44)band(u,b+(u-a)*s,u+20,b+(u+20-a)*s,3,gold)
    }
    for(let j=0;j<8;j++){
      band(branch-38+j*10,-32,branch-32+j*10,-32,28,cream)
      band(-152,22+j*10,-126,22+j*10,5,cream)
    }
    const k=depth(front)
    for(const [x,w,h] of shops){
      const a=px(x-w/2,front),b=px(x+w/2,front),y=front-k*h
      const edge=Math.abs(a)<Math.abs(b)?a:b
      poly('#665370',edge,y,edge*.76,y-22,edge*.76,front-58,edge,front)
      poly(roof,a,y,a*.76,y-22,b*.76,y-22,b,y)
      rect(a+8,y-25,22,16,glass)
      rect(a+6,y-26,26,3,cream)
      poly('#603b5138',a,front,b,front,b+24,front+23,a+20,front+23)
    }
    shops.forEach(([x,w,h,wall,trim,name],i)=>{
      c.save()
      c.translate(px(x,front),front)
      c.scale(k,k)
      const a=-w/2
      rect(a,-h,w,h,wall)
      rect(a,-h,8,h,'#5730533d')
      rect(a-2,-h,w+4,5,cream)
      for(let u=a+11;u<w/2-30;u+=36){
        for(let v=112;v<h-15;v+=42){
          if(i===2&&v<150||i===3&&v>168)continue
          rect(u,-v-14,26,28,cream)
          rect(u+2,-v-12,22,24,(u+v)%3?glass:gold)
          poly('#ffffff40',u+2,-v-12,u+24,-v-12,u+2,-v+10)
          rect(u+12,-v-12,2,24,cream)
          rect(u-2,14-v,30,4,cream)
        }
      }
      if(i===2){
        rect(a+6,-138,w-12,46,mural)
        for(let j=-3;j<=3;j++){
          dot(j*27,-115,11,'#ea9f58')
          dot(j*27,-115,7,'#f2b77a')
        }
      }
      if(i===3){
        rect(-44,-254,88,10,trim)
        rect(-26,-264,52,10,gold)
        dot(0,-201,34,trim)
        dot(0,-201,28,cream)
        for(let j=0;j<12;j++)dot(23*Math.cos(j*Math.PI/6),-201+23*Math.sin(j*Math.PI/6),1.8,glass)
        rect(-2,-221,4,21,glass)
        rect(-1,-203,16,4,red)
      }
      rect(a+4,-58,w-8,58,glass)
      for(let u=a+9;u<w/2-23;u+=25){
        rect(u,-43,22,40,'#59849a')
        poly('#8bc2c8',u,-43,u+22,-43,u,-17)
      }
      rect(a+4,-89,w-8,22,trim,3)
      label(name,0,-78,14,cream)
      for(let j=0;j<12;j++){
        const u=a+j*w/12
        rect(u,-65,w/12+.2,21,j%2?cream:trim,2)
        rect(u,-51,w/12+.2,8,'#47264338',2)
      }
      c.restore()
    })
    for(const [x,y] of g.layout.trees)tree(px(x,y),y,.72*depth(y))
    for(const u of [-530,-167,27,305]){
      const y=u<0?-10:-65,x=px(u,y)
      rect(x-2,y-83,4,83,glass)
      rect(x-17,y-84,34,4,glass)
      for(const a of [-12,12]){
        rect(x+a-1,y-74,2,20,red)
        rect(x+a-7,y-80,14,19,red,6)
        rect(x+a-4,y-63,8,3,gold)
        rect(x+a-5,y-76,2,10,'#ffad51')
      }
    }
    rect(-500,268,1000,560,'#35546b')
    for(let j=0;j<20;j++)rect(-500,278+j*17,1000,3,'#507088')
    for(let x=-650;x<650;x+=39)rect(px(x,268),244,6,30,glass)
    rect(-500,243,1000,7,glass)
    rect(-500,243,1000,2,cream)
  }
  function world(g){
    c.save()
    c.translate(g.x,0)
    if(g.layout)marketStreet(g)
    else city(g)
    const lamps=g.layout?.lamps||g.targets.filter(t=>t.lamp)
    for(const t of lamps){
      c.save()
      const k=depth(t.y)
      c.translate((t.x-g.x)*k,g.layout?t.y-27*k:t.y)
      c.scale(k,k)
      for(const x of [-32,28])rect(x,19,4,11,'#2b4353')
      rect(-49,-26,98,49,'#273c52',6)
      rect(-46,-23,92,42,lampGold,4)
      rect(-43,-21,86,2,'#fff2ac')
      rect(-43,15,86,2,'#e6a53b')
      for(const x of [-45,42])dot(x,21,1,'#bbd1cf')
      c.restore()
    }
    if(g.layout)for(const {x,y,part,pieces} of marketProps){
      const k=depth(y),offset=(x-g.x)*k
      if(Math.abs(offset)>200/g.zoom+50*k)continue
      c.save()
      c.translate(offset,y)
      c.scale(k,k)
      if(part==='person'&&y>0){
        rect(-22,-4,44,8,pieces[0].color,2)
        rect(-20,-3,40,6,pieces[1].color,1)
      }
      for(const {u,b,w,h,color,lean} of pieces){
        if(lean){
          const a=u-(w+lean)/2
          poly(color,a,-b,a+w,-b,a+w+lean,-b-h,a+lean,-b-h)
        }else rect(u-w/2,-b-h,w,h,color)
      }
      c.restore()
    }
    const objects=g.targets.concat(g.traffic?.cars||[])
    for(const t of objects.sort((a,b)=>a.y-b.y)){
      if(t.down&&(!g.flash||t!==g.falling))continue
      const k=depth(t.y),x=(t.x-g.x)*k
      if(t.parts){
        c.save()
        c.translate(x,t.y)
        c.scale(k,k)
        c.transform(1,t.slope,0,1,0,0)
        rect(-t.width/2,-3,t.width,5,'#16253665',2)
        for(const [a,b,w,h,,color,round] of t.parts){
          if(round)dot(a,-b-h/2,w/2,color)
          else rect(a-w/2,-b-h,w,h,color)
        }
        c.restore()
        continue
      }
      const fur=t.support&&!t.down?marketFur(g.layout,t):null
      const blend=t.down?0:t.blend||0
      c.save()
      c.translate(x,aimY(t))
      c.scale(t.size,t.size)
      const {height,fall}=pose(g,t)
      const foot=footY(t)*k*species[t.type].scale
      c.translate(0,foot)
      if(t.down)c.rotate(t.dir*fall*1.45)
      c.scale(1,height)
      c.translate(0,-foot)
      if(t.down){
        c.globalAlpha=Math.min(1,g.flash/350)
        for(let i=0;i<8;i++){
          const angle=i*Math.PI/4,r=24+(880-g.flash)*.045
          dot(Math.cos(angle)*r,Math.sin(angle)*r,2.1,'#fffad1')
        }
      }else if(!blend&&!fur){
        c.save()
        c.translate(0,16*k)
        c.scale(1,.22)
        dot(0,0,21*k,'#25193840')
        c.restore()
      }
      const walk=t.support==='street'&&!t.down
      const stride=t.radius&&!t.down?4*Math.sin(walk?gait(t):t.x/4):0
      animal(t.type,0,0,t.dir,k,blend,stride,t.stance,walk?4*Math.cos(gait(t)):0,fur)
      c.restore()
    }
    for(const [x,y,w,h] of g.layout?.covers||covers){
      const a=(x-g.x)*depth(y),width=w*depth(y)
      rect(a,y,width,h,'#a85d43')
      rect(a,y,width,h*.52,'#4b7742')
      rect(a,y,width,5,'#849f46')
      rect(a,y+h*.52,width,3,'#ed9c64')
      for(let i=4;i<width;i+=10)dot(a+i,y+4,2,'#ffd587')
    }
    c.restore()
  }
  return {rect,dot,poly,label,animal,world}
}
