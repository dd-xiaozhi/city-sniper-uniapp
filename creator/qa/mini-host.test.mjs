// 离线适配测试：使用 Creator 的平台模块，测试夹具负责接到游戏控制器。
import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync,readdirSync,existsSync} from 'node:fs'
import {createRequire} from 'node:module'
import {join,basename} from 'node:path'
import {engine} from './engine.mjs'
import {mount} from '../assets/scripts/game/controller.js'
import {levels} from '../assets/scripts/game/model.js'
import {pan,createStage} from '../assets/scripts/game3d/stage.js'
import {aimRay,horizontalFov,targetPoint,trace3d} from '../assets/scripts/game3d/camera.js'
import {scene} from '../assets/scripts/game3d/scene.js'
import {createSound} from '../assets/scripts/audio.js'
import {drawHome} from '../assets/scripts/home.js'
import {platformAds} from '../assets/scripts/ads.js'

const require=createRequire(join(engine,'package.json'))
const ts=require('./node_modules/typescript')
assert.equal(require('./package.json').version,'3.8.8')

function load(file,globals,imports={}){
  const source=readFileSync(file instanceof URL?file:join(engine,file),'utf8')
  const {outputText}=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020,experimentalDecorators:true}})
  const result={}
  const resolve=name=>{assert.ok(Object.hasOwn(imports,name),name);return imports[name]}
  new Function('exports','require',...Object.keys(globals),outputText)(result,resolve,...Object.values(globals))
  return result
}

function platform(name,sdk,dispatchEvent){
  const key=name==='wechat'?'wx':'tt'
  const globals={[key]:sdk,window:{canvas:{}},document:{dispatchEvent}}
  const builtin='platforms/minigame/platforms/'+name+'/wrapper/builtin/'
  const storage=load(builtin+'localStorage.js',globals).default
  load(builtin+'EventIniter/TouchEvent.js',globals,{'../util/index.js':load(builtin+'util/index.js',globals)})
  const {minigame}=load('pal/minigame/'+name+'.ts',globals,{
    '../utils':load('pal/utils.ts',globals,{'internal:constants':{},'../cocos/core/platform/debug':{}}),
    '../integrity-check':load('pal/integrity-check.ts',globals),
    '../screen-adapter/enum-type':load('pal/screen-adapter/enum-type/orientation.ts',globals)
  })
  return {storage,minigame}
}

for(const name of ['wechat','bytedance']){
  test('底层双模式夹具 · '+name,t=>run(t,name,'controller'))
  test(name+' · CityGame 仅 3D、触控、存档、音轨、前后台、销毁',t=>run(t,name,'3d'))
  test(name+' · CityGame 无 WebGL 显示三维提示且不启动 2D',t=>run(t,name,'noGL'))
}

async function run(t,name,scenario){
  let now=0,game,state,failStorage=false,dropWrite=false,failAudio=false,reward='disabled'
  t.mock.method(Date,'now',()=>now)
  const advance=ms=>{now+=ms;game.update()}
  const hooks={},labels=[],players=[],plays=[],access=[]
  const saves=new Map([['city-sniper.v1','old'],['webgl.city-sniper.v1','old3d']])
  const sdk={
    getSystemInfoSync:()=>({platform:'android',screenWidth:400,screenHeight:800,pixelRatio:2}),
    onDeviceOrientationChange(){},
    getStorageSync(key){access.push(key);if(failStorage)throw Error('read');return saves.get(key)},
    setStorageSync(key,value){access.push(key);if(failStorage)throw Error('write');if(!dropWrite)saves.set(key,value)},
    removeStorageSync(key){access.push(key);saves.delete(key)},
    clearStorageSync(){access.push('*');saves.clear()},
    createInnerAudioContext(){
      if(failAudio)throw Error('audio unavailable')
      const player={
        set clip(value){this.src=typeof value==='string'?value:value?.name+'.mp3'},
        currentTime:0,duration:1.2,play(){plays.push([basename(this.src),this.currentTime]);this.paused=false},
        pause(){this.paused=true},stop(){this.currentTime=0;this.pause()},destroy(){this.released=true}
      }
      players.push(player)
      return player
    }
  }
  for(const event of ['TouchStart','TouchMove','TouchEnd','TouchCancel','Show','Hide'])sdk['on'+event]=fn=>{hooks[event]=fn}
  let dispatch=e=>{
    const p=e.changedTouches[0]
    game[({touchstart:'down',touchmove:'move',touchend:'up',touchcancel:'cancel'})[e.type]](p.clientX,p.clientY)
  }
  const {storage,minigame}=platform(name,sdk,e=>dispatch(e))
  minigame.onHide(()=>game.hide())
  minigame.onShow(()=>game.show())
  const ctx=new Proxy({
    measureText:text=>({width:text.length*17}),
    createLinearGradient:()=>({addColorStop(){}}),fillText:text=>labels.push(text)
  },{get:(obj,key)=>obj[key]??(()=>{})})
  const touch=(event,x,y)=>{
    const changedTouches=[{identifier:1,clientX:x,clientY:y}]
    hooks['Touch'+event]({changedTouches,touches:['End','Cancel'].includes(event)?[]:changedTouches,timeStamp:now})
  }
  const tap=(x,y)=>{touch('Start',x,y);touch('End',x,y)}
  const fire=()=>tap(334,716)
  const scope=()=>tap(200,716)
  const guns=()=>plays.filter(([src])=>src==='rifle.mp3').map(([,time])=>time)
  const music=()=>players.filter(p=>p.loop&&!p.released&&!p.paused).map(p=>p.src)
  function aimFirst(g){
    const {origin,dir}=aimRay(g)
    const [dx,dy,dz]=targetPoint(g.targets[0]).map((v,i)=>v-origin[i])
    const pitch=Math.asin(-dir[1]),f=200/Math.tan(horizontalFov/2)
    touch('Start',200,400)
    touch('Move',200-Math.atan2(dx,-dz)*f*Math.cos(pitch),400+(pitch-Math.atan2(-dy,Math.hypot(dx,dz)))*f)
    touch('End',200,400)
  }
  if(scenario!=='controller')return checkCityGame()
  // 这里的命名空间和资源定位仅属于夹具，不代表 CityGame 的实际接线。
  function open(mode,observe=false){
    game?.destroy()
    labels.length=0
    const sound=createSound(()=>minigame.createInnerAudioContext(),src=>basename(src))
    const store={read:k=>storage.getItem('qa.'+mode+k),write:(k,v)=>storage.setItem('qa.'+mode+k,v)}
    const stage=observe?{resize(){},draw:g=>{state=g},destroy(){}}:null
    if(mode==='webgl.')Object.assign(stage,{drag:pan,trace:g=>trace3d(g,scene(g))})
    let frames=0
    game=mount({getContext:()=>ctx},400,800,2,{top:0,bottom:20},
      {dispose(){},rewarded:async()=>reward,interstitial:async()=>'disabled'},store,stage,sound,
      ()=>frames++,()=>{open(mode==='webgl.'?'classic.':'webgl.',mode!=='webgl.');return true})
    assert.ok(frames)
  }
  t.after(()=>game?.destroy())
  open('classic.')
  assert.ok(labels.includes('晴湾街区'))
  touch('Start',200,716);touch('Cancel',200,716);touch('End',200,716)
  fire()
  assert.deepEqual(guns(),[])
  let x=0,y=0
  for(const [,,tx,ty] of levels[0].targets){
    const steps=Math.ceil(Math.max(Math.abs(x-tx),Math.abs(y-ty))/160)
    for(let i=0;i<steps;i++){
      touch('Start',200,400)
      touch('Move',200+(x-tx)/steps,400+(y-ty)/steps)
      touch('End',200,400)
    }
    x=tx;y=ty
    scope();advance(300);fire();fire()
    if(!saves.has('qa.classic.city-sniper.v1')){scope();advance(1200)}
  }
  assert.deepEqual(guns(),[0,0,0])
  const saved=JSON.parse(saves.get('qa.classic.city-sniper.v1'))
  assert.deepEqual([saved.coins,saved.best[0],saved.unlocked],[125,3,1])
  t.diagnostic('classic: 3 shots, 3 stars, 125 coins, unlocked index 1')
  assert.deepEqual(plays.filter(([src])=>src.startsWith('bgm')),[['bgm01.mp3',0]])
  assert.ok(plays.some(([src])=>src==='lion-hit.mp3'))
  for(const [src] of plays)if(src!=='bgm01.mp3')assert.ok(existsSync(new URL('../assets/resources/sfx/'+src,import.meta.url)),src)
  open('classic.',true)
  assert.ok(labels.includes('灯下踪影'))
  assert.deepEqual(music(),['bgm02.mp3'])
  advance(6000)
  scope();fire();advance(500)
  const gun=players.find(p=>!p.released&&p.src==='rifle.mp3')
  gun.currentTime=.5
  hooks.Hide()
  assert.ok(gun.paused)
  const clocks=()=>[state.ms,state.traffic.ms,state.reload,state.shots]
  assert.deepEqual(clocks(),[293500,6500,700,1])
  const positions=state.traffic.cars.map(c=>[c.x,c.y])
  assert.ok(positions.length)
  advance(30000);fire();hooks.Show()
  assert.deepEqual(state.traffic.cars.map(c=>[c.x,c.y]),positions)
  assert.deepEqual(clocks(),[293500,6500,700,1])
  assert.equal(state.phase,'pause')
  tap(200,454);advance(699);touch('Start',334,716);advance(1);touch('End',334,716)
  assert.equal(state.shots,1)
  fire()
  assert.deepEqual(guns(),[0,0,0,0,.5,0])
  assert.deepEqual(clocks(),[292800,7200,1200,2])
  t.diagnostic('background 30000 ms: timer/traffic/reload/shots frozen, no queued shot, gun resumed at 0.5 s')
  tap(40,27);tap(278,566)
  assert.ok(labels.includes('晴湾街区'))
  aimFirst(state)
  scope();advance(300);fire()
  assert.equal(state.targets[0].down,true)
  t.diagnostic('3D: drag, scope, ray hit first target, independent test storage')
  hooks.Hide();hooks.Show();tap(200,510)
  assert.equal(JSON.parse(saves.get('qa.webgl.city-sniper.v1')).coins,0)
  assert.deepEqual(JSON.parse(saves.get('qa.classic.city-sniper.v1')),saved)
  tap(40,27);tap(278,566)
  assert.ok(labels.includes('灯下踪影'))
  failAudio=true
  open('classic.',true)
  scope();fire()
  assert.equal(state.shots,1)
  advance(300000)
  reward='cancelled'
  tap(200,454)
  await Promise.resolve()
  assert.equal(state.phase,'lose')
  assert.ok(!state.revived)
  reward='disabled'
  failStorage=true
  open('classic.')
  assert.ok(labels.includes('晴湾街区'))
  hooks.Hide();hooks.Show();tap(200,510)
  assert.ok(labels.includes('本地进度未保存'))
  advance(300000);tap(200,454)
  await Promise.resolve()
  assert.ok(labels.includes('未配置激励广告，无法补充'))
  assert.equal(saves.get('city-sniper.v1'),'old')
  assert.equal(saves.get('webgl.city-sniper.v1'),'old3d')
  game.destroy();game=null
  assert.ok(players.every(p=>p.released))
  t.diagnostic('audio unavailable, storage read/write errors, cancelled and disabled revive, cleanup OK')

  async function checkCityGame(){
    const classic='creator.canvas.city-sniper.v1',webgl='creator.webgl.city-sniper.v1'
    const progress={version:1,unlocked:1,best:[3,0,0,0,0,0,0,0,0,0],coins:125}
    const untouched=JSON.stringify({...progress,coins:777})
    saves.set(classic,untouched)
    saves.set(webgl,JSON.stringify({...progress,current:0}))
    t.after(()=>{
      assert.ok(access.every(key=>key===webgl),'小游戏只能访问三维存档')
      assert.equal(saves.get(classic),untouched)
      assert.equal(saves.get('city-sniper.v1'),'old')
      assert.equal(saves.get('webgl.city-sniper.v1'),'old3d')
    })
    const events=new Map(),uploads=[],images=[]
    ctx.drawImage=image=>images.push(image)
    const bus=allowed=>({
      on(type,fn,target){assert.ok(allowed.includes(type)&&!events.has(type));events.set(type,{fn,target})},
      off(type,fn,target){const h=events.get(type);if(h?.fn===fn&&h.target===target)events.delete(type)}
    })
    function emit(type,arg){
      const h=events.get(type)
      assert.ok(h,type)
      h.fn.call(h.target,arg)
    }
    dispatch=e=>{
      const p=e.changedTouches[0]
      emit(e.type.replace('touch','touch-'),{getID:()=>p.identifier,getUILocation:()=>({x:p.clientX,y:800-p.clientY})})
    }
    minigame.onHide(()=>emit('game_on_hide'))
    minigame.onShow(()=>emit('game_on_show'))
    let width=400,ready,menuBottom=64,clockY,noticeAt
    const wx=name==='wechat'
    if(wx)sdk.getWindowInfo=()=>({screenHeight:640})
    sdk.getMenuButtonBoundingClientRect=()=>({bottom:menuBottom})
    const host={[wx?'wx':'tt']:sdk}
    const menuY=()=>menuBottom*800/(wx?640:800)
    ctx.fillText=(text,x,y)=>{
      labels.push(text)
      if(x===338&&/^\d\d:\d\d$/.test(text))clockY=y
      if(String(text).includes('无法开启三维'))noticeAt=uploads.length
    }
    // 宿主只模拟 AudioClip 名称，实际曲目及解码由资源测试检查。
    const clips=readdirSync(new URL('../assets/resources/sfx/',import.meta.url))
      .filter(f=>f.endsWith('.mp3')&&!f.startsWith('bgm')).map(f=>({name:basename(f,'.mp3')}))
    clips.push({name:'bgm01'},{name:'bgm02'})
    class Node {
      addChild(){}
      addComponent(type){return new type()}
    }
    class Resource {destroy(){this.released=true}}
    // cc 事件、资源和设备使用替身，组件、控制器、三维命中和声音映射使用项目源码。
    const cc={
      _decorator:{ccclass:()=>cls=>cls},Component:class {node=new Node();isValid=true},Node,
      UITransform:class {setContentSize(){}},Sprite:class {static SizeMode={CUSTOM:1}},SpriteFrame:Resource,
      Texture2D:class extends Resource {
        reset(size){Object.assign(this,size)}
        uploadData(canvas){uploads.push([canvas.width,canvas.height])}
      },
      AudioClip:class {},AudioSource:class {constructor(){return minigame.createInnerAudioContext()}},
      ImageAsset:class {},
      resources:{get:path=>({name:'',data:path}),release(){},loadDir(path,type,cb){
        if(path==='title'){assert.equal(type,cc.ImageAsset);cb(null,[{name:'',data:'title/logo'}]);return}
        assert.equal(path,'sfx');assert.equal(type,cc.AudioClip);ready=cb
      }},
      sys:{platform:wx?'WECHAT_GAME':'BYTEDANCE_MINI_GAME',localStorage:storage,getSafeAreaRect:()=>({y:20,yMax:800})},
      Input:{EventType:{TOUCH_START:'touch-start',TOUCH_MOVE:'touch-move',TOUCH_END:'touch-end',TOUCH_CANCEL:'touch-cancel'}},
      input:bus(['touch-start','touch-move','touch-end','touch-cancel']),
      Game:{EVENT_HIDE:'game_on_hide',EVENT_SHOW:'game_on_show'},game:bus(['game_on_hide','game_on_show']),
      view:{...bus(['canvas-resize']),getVisibleSize:()=>({width,height:800}),getScaleX:()=>3}
    }
    let draws=0,glRequests=0
    const gl=new Proxy({
      getShaderParameter:()=>true,getProgramParameter:()=>true,drawElements(){draws++}
    },{get:(obj,key)=>obj[key]??(()=>{})})
    sdk.createCanvas=()=>({getContext(type){
      if(type==='2d')return ctx
      if(type!=='webgl')return null
      glRequests++
      return scenario==='noGL'?null:gl
    }})
    const Canvas=load('platforms/minigame/platforms/'+name+'/wrapper/builtin/Canvas.js',
      host,{'./WindowProperties':{innerWidth:400,innerHeight:800}}).default
    const document={createElement(tag){
      assert.equal(tag,'canvas')
      return new Canvas()
    }}
    const mounted=t.mock.fn(mount)
    const {CityGame}=load(new URL('../assets/scripts/CityGame.ts',import.meta.url),{document,...host},{
      cc,'./game/controller.js':{mount:mounted},'./game3d/stage.js':{createStage},'./audio.js':{createSound},
      './home.js':{drawHome},'./ads.js':{platformAds}
    })
    const component=new CityGame()
    component.onLoad()
    assert.deepEqual(uploads.at(-1),[800,1600],'高分屏主页和关卡复用相同尺寸的 HUD 纹理')
    assert.deepEqual(images.slice(-2),['title/film0','title/logo'])
    component.update(1)
    assert.deepEqual(images.slice(-2),['title/film1','title/logo'])
    assert.ok(labels.includes('开始游戏')&&!labels.includes('原版')&&!labels.includes('三维'))
    for(const x of [48,352]){
      labels.length=0
      tap(x,680)
      assert.ok(labels.includes('暂未开放'))
    }
    assert.equal(mounted.mock.callCount(),0)
    if(scenario==='noGL'){
      ready(null,clips)
      tap(200,680)
      assert.ok(glRequests>0,'必须尝试创建 WebGL')
      assert.ok(uploads.length>noticeAt,'三维不可用提示必须绘制并上传')
      assert.equal(mounted.mock.callCount(),0)
      assert.equal(plays.length,0)
      component.onDestroy()
      assert.equal(events.size,0)
      return
    }
    hooks.Hide()
    ready(null,clips)
    assert.equal(mounted.mock.callCount(),0)
    assert.equal(plays.length,0)
    hooks.Show()
    tap(200,680)
    assert.ok(draws>0,'小游戏首次挂载必须绘制三维场景')
    assert.ok(access.includes(webgl))
    assert.ok(labels.includes('晴湾街区'))
    const args=mounted.mock.calls[0].arguments
    assert.equal(args[10],undefined,'小游戏不传 switchMode')
    const trace=t.mock.method(args[7],'trace')
    const frames=t.mock.method(args[7],'draw')
    hooks.Hide()
    assert.ok(players.every(p=>p.released||p.paused))
    hooks.Show()
    assert.ok(labels.includes('任务暂停'))
    assert.deepEqual(uploads.at(-1),[800,1600])
    tap(200,454)
    assert.deepEqual(music(),['bgm01.mp3'])
    touch('Start',200,716);touch('Cancel',200,716);touch('End',200,716)
    fire()
    assert.deepEqual(guns(),[])
    aimFirst(frames.mock.calls.at(-1).arguments[0])
    scope();fire()
    assert.equal(trace.mock.calls[0].result.t.id,'L1')
    assert.deepEqual(guns(),[0])
    assert.ok(plays.some(([src])=>src==='lion-hit.mp3'))
    assert.ok(labels.includes('剩余 2'))
    now+=500;component.update()
    hooks.Hide();now+=30000;component.update();hooks.Show()
    tap(200,454);now+=699;component.update();fire()
    assert.deepEqual(guns(),[0])
    now++;component.update();fire()
    assert.deepEqual(guns(),[0,0])
    hooks.Hide();hooks.Show()
    const beforeRetry=draws
    tap(200,510)
    assert.ok(draws>beforeRetry,'重试应继续绘制三维场景')
    assert.deepEqual(JSON.parse(saves.get(webgl)),{...progress,current:0})
    labels.length=0
    // 倒计时文字比暂停中心低 1，背景上沿距文字 24 个绘制单位。
    assert.equal(clockY-24,menuY()+4,'倒计时背景上沿应在菜单底边下方 4 个绘制单位')
    t.diagnostic(`menu UI bottom=${menuY()}, timer top=${clockY-24}, pause y=${clockY-1}`)
    tap(40,27)
    assert.ok(!labels.includes('任务暂停'))
    tap(40,clockY-1)
    assert.ok(labels.includes('任务暂停'))
    assert.ok(labels.includes('选择关卡')&&!labels.some(text=>String(text).includes('切换')))
    tap(278,566)
    assert.ok(labels.includes('返回暂停页'),'原切换热区须进入选关')
    assert.equal(mounted.mock.callCount(),1)
    labels.length=0
    const beforeSelect=draws
    tap(200,366)
    assert.ok(draws>beforeSelect)
    assert.ok(labels.includes('灯下踪影'))
    assert.deepEqual(music(),['bgm02.mp3'])
    assert.deepEqual(JSON.parse(saves.get(webgl)),progress)
    dropWrite=true
    tap(40,clockY-1);tap(200,566);tap(200,306)
    assert.ok(labels.includes('本地进度未保存'))
    assert.deepEqual(JSON.parse(saves.get(webgl)),progress)
    dropWrite=false
    component.onDestroy()
    assert.equal(events.size,0)
    const again=new CityGame()
    labels.length=0
    const beforeRestart=draws
    again.onLoad()
    tap(200,680)
    assert.ok(draws>beforeRestart&&labels.includes('灯下踪影'))
    assert.deepEqual(music(),[])
    ready(null,clips)
    now+=200;again.update()
    assert.deepEqual(music(),['bgm02.mp3'])
    assert.ok(!plays.some(([src])=>src==='street.mp3'))
    now+=300000;again.update();tap(200,454)
    await Promise.resolve()
    assert.ok(labels.includes('未配置激励广告，无法补充'))
    tap(200,510)
    width=600;menuBottom=88;emit('canvas-resize')
    assert.deepEqual(uploads.at(-1),[960,1600])
    labels.length=0
    assert.ok(Math.abs((clockY-28)*1.2-menuY())<0.01)
    tap(108,(clockY-1)*1.2)
    assert.ok(labels.includes('任务暂停'))
    t.diagnostic(`resize menu UI bottom=${menuY()}, timer top=${(clockY-24)*1.2}, pause y=${(clockY-1)*1.2}`)
    t.diagnostic('CityGame: 3D ray hit, locked resume, old mode tap opens map, 3D save/restart, dropped write detected')
    again.onDestroy()
    assert.equal(events.size,0)
    assert.ok(players.every(p=>p.released))
    const late=new CityGame()
    late.onLoad()
    late.onDestroy()
    late.isValid=false
    const count=uploads.length
    ready(null,clips)
    assert.equal(uploads.length,count)
    assert.equal(events.size,0)
  }
}
