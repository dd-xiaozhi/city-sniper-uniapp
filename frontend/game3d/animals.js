import {species,gait} from '../game/model.js'
import {worldPoint} from './camera.js'

export function addTarget(boxes,t,{height,fall},surface,light){
  const [x,y,z]=worldPoint(t.x,t.y)
  const lion=t.type==='lion',dog=t.type==='dog'
  const camo=!t.support&&!t.down&&t.blend>0
  const size=species[t.type].meshScale*t.size
  const flat=t.support==='mural'||t.support==='lamp'
  const turned=t.support==='planter'
  let layer=0
  const vertical=size*height*(1-fall*.78)
  function block(u,v,w,h,d,color,tone=0,side=0,part='body'){
    const along=t.dir*(u+v*fall*.38)*size
    // 贴面分层，避免同一深度反复混色。西侧花箱旁的野狗沿支路朝向。
    const across=flat?++layer*.004:side*size
    boxes.push({
      x:x+(turned?across:along),y:y-1+(t.elevation||0)/10+v*vertical,
      z:z+(turned?-along:across),
      w:(turned?d:w)*size,h:h*vertical,d:flat?.003:(turned?w:d)*size,
      color:surface||color,t,part,camo,tone:surface?light+tone*5:tone
    })
  }
  function head(...args){block(...args,'head')}
  const fur=lion?'#eda43c':dog?'#ab6848':'#f8bc3c'
  const dark=lion?'#984328':'#473134'
  if(t.stance==='curl'){
    block(-.4,.65,1.64,1.04,.6,fur,-6)
    block(-.54,1.22,1.02,.21,.5,fur,-4)
    block(-1.24,.51,.35,.74,.4,fur,-9)
    block(-.84,.15,1.2,.3,.4,dark,-7)
    block(.08,.12,.86,.24,.3,fur,-4)
    block(-1.5,.27,.27,.32,.2,dark,-8)
    head(.47,.61,1.03,.97,.4,dark,-12,0)
    head(.46,.63,.72,.6,.4,fur,4,.1)
    for(const u of [.17,.8])head(u,1.08,.24,.24,.3,fur,-5,.2)
    head(.22,.48,.54,.26,.3,'#ffdaa0',2,.3)
    head(.39,.7,.24,.07,.3,dark,-14,.4)
    return
  }
  const rest=t.stance==='rest',sit=t.stance==='sit'
  block(-.16,rest?.77:1.01,2.16,rest?1.02:.76,.84,fur,-4)
  block(.61,1.24,.67,.73,.77,fur,-7)
  for(const side of [-.25,.25]){
    if(rest){
      block(-.73,.18,1.04,.36,.32,fur,-6,side)
      block(1.04,.16,1.53,.32,.3,fur,-5,side)
      continue
    }
    if(sit){
      block(-.78,.48,.94,.96,.42,fur,-5,side)
      block(-.38,.12,1,.24,.33,dark,-8,side)
    }
    for(const u of sit?[.61]:[-.98,.61]){
      if(t.support==='street'&&!t.down){
        const sign=Math.sign(side*u),step=sign*Math.sin(gait(t))
        const lift=.18*Math.max(0,sign*Math.cos(gait(t)))
        block(u+.12*step,.62,.32,.48,.27,fur,-7,side)
        block(u+.26*step,.28+lift/2,.23,.44-lift,.23,fur,-6,side)
        block(u+.32*step+.05,.1+lift,.35,.2,.29,dark,-10,side)
        continue
      }
      const stride=t.radius&&!t.down?Math.sin(t.x/4):.65
      const foot=u+side*(u<0?-1:1)*stride
      block(foot,.41,.29,.82,.27,fur,-7,side)
      block(foot+.05,.1,.35,.2,.29,dark,-10,side)
    }
  }
  if(lion){
    head(.92,1.48,1.04,1.16,1.19,dark,-10,0)
    head(.87,1.53,1.22,.76,1.27,'#bd572b',-8,0)
    head(.81,2.05,.78,.34,.99,'#ad4d24',-14,0)
  }
  head(1.13,1.61,.8,.68,.84,fur,3,.03)
  head(1.51,1.44,dog?.75:.51,.33,.58,'#ffdaa0',5,.07)
  head(dog?1.86:1.75,1.53,.16,.2,.32,'#2a2425',-12,.13)
  for(const side of [-.28,.32]){
    head(.96,dog?2.06:1.99,dog?.34:.26,dog?.4:.23,.21,dark,-9,side)
    if(dog)head(.89,2.31,.16,.23,.14,dark,-14,side)
    head(1.33,1.7,.13,.14,.28,'#2d2328',-13,side)
  }
  const tail=rest||sit?.38:1.2
  block(-1.43,tail,.57,.16,.18,fur,-6)
  if(dog){
    block(-1.65,tail+.25,.17,.62,.18,dark,-8)
    block(-.25,1.25,1.3,.35,.86,dark,-9)
  }else if(lion){
    block(-1.64,rest||sit?.36:.9,.17,.68,.19,fur,-5)
    block(-1.66,rest||sit?.16:.56,.28,.29,.27,dark,-10)
  }else{
    block(-1.96,tail+.12,.62,.16,.18,fur,-5)
    block(-2.22,tail+.37,.16,.62,.19,dark,-8)
    for(let i=0;i<6;i++)block(-1+i*.31,1.05+(i%2)*.21,.2,.18,.91,dark,-20)
  }
}
