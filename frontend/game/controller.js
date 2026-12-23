import {loadProgress,remember,settle} from './progress.js'
import {start,tick,drag,shoot,levels,useFocus,species,hasPatrol,revive as extraLife} from './model.js'
import {createView,pageSize} from './view.js'

export function mount(canvas,width,height,dpr,insets,ads,store,stage,sound,createBuffer){
  const progress=loadProgress(store)
  const ratio=Math.min(dpr||1,2)
  const ctx=canvas.getContext('2d')
  if(!ctx){
    stage?.destroy()
    return null
  }
  let scale,draw,buffer,muted=false
  let g=start(progress.current??progress.unlocked),press,buttons,busy=false,dead=false,message='',until=0,hidden=false
  function paint(){
    buttons=draw(g,message,progress,muted)
    if(buffer)ctx.drawImage(buffer,0,0)
  }
  function notify(text){
    message=text
    until=Date.now()+1700
    paint()
  }
  function update(){
    if(hidden)return
    const now=Date.now()
    const reload=g.reload
    const seconds=Math.ceil(g.ms/1000),zoom=g.zoom,flash=g.flash,hint=g.hint,clue=g.clue,focus=g.focus
    const idleFrame=Math.floor(g.patrolMs/100)
    const celebration=g.celebrate
    tick(g,now)
    if(g.phase==='lose'&&seconds)sound?.stop()
    if(g.falling&&flash&&g.phase!=='lose'&&!muted){
      const s=species[g.falling.type]
      if(flash>880-s.fallMs&&g.flash<=880-s.fallMs)sound?.play(s.sounds.down,'land')
    }
    const expired=message && now>=until
    if(expired) message=''
    if(expired||celebration||reload!==g.reload||seconds!==Math.ceil(g.ms/1000)||zoom!==g.zoom||flash!==g.flash||
      hint&&!g.hint||clue&&!g.clue||focus!==g.focus||idleFrame!==Math.floor(g.patrolMs/100)||g.phase==='play'&&(g.traffic||hasPatrol(g)))paint()
  }
  function enter(index){
    sound?.stop()
    g=start(index)
    if(!remember(progress,index,store))notify('本地进度未保存')
  }
  async function replenish(revive){
    busy=true
    if(!revive)g.phase='pause'
    sound?.stop(!revive&&g.reload>0)
    paint()
    const result=await ads.rewarded()
    if(dead)return
    busy=false
    g.last=Date.now()
    if(result==='rewarded'){
      if(revive)extraLife(g)
      else g.scans=1
      return notify(revive?'续命 60 秒 · 道具已补充':'探测次数 +1')
    }
    if(!revive&&!hidden&&result==='disabled'){
      g.phase='play'
      if(!muted){sound?.resumeGun();sound?.music()}
    }
    notify(result==='disabled'?'未配置激励广告，无法补充':'未完整观看，未发放奖励')
  }
  async function act(id){
    if(dead||busy||hidden)return
    update()
    if(g.phase==='win'&&g.flash)return
    message=''
    if(id==='revive'&&g.phase==='lose'&&!g.revived)return replenish(true)
    if(id==='mute'&&g.phase==='pause'){
      muted=!muted
      if(muted)sound?.stop()
    }
    if(id==='credits'&&g.phase==='pause')g.phase='credits'
    if(id==='map'){
      g.phase='map'
      g.mapPage=Math.floor(g.index/pageSize)
    } else if(id==='prevPage'||id==='nextPage'){
      g.mapPage+=id==='prevPage'?-1:1
    } else if(g.phase==='map'&&id.startsWith('level')){
      const index=Number(id.slice(5))
      if(index<=progress.unlocked)enter(index)
    } else if(id==='back'){
      g.phase='pause'
    } else if(id==='retry'||(id==='next'&&g.phase==='win')){
      if(g.phase==='play')return
      if(id==='next'){
        busy=true
        await ads.interstitial()
        if(dead)return
        busy=false
      }
      enter(id==='retry'?g.index:(g.index+1)%levels.length)
      if(hidden)g.phase='pause'
    } else if(g.phase==='pause'&&id==='resume'){
      g.phase='play'
      if(!muted)sound?.resumeGun()
    } else if(g.phase==='play'){
      if(id==='pause'){g.phase='pause';sound?.stop(g.reload>0)}
      if(id==='scope')g.scope=!g.scope
      if(id==='focus')useFocus(g)
      if(id==='fire'){
        if(!g.scope)return notify('请先开镜')
        const shots=g.shots
        const hit=shoot(g,g.last,stage?.trace)
        if(!muted&&g.shots>shots)sound?.play('/static/sfx/rifle.mp3','gun')
        if(!muted&&hit)sound?.play(species[hit.type].sounds.hit)
        settle(g,progress,store)
      }
      if(id==='intel'){
        if(!g.intel)return notify('本关情报已用完')
        g.intel--
        g.clue=6500
        const target=g.targets.find(t=>!t.down)
        if(!muted)sound?.play(species[target.type].sounds.idle)
      }
      if(id==='scan'){
        if(g.hint)return notify('探测中')
        if(g.scans){g.scans--;g.hint=6000}
        else return replenish(false)
      }
    }
    if(!hidden&&!muted&&g.phase==='play')sound?.music()
    paint()
  }
  function down(x,y){
    if(busy||hidden)return
    if(!muted&&g.phase==='play')sound?.music()
    const button=buttons.find(b=>Math.abs(x/scale-b.x)<=b.w/2&&Math.abs(y/scale-b.y)<=b.height/2)
    if(button?.id==='fire'){
      // 按下时判定资格，防止锁内长按到闭锁后松手补射。
      update()
      if(g.phase!=='play'||g.reload){press=null;return}
    }
    press={x,y,button}
  }
  function move(x,y){
    if(!press||press.button)return
    const pan=stage?.drag||drag
    pan(g,(x-press.x)/scale,(y-press.y)/scale)
    press={x,y}
    paint()
  }
  function up(x,y){
    const b=press&&press.button
    press=null
    if(b&&buttons.some(item=>item.id===b.id)&&Math.abs(x/scale-b.x)<=b.w/2&&Math.abs(y/scale-b.y)<=b.height/2)act(b.id)
  }
  function hide(){
    if(hidden)return
    press=null
    update()
    hidden=true
    sound?.stop(g.reload>0&&g.phase!=='lose'&&!muted)
    if(g.phase==='play')g.phase='pause'
    paint()
  }
  function show(){
    if(!hidden)return
    hidden=false
    g.last=Date.now()
    if(g.phase==='win'&&!muted)sound?.resumeGun()
    update()
  }
  resize(width,height)
  sound?.music()
  const timer=setInterval(update,33)
  function resize(w,height){
    if(!w||!height)return
    press=null
    scale=w/400
    canvas.width=Math.round(w*ratio)
    canvas.height=Math.round(height*ratio)
    // 抖音 2D 在离屏画布完成整帧后再显示，避免开镜时出现半幅街景。
    let target=ctx
    if(createBuffer){
      try{
        buffer=createBuffer()
        buffer.width=canvas.width
        buffer.height=canvas.height
        target=buffer.getContext('2d')||ctx
      }catch{ /* 离屏能力不完整时继续使用主画布 */ }
      if(target===ctx)buffer=null
    }
    target.scale(scale*ratio,scale*ratio)
    stage?.resize(canvas.width,canvas.height)
    draw=createView(target,height/scale,insets.top/scale,insets.bottom/scale,stage)
    paint()
  }
  return {down,move,up,resize,cancel(){press=null},hide,show,
    destroy(){dead=true;clearInterval(timer);sound?.destroy();ads.dispose();stage?.destroy()}}
}
