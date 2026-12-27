const ink='#202841',cream='#fff4dc',gold='#ffbb37',mint='#51ffe3'
const skins=['#e79a66','#995737','#f8be90','#bd754c']
const blush=['#b65942','#713732','#ca7859','#894537']
const shirts=['#ef5548','#29bbaa','#ffb839','#537aee','#ed72a1','#9862cf']
const seams=['#a93534','#137574','#c27c26','#3447a2','#b13869','#623287']
const sides=[-1,1]

// 动作、路线中心、距镜头的纵深、左右活动半径。留出车道、水面和站台轨道。
const routes=[
  [['bike',0,22,5],['photo',-6,20],['bag',5,26],['walk',-4,40,3],['case',13,41,2]],
  [['balance',5.48,13.6],['lift',-3,15],['walk',-9,20,3],['bag',1,18,2],['photo',12,41]],
  [['crate',4,17],['walk',-8,21,2],['crate',-2,28,4],['photo',7,33],['bag',-12,40,2]],
  [['run',-7,16,4],['run',4,21,7],['lift',-2,28],['ball',4,32],['run',-7,41,5]],
  [['photo',2,17],['bag',-3,23.5,3],['bike',-5,28,5],['photo',10,29],['walk',5,40,3]],
  [['balloon',1,16],['photo',-8,17],['bag',5,22,4],['balloon',-6,28,2],['walk',10,33,4]],
  [['bag',-5,16,2],['run',6,21,2],['ball',-2,27],['ball',4,33],['bag',-9,40,4]],
  [['photo',1,17],['balloon',-9,21],['bag',-1,27,3],['photo',13,32],['walk',-14,40,3]],
  [['case',2,16,4],['bag',-6,21,3],['case',7,23,4],['photo',-8,27],['walk',12,28,3]],
  [['glow',-4,17],['photo',6,21],['bike',-1,22.5,6],['glow',6,33],['case',-9,40,4]]
]

// 在路线整段预留动物的投影，包括巡逻端点。击中后仍保留空位，避免路人突然移位。
function clear(targets,x,depth,r,h){
  for(const t of targets){
    const a=t.anchor
    const far=a?-a[2]:35-t.y/10
    const k=(depth+.45)/far
    if(depth>far+1.5||12*(1-k)+k*(a?.[1]??(t.elevation||0)/10)>h+.15)continue
    const u=a?t.waterX??a[0]:(t.origin??t.x)/10
    if(Math.abs(x-u*k)<r+k*(1.7+(t.radius||0)/10)+.45)return false
  }
  return true
}

export function crowd(boxes,g){
  const seconds=g.patrolMs/1000
  const group=routes[g.index]
  for(let i=0;i<group.length;i++){
    const [role,center,depth,range=0]=group[i]
    const trainer=role==='balance',bike=role==='bike',run=role==='run'
    const reach=bike?1:role==='case'?.85:.65
    let lane=center
    if(!trainer){
      const h=role==='balloon'?3:role==='glow'||role==='lift'?2.4:2.1
      while(Math.abs(lane)<35&&!clear(g.targets,lane,depth,range+reach,h))lane+=center<0?-1.5:1.5
      if(Math.abs(lane)>=35)continue
    }
    const phase=seconds*(bike?3:run?2.8:1.18)/(range||1)+i*2.35+g.index*.7
    const travel=range*Math.sin(phase)
    const face=range?Math.tanh(4*Math.cos(phase)):center>0?-1:1
    const step=travel*(bike?3.2:run?3.8:5.3)
    const stride=Math.asin(.955*Math.sin(step))/(run?3.8:5.3)
    const sway=Math.sin(seconds*2.4+i)
    const base=trainer?2.04:g.index===3?.03:g.index===5?.035:g.index===7&&depth===17?.033:g.index===9?.017:.01
    const x=lane+travel,z=-depth
    if(!trainer)boxes.push({x:x+.09,y:base+.007,z,w:bike?1.86:.96,h:.012,d:.48,color:'#726a71',shape:'sphere',part:'decor'})
    const outfit=trainer?0:(i+g.index)%shirts.length,tone=(g.index*3+i)%4
    const shirt=trainer?'#dc4942':shirts[outfit],seam=seams[outfit]
    const skin=skins[tone],shade=blush[tone],pants=i%2?'#384765':ink
    const hair=i%2?'#64372f':'#302332'
    function solid(u,v,q,w,h,d,color,lean=0,shape){
      boxes.push({x:x+u,y:base+v,z:z+q,w,h,d,color,shape,lean,part:'person'})
    }
    function round(u,v,q,w,h,d,color,lean){
      solid(u,v,q,w,h,d,color,lean,'sphere')
    }
    function fine(u,v,q,w,h,d,color,lean=0){
      boxes.push({x:x+u,y:base+v,z:z+q,w,h,d,color,shape:'sphere',lean,part:'person',detail:true})
    }
    // 椭球沿肢段倾斜，近水平时也保留关节厚度。
    function limb(a,b,u,v,q,r,color,draw=round,d=r){
      const dx=(u-a)*1.18,dy=(v-b)*1.18
      const h=Math.hypot(dy,r)
      draw((a+u)/2,(b+v)/2,q,r*Math.hypot(dx,h)/h,h,d,color,dx*dy/(h*h))
    }
    // 跨步着地时下沉，避免腿完全伸直后膝盖突然回弹。
    const hip=bike?.94:.917-(range?(run?.062:.035)*Math.sin(step)**2:0)
    const shoulder=hip+(bike?.395:.515)+(range?0:.012*sway)
    const tilt=bike?.37*face:run?.14*face:trainer?-.045:.035*face
    const head=tilt+(bike?.104:.033)*face
    if(trainer){
      solid(0,-1.125,0,1.42,1.83,1.18,'#27667a')
      solid(0,-.105,0,1.6,.21,1.33,'#45c5b2')
      for(const side of sides)solid(0,-1+side*.38,.6,.95,.075,.04,gold)
      round(4.8-x,1.505,0,.44,.11,.31,skin)
      round(-.53,1.478,-.095,.26,.13,.17,skin)
      if(g.scope)for(const q of [-.078,0,.078])fine(-.841,1.516,q,.166,.068,.076,skin)
    }
    if(bike){
      // 车轮空心，脚踏相位取自行驶距离。
      for(const side of sides){
        const hub=.55*side
        for(let j=0;j<16;j++){
          const a=j*Math.PI/8,c=Math.abs(Math.cos(a))
          if(c<.01)solid(hub,.35+.316*Math.sin(a),0,.128,.04,.068,ink)
          else solid(hub+.316*Math.cos(a),.35+.316*Math.sin(a),0,.04/c,.129*c,.068,ink,-Math.tan(a))
        }
        for(const s of sides){
          const spin=step+s*Math.PI/4
          limb(hub-.28*Math.cos(spin),.35-.28*Math.sin(spin),hub+.28*Math.cos(spin),.35+.28*Math.sin(spin),0,.018,'#97acc2')
        }
        solid(hub,.35,0,.105,.105,.12,cream)
        solid(hub/2,.56,0,.088,.45,.07,mint,-hub/.42)
      }
      solid(0,.36,0,1.14,.07,.08,ink)
      solid(0,.65,0,.08,.59,.09,ink)
      solid(.54*face,.69,0,.055,.7,.065,cream,-.09*face)
      solid(.51*face,1.04,0,.1,.07,.49,ink)
      round(0,.91,0,.31,.107,.25,ink)
    }
    round(0,hip,0,.36,.32,.39,pants)
    const slope=tilt/(shoulder-hip)
    round(tilt*.38,hip+(shoulder-hip)*.38,0,.321,shoulder-hip+.13,.39,shirt,slope)
    round(tilt-.12*slope,shoulder-.12,0,.337,.414,.452,shirt,slope)
    round(tilt,shoulder+.054,0,.23,.082,.26,seam,slope)
    if(g.scope){
      fine(tilt,shoulder+.074,0,.204,.047,.245,cream)
      fine(tilt*.13,hip+.064,.006,.337,.093,.392,seam,slope)
      fine(tilt*.2,hip+.101,.164,.182,.037,.066,shirt,1.5*face)
      fine(tilt*.29,hip+.151,.18,.141,.018,.044,seam,-2*face)
      fine(tilt*.42+.033*face,hip+.193,.188,.096,.014,.031,seam,3*face)
      if(run||role==='crate'||bike){
        fine(tilt-.08*slope,shoulder-.08,.21,.092,.086,.036,role==='crate'?mint:cream)
        fine(tilt-.08*slope,shoulder-.08,.228,.049,.048,.013,seam)
      }
    }
    // 面部沿转身角度排布，眼、耳和发际跟随同一朝向。
    const fx=face*(role==='photo'?.94:.65),fz=Math.sqrt(1-fx*fx)
    const cy=shoulder+.235
    round((head+tilt)/2,shoulder+.107,0,.132,.196,.131,skin,(head-tilt)/.18)
    round(head,cy,0,.222,.262,.222,skin)
    round(head+.017*fx,cy-.05,.017*fz,.185,.169,.19,skin)
    round(head-.021*fx,cy+.081,-.021*fz,.255,.164,.254,hair)
    round(head+.116*fx,cy-.024,.116*fz,.039,.045,.041,skin,-.23*fx)
    const hat=bike||role==='crate'||run||role==='bag'
    if(g.scope){
      fine(head-.074*fx,cy+.02,-.074*fz,.132,.192,.133,hair)
      fine(head+.107*fx,cy,.107*fz,.035,.082,.037,skin,-.24*fx)
      fine(head+.106*fx,cy-.06,.106*fz,.061,.008,.026,'#803b32')
      fine(head+.102*fx,cy-.067,.102*fz,.046,.009,.024,shade)
      if(!hat){
        fine(head+.05*fx,cy+.104,.066*fz,.165,.088,.119,hair,.74*fx)
        if(outfit%2)fine(head-.076*fx,cy+.126,.038,.132,.101,.129,hair,-.35*fx)
        else fine(head+.086*fx,cy+.078,.061,.073,.118,.075,hair,-.49*fx)
        fine(head+.005*fx,cy+.135,.056,.123,.036,.057,i%2?'#804333':'#483139',1.25*fx)
      }
    }
    for(const s of sides){
      const u=head+fx*.102+s*fz*.044,q=fz*.102-s*fx*.044
      round(u,cy+.006,q,.033,.022,.032,hair)
      if(g.scope){
        fine(u-.004*fx,cy+.031,q-.004*fz,.051,.009,.022,hair,-s*1.3)
        fine(u,cy+.006,q,.042,.018,.031,cream)
        fine(u+fx*.011,cy+.006,q+fz*.011,.016,.016,.016,ink)
        fine(u+fx*.017,cy+.01,q+fz*.017,.005,.005,.005,cream)
        fine(head+s*fz*.108,cy-.013,-s*fx*.108,.048,.072,.049,skin)
        fine(head+s*fz*.117,cy-.014,-s*fx*.117+.008,.027,.039,.028,shade)
        fine(head+s*fz*.095,cy+.052,-s*fx*.095,.039,.106,.055,hair,.18*fx)
      }
    }
    if(hat){
      const cap=bike||role==='crate'?gold:cream
      round(head,cy+.122,0,.28,.146,.276,cap)
      round(head+.106*fx,cy+.085,.106*fz,.226,.025,.201,cap)
      if(g.scope){
        fine(head,cy+.098,0,.278,.027,.275,seam)
        fine(head+.122*fx,cy+.138,.122*fz,.043,.041,.043,seam)
      }
    }else if(i%2)round(head-.127*fx,cy+.082,-.127*fz,.149,.147,.147,hair)
    if(role==='bag'){
      round(tilt-.24*face,shoulder-.2,0,.292,.52,.396,'#296080')
      round(tilt-.31*face,shoulder-.27,.08,.22,.26,.31,gold)
      solid(tilt-.03*face,shoulder-.15,.217,.046,.41,.034,cream,.14*face)
      if(g.scope)fine(tilt-.026*face,shoulder-.11,.24,.066,.057,.021,ink)
    }
    const bounce=Math.abs(Math.sin(seconds*4.6+i))
    for(const side of sides){
      const q=.112*side
      const swing=Math.sin(step)*side
      const lift=range?Math.max(0,Math.cos(step)*side):0
      const ankle=bike?.17*swing:range?stride*side:side*(trainer?.295:.165)
      const foot=bike?.45+.17*Math.cos(step)*side:.108+lift*lift*(run?.265:.129)
      const joint=(ankle+.075*side)/2+face*Math.sqrt(Math.max(0,(bike?.437:range?.426:.412)**2-((hip-foot)**2+(ankle-.075*side)**2)/4))
      const knee=(hip+foot)/2
      limb(.075*side,hip,joint,knee,q,.18,pants)
      round(joint,knee,q,.148,.147,.152,run?skin:pants)
      limb(joint,knee,ankle,foot,q,.135,run?skin:pants)
      const toe=ankle+.05*face
      round(toe,foot-.083,q,.29,.05,.138,cream)
      round(toe,foot-.04,q,.27,.112,.14,run?shirt:ink)
      if(bike){
        limb(0,.342,ankle,foot-.108,q,.033,ink)
        solid(ankle,foot-.12,q,.143,.028,.115,ink)
      }
      if(g.scope){
        fine(ankle+(joint-ankle)*.09,foot+.035,q,.122,.135,.127,run?cream:pants,(joint-ankle)/(knee-foot))
        fine(toe+.018*face,foot-.028,q+.061,.135,.023,.023,run?cream:shirt,face*1.9)
        fine(toe+.024*face,foot+.007,q,.062,.016,.107,cream)
        fine(joint+(ankle-joint)*.21,knee+(foot-knee)*.21,q,.142,.15,.139,run?skin:pants,(joint-ankle)/(knee-foot))
      }

      const arm=.224*side
      let elbow=tilt+.061*side-.164*swing,ey=shoulder-.282+.045*swing*swing
      let hand=elbow+.033*side+.09*face-.124*swing,hy=ey-.245+.084*swing*swing
      let grip=arm
      if(bike){
        elbow=tilt-.076*face
        ey=1.122
        hand=.51*face
        hy=1.04
      }else if(trainer&&side<0){
        elbow=-.366;ey=1.39;hand=-.61;hy=1.47;grip=-.132
      }else if(role==='lift'||role==='glow'){
        elbow=side*.34;ey=shoulder+.09+.15*sway;hand=side*.29;hy=ey+.31
        if(role==='lift'){
          solid(hand,hy,arm,.36,.053,.06,ink)
          for(const s of sides)round(hand+s*.15,hy,arm,.09,.18,.17,ink)
        }else solid(hand+side*.056,hy+.16,arm,.049,.44,.05,side>0?mint:'#ff498c',side*.35)
      }else if(role==='case'&&side===1){
        hand=-face*.32;hy=.87;elbow=-face*.23
        grip=.275
        solid(hand,hy-.154,grip,.04,.32,.047,ink)
        solid(hand,.352,.364,.426,.536,.315,'#147e93')
        solid(hand,.43,.524,.425,.072,.02,gold)
        for(const s of sides)solid(hand+s*.13,.337,.521,.023,.43,.022,'#b5dfdf')
        for(const s of sides)round(hand+s*.145,.07,.364,.134,.14,.245,ink)
      }else if(role==='photo'){
        hand=.274*face;hy=shoulder+.215+.021*sway;elbow=.237*face;ey=shoulder-.113
        if(side>0){
          solid(hand,hy,0,.2,.168,.36,ink)
          round(hand+.128*face,hy,0,.124,.15,.161,'#72ceec')
          if(g.scope)fine(hand+.169*face,hy,0,.073,.112,.124,'#233851')
        }
      }else if(role==='crate'){
        const turn=1-face*face
        hand=.36*face+side*.219*turn;hy=hip+.134
        const shift=.443*Math.sqrt(turn)
        grip=arm*(1-turn)+shift-.04*turn
        if(side>0){
          solid(.431*face,hy,shift,.426,.392,.407,'#cc8042')
          solid(.431*face,hy,shift,.076,.402,.412,cream)
        }
      }else if(side===1&&role==='balloon'){
        hand=.38;hy=1.23+.025*sway
        solid(hand+.056*sway,hy+.548,arm,.02,1.1,.02,cream,.102*sway)
        round(hand+.112*sway,hy+1.33,arm,.48,.6,.47,i?gold:'#ff4676')
      }else if(side===1&&role==='ball'){
        hand=.49;hy=.94+.22*bounce;elbow=.32;ey=hy+.213
        const y=.158+.79*bounce
        round(hand,y,arm,.316,.316,.316,'#ef7c2a')
        round(hand,y,arm,.322,.035,.322,ink)
      }else if(run){hand=elbow+.245*face;hy=ey+.1-.16*swing*face}
      const cuff=tilt+.79*(elbow-tilt),cv=shoulder+.79*(ey-shoulder)
      limb(tilt,shoulder,elbow,ey,arm,.153,shirt)
      round(elbow,ey,arm,.105,.114,.11,skin)
      if(role==='crate'){
        // 转身换向时两手从箱侧绕到近侧，沿纵深分段连接前臂。
        const mx=(elbow+hand)/2,my=(ey+hy)/2
        const d=.097+Math.abs(grip-arm)/2
        limb(elbow,ey,mx,my,arm*.75+grip*.25,.097,skin,round,d)
        limb(mx,my,hand,hy,arm*.25+grip*.75,.097,skin,round,d)
      }else limb(elbow,ey,hand,hy,(arm+grip)/2,.097,skin,round,.097+Math.abs(grip-arm))
      round(hand,hy,grip,.105,.135,.105,skin)
      if(g.scope){
        limb(cuff,cv,elbow,ey,arm,.128,seam,fine)
        fine(hand,hy+.024,grip+.04,.052,.073,.061,skin,.42*face)
      }
    }
  }
}
