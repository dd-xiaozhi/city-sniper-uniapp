import {species,levels,depth,aimY,focusRule,hasPatrol,reloadMs,baits} from './model.js'
import {brushes} from './art.js'
import {weather} from '../game3d/weather.js'

const navy='#10243b', mint='#66f4c5', yellow='#ffcf42'
export const pageSize=4
const levelNumber=index=>String(index+1).padStart(2,'0')
export function clock(seconds){
  return [Math.floor(seconds/60),seconds%60].map(n=>String(n).padStart(2,'0')).join(':')
}
export function createView(c,h,top,bottom,stage,canSwitch){
  const {rect,dot,poly,label,animal,world}=brushes(c)
  const mid=h/2
  const buttons=[]
  function button(id,x,y,w,height,color,title,fg=navy){
    if(id)buttons.push({id,x,y,w,height})
    rect(x-w/2,y-height/2,w,height,color,15)
    if(title)label(title,x,y,17,fg)
  }
  function tool(id,name,x,y,w,left,active=0,caption='看视频用一次'){
    const scan=id==='scan',enabled=left&&!active
    const fg=active?yellow:left?mint:'#a4b6ca'
    button(enabled&&id,x,y,w,scan?74:42,navy)
    if(scan){
      ring(x,y-18,11,fg,2)
      ring(x,y-18,6,fg,1)
      poly(fg,x,y-18,x,y-29,x+10,y-24)
      dot(x-4,y-14,2,fg)
      y+=14
    }
    const suffix=active?' '+(Math.ceil(active/100)/10).toFixed(1)+'s':' ×'+left
    label(name+suffix,x,y-8,14,fg)
    label(active?'本局剩余 '+left:left?caption:'本局已用完',x,y+9,12,left?'white':'#a4b6ca',500)
  }
  function ring(x,y,r,color,width){
    c.beginPath()
    c.arc(x,y,r,0,2*Math.PI)
    c.strokeStyle=color
    c.lineWidth=width
    c.stroke()
  }
  function cross(x,y,r,color){
    ring(x,y,r,color,2)
    for(let i=-1;i<=1;i+=2){
      rect(x-1,y+r*i-5,2,10,color)
      rect(x+r*i-5,y-1,10,2,color)
    }
    dot(x,y,2.3,color)
  }
  function aim(g){
    if(g.scope){
      ring(200,mid,490,'#071625eb',624)
      ring(200,mid,181,'#435871',5)
      ring(200,mid,175,'#0b1b2a',5)
      ring(200,mid,168,'#ffffff99',1)
      for(let i=0;i<4;i++){
        c.save()
        c.translate(200,mid)
        c.rotate(i*Math.PI/2)
        rect(22,-.7,150,1.4,navy)
        rect(116,-2,56,4,navy)
        for(let n=2;n<10;n++)rect(12*n,-(n%3?3:6),1.4,n%3?6:12,navy)
        c.restore()
      }
      dot(200,mid,2,'#ff3b23')
      label('2.6×',200,mid+137,13,navy)
    } else {
      // 中心留空，让远处的头尾轮廓不被整圈准星遮住。
      for(let i=0;i<4;i++){
        c.save()
        c.translate(200,mid)
        c.rotate(i*Math.PI/2)
        rect(24,-1,10,3,navy)
        rect(24,-1,9,2,'white')
        c.restore()
      }
      dot(200,mid,1.5,'white')
    }
    if(g.flash){
      const hit=g.falling
      const kick=1-((hit?880:470)-g.flash)/145
      if(kick>0){
        c.globalAlpha=kick
        for(let i=-3;i<=3;i++){
          const x=200+i*13
          poly(i%2?'#ffb445':'#fff3a5',190,h,210,h,x,h-(120+Math.abs(i%2)*60)*kick)
        }
        c.globalAlpha=1
      }
      if(g.flash>(hit?790:390))rect(0,0,400,h,'#fff5b850')
      rect(122,mid-98,156,36,navy,12)
      label(g.notice,200,mid-80,18,hit?yellow:'#ff977c')
      if(!hit)return
      c.save()
      c.translate(200,mid)
      c.scale(hit.size,hit.size)
      for(let i=0;i<4;i++){
        c.save()
        c.rotate(Math.PI/4+i*Math.PI/2)
        rect(10,-3,15,6,navy)
        rect(11,-2,13,4,yellow)
        c.restore()
      }
      c.restore()
    }
  }
  function hud(g){
    const y=top+27
    button('pause',40,y,46,46,navy)
    rect(32,y-9,6,18,'white',2)
    rect(42,y-9,6,18,'white',2)
    rect(72,y-23,185,46,navy,15)
    label(levelNumber(g.index),98,y,20,mint)
    rect(121,y-10,1,20,'#45566a')
    label(levels[g.index].name,188,y,18)
    rect(267,y-23,116,46,navy,15)
    ring(290,y,8,yellow,2)
    rect(289,y-5,2,6,yellow)
    rect(289,y,5,2,yellow)
    label(clock(Math.ceil(g.ms/1000)),338,y+1,22,g.ms<11000?'#ff755a':'#fff')
    const types=Object.keys(species).filter(k=>g.targets.some(t=>t.type===k))
    const gap=Math.min(83,288/types.length)
    const w=76+types.length*gap
    const x=(400-w)/2
    rect(x,y+26,w,34,'#10243bef',14)
    label('剩余 '+g.left,x+38,y+43,15,mint)
    types.forEach((k,i)=>{
      const n=g.targets.filter(t=>t.type===k&&!t.down).length
      const a=x+76+i*gap
      rect(a,y+33,1,20,'#526275')
      c.globalAlpha=n?1:.4
      animal(k,a+gap*.32,y+43,1,Math.min(.61,gap/129))
      label('×'+n,a+gap-12,y+44,gap<60?12:15)
      c.globalAlpha=1
    })
    const b=h-bottom-64
    const gradient=c.createLinearGradient(0,b-120,0,h)
    gradient.addColorStop(0,'rgba(8,25,42,0)')
    gradient.addColorStop(1,'rgba(8,25,42,0.95)')
    rect(0,b-120,400,200+bottom,gradient)
    let tip=g.scope?(g.reload?'上弹中，仍可拖动瞄准':'拖动微调准星，点击射击'):'拖动勘察，留意与街景同色的轮廓'
    let clue=''
    if(g.hint>0||g.clue>0){
      const t=g.targets.find(t=>!t.down)
      const [dx,dy]=stage?stage.offset(g,t):[(t.x-g.x)*depth(t.y)*g.zoom,(aimY(t)-g.y)*g.zoom]
      const a=Math.atan2(dy,dx)
      const d=Math.min(140,Math.hypot(dx,dy))
      if(g.hint&&d<140)ring(200+dx,mid+dy,(stage?24:30)*depth(t.y)*g.zoom*t.size,mint,3)
      else if(g.hint){
        c.save()
        c.translate(200,mid)
        c.rotate(a)
        poly(mint,150,0,124,-12,130,0,124,12)
        c.restore()
      }
      tip=species[t.type].name+'  ·  '+(d<6?'已对准':'目标在'+(dx>4?'右':dx< -4?'左':'')+(dy>4?'下':dy< -4?'上':'')+'方')
      if(g.clue){
        const pose={curl:'蜷卧',rest:'伏低',sit:'蹲坐',walk:'移动',stand:'站立',swim:'游泳',perch:'停栖',fly:'飞行'}
        clue=(stage?t.place:'留意同色轮廓')+' · '+pose[t.stance]
      }
    }
    tool('intel','情报',66,b-74,92,g.intel,g.clue)
    rect(125,b-95,255,42,'#10243bf2',15)
    label(tip,252,b-(clue?83:74),14,'white',500)
    if(clue)label(clue,252,b-65,13,mint,500)
    if(stage&&g.phase==='play'){
      tool('heat','热成像',75,b-126,110,Number(g.heatReady),g.heat)
      tool('bait',g.baitMenu?'收起诱饵':'诱饵',199,b-126,114,Number(g.baitReady),0,'视频 · 三种共享')
      if(g.baitMenu)Object.entries(baits).forEach(([id,bait],i)=>{
        const x=78+122*i
        button(id,x,b-179,115,42,'#214363')
        label(bait.name,x,b-187,15)
        label('看视频使用',x,b-170,12,mint)
      })
    }
    if(hasPatrol(g))tool('focus','凝时',334,b-126,92,Number(g.focusReady),g.focus,'视频 · 减速'+focusRule.duration/1000+'秒')
    tool('scan','探测',66,b,92,g.scans,g.hint)
    button('scope',200,b,150,84,yellow)
    cross(200,b-11,14,navy)
    label(g.scope?'退镜':'开镜',200,b+20,18,navy)
    button('fire',334,b,92,74,g.scope&&!g.reload?'#ed543a':navy)
    if(g.reload){
      label('上弹中',334,b-8,16,yellow)
      rect(303,b+12,62,5,'#526275',2)
      rect(303,b+12,62*(1-g.reload/reloadMs),5,yellow)
      return
    }
    c.save()
    c.translate(334,b-10)
    c.rotate(.6)
    for(const x of [-9,2]){
      poly('white',x,9,x,-5,x+3.5,-13,x+7,-5,x+7,9)
      rect(x,11,7,2,'white')
    }
    c.restore()
    label('射击',334,b+19,15)
  }
  function map(progress,page){
    const pages=Math.ceil(levels.length/pageSize)
    const first=page*pageSize
    rect(30,mid-202,340,404,navy,26)
    label('选择关卡',102,mid-162,21)
    label((page+1)+' / '+pages,189,mid-162,16,mint)
    label('金币  '+progress.coins,290,mid-162,15,yellow)
    levels.slice(first,first+pageSize).forEach((level,row)=>{
      const i=first+row
      const y=mid-94+60*row
      const open=i<=progress.unlocked
      if(open)button('level'+i,200,y,294,50,'#29435b')
      else rect(53,y-25,294,50,'#1b3148',15)
      label(levelNumber(i),80,y,16,open?mint:'#8da4ba')
      label(level.name,149,y,17,open?'white':'#8da4ba')
      const best=progress.best[i]
      label(open?(best?'★'.repeat(best)+'☆'.repeat(3-best):'待挑战'):'未解锁',286,y,15,open?yellow:'#8da4ba')
    })
    if(page>0)button('prevPage',82,mid+157,78,46,'#29435b','上一页',mint)
    button('back',200,mid+157,136,46,yellow,'返回暂停页')
    if(page+1<pages)button('nextPage',318,mid+157,78,46,'#29435b','下一页',mint)
  }
  function fireworks(ms){
    const elapsed=2600-ms
    for(const [x,y,delay,color] of [[74,-214,0,yellow],[324,-214,80,mint],[191,-244,220,'#ff816b'],[32,-81,620,'#7ac9ff'],[370,-68,780,yellow],[150,-211,1060,mint],[278,-232,1430,'#ffa469']]){
      const t=(elapsed-delay)/1050
      if(t<0||t>1)continue
      for(let i=0;i<26;i++){
        const a=i*2*Math.PI/26+delay
        const r=(1-(1-t)**3)*(i%2?65:94)
        for(let j=0;j<5;j++){
          c.globalAlpha=(1-t*t)*(1-j*.19)
          const d=r*(1-j*.085)
          dot(x+d*Math.cos(a),mid+y+d*Math.sin(a)+44*t*t,2.9-j*.5,i%4?color:'white')
        }
      }
      c.globalAlpha=1
    }
  }
  function panel(g,progress,muted){
    buttons.length=0
    rect(0,0,400,h,'#0715269c')
    if(g.phase==='map')return map(progress,g.mapPage)
    if(g.phase==='credits'){
      rect(24,mid-186,352,372,navy,24)
      label('声音来源',200,mid-150,22,mint)
      label('栓动步枪 · 城市狙击项目原创合成',200,mid+112,13,mint)
      const lines=['狮子 · Info-farmer · 公有领域','Wikimedia Commons · TamilNadu178','东北豹 · Günter Tembrock','TSA:1634_Amurleopard_Rufreihe','澳洲野狗 · Rolf Heydecke','TSA:Canis_lupus_f_dingo_S_129_1_1','Tierstimmenarchiv · 剪辑与滤波','CC BY-SA 3.0 DE','creativecommons.org/licenses/by-sa/3.0/de/']
      lines.forEach((line,i)=>label(line,200,mid-111+i*25,13,i%2?'#bbd9e8':'white',500))
      return button('back',200,mid+140,240,44,yellow,'返回暂停页')
    }
    const paused=g.phase==='pause',won=g.phase==='win'
    if(won&&g.celebrate)fireworks(g.celebrate)
    rect(35,mid-184,330,paused?396:345,navy,26)
    if(won){
      rect(159,mid-184,82,4,yellow,2)
      for(const side of [-1,1]){
        const x=200+side*104
        for(const [dx,y,r] of [[0,-110,7],[14,-132,4],[-9,-94,3]]){
          const a=x+dx*side,b=mid+y
          poly(yellow,a,b-r*1.4,a+r*.29,b-r*.3,a+r,b,a+r*.29,b+r*.3,a,b+r*1.4,a-r*.29,b+r*.3,a-r,b,a-r*.29,b-r*.3)
        }
      }
    }
    if(paused){
      button('mute',79,mid-150,64,36,'#29435b',muted?'静音':'有声',mint)
      button('credits',321,mid-150,64,36,'#29435b','音源',mint)
    }
    label(levelNumber(g.index)+'   /   '+levels[g.index].name,200,mid-151,14,mint)
    label(paused?'任务暂停':won?'任务完成':'时间耗尽',200,mid-112,30)
    if(won){
      const {stars,coins,unsaved}=g.result
      label('★'.repeat(stars)+'☆'.repeat(3-stars)+'   金币 +'+coins+(unsaved?'（未保存）':''),200,mid-69,17,yellow)
    }else{
      const level=levels[g.index]
      label('加星条件   '+level.par+' 秒内完成  ·  命中率 ≥ '+Math.round(level.accuracy*100)+'%',200,mid-69,14,mint)
    }
    const elapsed=levels[g.index].seconds+(g.revived?60:0)-Math.ceil(g.ms/1000)
    const stats=[['用时',clock(elapsed)],['命中率',Math.round(g.hits*100/(g.shots||1))+'%'],['爆头',g.heads]]
    stats.forEach(([key,n],i)=>{
      label(String(n),106+i*94,mid-24,21,yellow)
      label(key,106+i*94,mid+2,13,'#aec5d7')
    })
    if(paused||won)button(paused?'resume':'next',200,mid+54,270,46,yellow,paused?'继续任务':g.index+1<levels.length?'下一关':'返回首关')
    else if(!g.revived)button('revive',200,mid+54,270,46,'#24554f','看视频续命 60 秒',mint)
    else label('还剩 '+g.left+' 个目标',200,mid+54,16)
    button('retry',200,mid+110,270,46,paused||won?'#29435b':yellow,'重新挑战',paused||won?'white':navy)
    if(paused){
      button('map',canSwitch?138:200,mid+166,canSwitch?146:270,46,'#29435b','选择关卡',mint)
      if(canSwitch)button('mode',278,mid+166,114,46,'#29435b',stage?'切换原版':'切换三维',mint)
    }
  }
  return function draw(g,message,progress,muted){
    buttons.length=0
    if(stage){
      c.clearRect(0,0,400,h)
      stage.draw(g)
      if(g.heat){
        rect(0,0,400,h,'#00173841')
        label('热成像',200,top+118,15,yellow)
      }else weather(c,g,h)
    }else{
      rect(0,0,400,h,navy)
      c.save()
      c.translate(200,mid)
      c.scale(g.zoom,g.zoom)
      c.translate(-g.x,-g.y)
      world(g)
      c.restore()
    }
    aim(g)
    hud(g)
    if(g.phase!=='play'&&!(g.phase==='win'&&g.flash))panel(g,progress,muted)
    if(message){
      rect(52,mid-110,296,42,navy,15)
      label(message,200,mid-89,15,yellow)
    }
    return buttons
  }
}
