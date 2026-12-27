import {loadProgress,remember,settle} from './progress.js'
import {start,tick,drag,shoot,levels,useFocus,species,hasPatrol,revive as extraLife,baits,lure} from './model.js'
import {createView,pageSize} from './view.js'

export function mount(canvas,width,height,dpr,insets,ads,store,stage,sound,present,switchMode,hidden=false){
  const progress=loadProgress(store)
  const ratio=Math.min(dpr||1,2)
  const ctx=canvas.getContext('2d')
  if(!ctx){
    stage?.destroy()
    return null
  }
  let scale,draw,muted=false,interrupted=false,musicPending=false
  let g=start(progress.current??progress.unlocked),press,buttons,busy=false,dead=false,message='',until=0
  if(hidden)g.phase='pause'
  function music(){
    if(!hidden&&!muted&&g.phase==='play')musicPending=sound?.music(g.index)===false
  }
  function paint(){
    buttons=draw(g,message,progress,muted)
    present()
  }
  function notify(text){
    message=text
    until=Date.now()+1700
    paint()
  }
  function update(){
    if(hidden||dead)return
    const now=Date.now()
    const reload=g.reload
    const seconds=Math.ceil(g.ms/1000),zoom=g.zoom,flash=g.flash,hint=g.hint,clue=g.clue,focus=g.focus
    const idleFrame=Math.floor(g.patrolMs/100)
    const celebration=g.celebrate
    tick(g,now)
    if(musicPending&&idleFrame!==Math.floor(g.patrolMs/100))music()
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
  async function unlock(id){
    const revive=id==='revive'
    busy=true
    interrupted=false
    g.baitMenu=false
    if(!revive)g.phase='pause'
    sound?.stop(!revive&&g.reload>0)
    paint()
    let result
    try{result=await ads.rewarded()}catch{result='failed'}
    if(dead)return
    busy=false
    g.last=Date.now()
    // 凝时、诱饵只在 play 状态生效。跨后台时先落下本次效果，再冻结到手动继续。
    if(!revive)g.phase='play'
    let text=''
    if(result!=='rewarded'){
      text=result==='disabled'?'未配置激励广告，无法补充':'未完整观看，未发放奖励'
    }else if(revive){
      extraLife(g)
      text='续命 60 秒'
    }else if(id==='intel'){
      g.intel--
      g.clue=6500
      const target=g.targets.find(t=>!t.down)
      if(!muted&&!interrupted)sound?.play(species[target.type].sounds.idle)
    }else if(id==='scan'){
      g.scans--
      g.hint=6000
    }else if(id==='heat'){
      g.heatReady=false
      g.heat=4500
    }else if(id==='focus'){
      useFocus(g)
    }else{
      const count=lure(g,id)
      text=baits[id].name+' · '+count+' 只动物有反应'
    }
    if(interrupted&&!revive)g.phase='pause'
    if(g.phase==='play'&&!muted)sound?.resumeGun()
    music()
    if(text)notify(text)
    else paint()
  }
  async function act(id){
    if(dead||busy||hidden)return
    update()
    if(g.phase==='win'&&g.flash)return
    message=''
    if(id==='mode'&&switchMode&&g.phase==='pause'){
      if(!switchMode())notify('当前设备无法开启三维模式')
      return
    }
    if(id==='revive'&&g.phase==='lose'&&!g.revived)return unlock(id)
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
        sound?.stop()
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
      if(id==='pause'){g.phase='pause';g.baitMenu=false;sound?.stop(g.reload>0)}
      if(id==='scope')g.scope=!g.scope
      if(id==='focus'&&g.focusReady&&hasPatrol(g))return unlock(id)
      if(id==='heat'&&g.heatReady)return unlock(id)
      if(id==='intel'&&g.intel&&!g.clue)return unlock(id)
      if(id==='scan'&&g.scans&&!g.hint)return unlock(id)
      if(id==='bait'&&g.baitReady)g.baitMenu=!g.baitMenu
      if(g.baitMenu&&g.baitReady&&Object.hasOwn(baits,id)){
        if(!g.targets.some(t=>!t.down&&baits[id].types.includes(t.type)))
          return notify('没有合适的目标，诱饵已保留')
        return unlock(id)
      }
      if(id==='fire'){
        if(!g.scope)return notify('请先开镜')
        const shots=g.shots
        const hit=shoot(g,g.last,stage?.trace)
        if(!muted&&g.shots>shots)sound?.play('/static/sfx/rifle.mp3','gun')
        if(!muted&&hit)sound?.play(species[hit.type].sounds.hit)
        settle(g,progress,store)
      }
    }
    music()
    paint()
  }
  function down(x,y){
    if(dead||busy||hidden)return
    music()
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
    interrupted=true
    press=null
    g.baitMenu=false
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
  music()
  function resize(w,height){
    if(!w||!height)return
    press=null
    scale=w/400
    canvas.width=Math.round(w*ratio)
    canvas.height=Math.round(height*ratio)
    ctx.scale(scale*ratio,scale*ratio)
    stage?.resize(canvas.width,canvas.height)
    draw=createView(ctx,height/scale,insets.top/scale,insets.bottom/scale,stage,!!switchMode)
    paint()
  }
  return {down,move,up,resize,update,cancel(){press=null},hide,show,
    destroy(){dead=true;sound?.destroy();ads.dispose();stage?.destroy()}}
}
