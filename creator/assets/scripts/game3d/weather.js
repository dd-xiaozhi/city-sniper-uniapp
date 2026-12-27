// 在三维场景之后、准星和 HUD 之前绘制。所有相位都取自局内巡逻时钟。
export function weather(c,g,h){
  const top=Math.min(180,h*.29),span=h-248-top
  if(span<40)return
  const t=g.patrolMs/1000,level=g.index
  const rain=level===9,snow=level===6,leaves=level===4,mist=level===3
  const strength=g.scope ? .55 : 1
  c.save()
  if(!rain&&!snow&&!leaves){
    // 侧逆光由宽而淡的光晕过渡到亮心，避免依赖径向渐变和滤镜。
    for(let side=0;side<(mist?2:1);side++){
      const x=(mist?side:level%2)?338:62
      const y=top+Math.min(68,span*.46)
      const r=Math.min(60,span*.4)
      c.fillStyle=mist?'#dbedff':'#ffe2a2'
      for(let i=0;i<7;i++){
        c.globalAlpha=strength*(mist ? .025 : .018)*(1+i*.22)
        c.beginPath()
        c.arc(x,y,r*(1-i*.145),0,2*Math.PI)
        c.fill()
      }
    }
  }
  const count=rain?30:leaves?5:snow?14:6
  for(let layer=0;layer<2;layer++){
    const speed=rain?245+layer*132:leaves?31+layer*17:snow?24+layer*13:-6-layer*4
    if(!leaves)c.beginPath()
    for(let i=0;i<count;i++){
      const seed=i+layer*count+level*61
      const phase=seed*2.4+t*(.85+layer*.28)
      const fall=seed*.618+t*speed/(span-20)
      const u=fall-Math.floor(fall)
      const y=top+8+u*(span-20)
      const drift=rain?-y*.19:Math.sin(phase)*(leaves?23:snow?11:5)
      const x=8+(seed*137.51+drift+384)%384
      // 淡入淡出，并在准星周围逐渐缩短轨迹。
      const fade=Math.min(1,u*10,(1-u)*10,(Math.hypot(x-200,y-h/2)-(g.scope?74:54))/28)
      if(fade<=0)continue
      if(rain){
        const length=(5+layer*4+i%3)*fade
        c.moveTo(x,y)
        c.lineTo(x-length*.19,y+length)
      }else if(leaves){
        const a=(3+layer*2)*fade,dx=a*Math.cos(phase),dy=a*Math.sin(phase)
        const fold=.16+.3*Math.abs(Math.sin(phase*1.7))
        c.globalAlpha=strength*(.32+layer*.16)
        for(let s=-1;s<=1;s+=2){
          c.fillStyle=s===1?'#e4b354':i%2?'#99602b':'#778536'
          c.beginPath()
          c.moveTo(x-dx,y-dy)
          c.lineTo(x-dy*fold*s,y+dx*fold*s)
          c.lineTo(x+dx,y+dy)
          c.fill()
        }
      }else{
        const r=(.55+layer*.56+i%3*.14)*fade
        c.moveTo(x+r,y)
        c.arc(x,y,r,0,2*Math.PI)
      }
    }
    if(rain){
      c.globalAlpha=strength*(.16+layer*.13)
      c.lineWidth=.65+layer*.35
      c.strokeStyle='#bedaef'
      c.stroke()
    }else if(!leaves){
      c.globalAlpha=strength*(snow ? .36+layer*.19 : .13+layer*.09)
      c.fillStyle=snow||mist?'#eef7ff':'#fff2c8'
      c.fill()
    }
  }
  c.restore()
}
