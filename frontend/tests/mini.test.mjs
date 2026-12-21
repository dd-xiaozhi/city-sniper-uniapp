import test from 'node:test'
import assert from 'node:assert/strict'
import {attachMini} from './mini-modules.mjs'
import {levels} from '../game/model.js'

// 仅模拟宿主和画布，不代替平台编译或真实设备测试。
function mini(t,storage=new Map(),createInnerAudioContext){
  const labels=[]
  const context=new Proxy({
    createLinearGradient:()=>({addColorStop(){}}),
    fillText:text=>labels.push(text)
  },{get:(obj,key)=>obj[key]??(()=>{})})
  const node={getContext(type){assert.equal(type,'2d');return context}}
  let resolve
  const sdk={
    createInnerAudioContext,
    getSystemInfoSync:()=>({windowWidth:400,windowHeight:800,screenHeight:800,safeArea:{bottom:780},pixelRatio:2}),
    getMenuButtonBoundingClientRect:()=>({bottom:64}),
    createSelectorQuery(){return this},
    select(id){assert.equal(id,'#street');return this},
    fields(options){assert.ok(options.node&&options.size&&options.rect);return this},
    exec(callback){resolve=callback},
    getStorageSync:key=>storage.get(key),
    setStorageSync:(key,data)=>storage.set(key,data)
  }
  const page={$nextTick:fn=>fn()}
  const host=attachMini(page,'douyin',sdk)
  assert.equal(page.size,'width:400px;height:800px')
  t.after(()=>host.destroy())
  function ready(){resolve([{node,width:400,height:800,left:60,top:0}])}
  function tap(x,y){
    host.down({touches:[{x,y}]})
    host.up({changedTouches:[{x,y}]})
  }
  return {host,node,labels,ready,tap,sdk}
}

test('锁内连点、跨闭锁长按不补射，后台冻结，恢复续播，重开和静音清除旧声',t=>{
  let now=0,frame,gun
  t.mock.method(globalThis,'setInterval',fn=>{frame=fn})
  t.mock.method(Date,'now',()=>now)
  const starts=[]
  const {host,tap,ready,labels}=mini(t,new Map(),()=>({
    currentTime:0,
    play(){
      if(!this.src.endsWith('rifle.mp3'))return
      gun=this
      this.paused=false
      starts.push(this.currentTime)
    },
    pause(){this.paused=true},
    stop(){this.paused=true;this.currentTime=0}
  }))
  ready()
  const fire=()=>tap(334,716)
  fire()
  assert.deepEqual(starts,[])
  tap(200,716)
  fire()
  assert.ok(labels.includes('上弹中'))
  now=500
  fire()
  gun.currentTime=.5
  host.hide()
  assert.ok(gun.paused)
  now+=5000
  host.show()
  tap(200,454)
  assert.deepEqual(starts,[0,.5])
  now+=699
  fire()
  host.down({touches:[{x:334,y:716}]})
  labels.length=0
  now++
  frame()
  assert.ok(labels.includes('射击'))
  host.up({changedTouches:[{x:334,y:716}]})
  assert.deepEqual(starts,[0,.5])
  fire()
  assert.deepEqual(starts,[0,.5,0])
  gun.currentTime=.1
  now+=100
  tap(40,27)
  tap(200,510)
  assert.ok(gun.paused)
  tap(200,716)
  fire()
  assert.deepEqual(starts,[0,.5,0,0])
  tap(40,27)
  tap(79,250)
  tap(200,454)
  now+=1200
  labels.length=0
  fire()
  assert.ok(labels.includes('上弹中'))
  assert.deepEqual(starts,[0,.5,0,0])
})

test('仅支持 pause 的播放器静音再开声不复活旧枪声，换关可立即射击，超时停止播放',t=>{
  let now=0,frame
  t.mock.method(globalThis,'setInterval',fn=>{frame=fn})
  t.mock.method(Date,'now',()=>now)
  const played=[]
  const save={version:1,unlocked:1,best:[3,0],coins:125}
  const storage=new Map([['city-sniper.v1',JSON.stringify(save)]])
  const {ready,tap,labels}=mini(t,storage,()=>({
    play(){this.currentTime=.2;this.paused=false;played.push(this)},
    pause(){this.paused=true}
  }))
  const guns=()=>played.filter(p=>p.src.endsWith('rifle.mp3'))
  ready()
  tap(200,716)
  tap(334,716)
  now=200
  for(let i=0;i<2;i++){
    tap(40,27)
    tap(79,250)
    tap(200,454)
  }
  assert.equal(guns().length,1)
  tap(40,27)
  tap(200,566)
  tap(200,306)
  assert.ok(labels.includes(levels[0].name))
  tap(200,716)
  tap(334,716)
  assert.equal(guns().length,2)
  now+=299980
  tap(334,716)
  now+=20
  frame()
  assert.ok(labels.includes('时间耗尽'))
  assert.equal(guns().length,3)
  assert.ok(guns().at(-1).paused)
})

test('音频不可用时锁内按下跨闭锁松开不射击，边界按下无需等下一帧',t=>{
  let now=0
  t.mock.method(Date,'now',()=>now)
  const {host,tap,ready,labels}=mini(t,new Map(),()=>{throw Error('no audio')})
  ready()
  tap(200,716)
  tap(334,716)
  now=1199
  host.down({touches:[{x:334,y:716}]})
  now++
  labels.length=0
  host.up({changedTouches:[{x:334,y:716}]})
  assert.ok(!labels.includes('未命中'))
  tap(334,716)
  assert.ok(labels.includes('上弹中'))
  labels.length=0
  now+=1200
  tap(334,716)
  assert.ok(labels.includes('未命中'))
})

test('抖音包内音效先写入小程序私有路径，读写失败不影响游戏',t=>{
  const played=[],files=new Map()
  const {sdk,ready,tap,labels}=mini(t,new Map(),()=>({play(){played.push(this.src)}}))
  sdk.getEnvInfoSync=()=>({common:{USER_DATA_PATH:'ttfile://user'}})
  sdk.getFileSystemManager=()=>({
    readFileSync:path=>path,
    writeFileSync:(path,bytes)=>files.set(path,bytes)
  })
  ready()
  tap(66,642)
  assert.deepEqual(played,['ttfile://user/city-sniper-street.mp3','ttfile://user/city-sniper-lion-idle.mp3'])
  assert.equal(files.get(played[1]),'static/sfx/lion-idle.mp3')
  tap(40,27)
  tap(200,510)
  labels.length=0
  sdk.getFileSystemManager=()=>{throw Error('unavailable')}
  files.clear()
  tap(66,642)
  assert.equal(played.length,4)
  assert.equal(files.size,0)
  assert.ok(labels.includes('情报 ×0'))
  const other=mini(t,new Map(),()=>({play(){played.push(this.src)}}))
  other.sdk.getEnvInfoSync=sdk.getEnvInfoSync
  other.sdk.getFileSystemManager=sdk.getFileSystemManager
  other.ready()
  other.tap(66,642)
  assert.equal(played.length,4)
  assert.ok(other.labels.includes('情报 ×0'))
})

test('抖音原版先在离屏画布画完，再一次提交到屏幕',t=>{
  const {sdk,ready,tap,node}=mini(t)
  let frames=0
  const ctx=new Proxy({
    createLinearGradient(){return {addColorStop(){}}}
  },{get:(o,k)=>o[k]??(()=>{})})
  const buffer={getContext:()=>ctx}
  sdk.createOffscreenCanvas=()=>buffer
  node.getContext('2d').drawImage=image=>{assert.equal(image,buffer);frames++}
  ready()
  assert.equal(frames,1)
  assert.equal(buffer.height,node.height)
  tap(66,642)
  assert.equal(frames,2)
  const fallback=mini(t)
  fallback.sdk.createOffscreenCanvas=()=>({getContext(){throw Error('unsupported')}})
  fallback.ready()
  assert.ok(fallback.labels.includes('开镜'))
})

test('抖音宿主模拟：画布、触摸拖动和开镜射击，通关存档后重新加载',t=>{
  let now=0,frame
  t.mock.method(globalThis,'setInterval',fn=>{frame=fn})
  t.mock.method(Date,'now',()=>now)
  const storage=new Map()
  const played=[]
  const {host,node,labels,ready,tap}=mini(t,storage,()=>({play(){played.push(this.src)}}))
  ready()
  assert.deepEqual([node.width,node.height],[800,1600])
  assert.ok(labels.includes(levels[0].name))
  let x=0,y=0
  for(const [,,tx,ty] of levels[0].targets){
    // 切换两种触点格式，同时验证普通触点会扣除画布左侧偏移。
    host.down({touches:[{clientX:260,clientY:400}]})
    host.move({touches:[{x:200+x-tx,y:400+y-ty}]})
    host.up({changedTouches:[]})
    x=tx
    y=ty
    tap(200,716)
    now+=300
    tap(334,716)
    if(storage.size){
      assert.equal(JSON.parse([...storage.values()][0]).coins,125)
      assert.ok(!labels.includes('任务完成'))
      tap(334,716)
      now+=879
      frame()
      assert.ok(!labels.includes('任务完成'))
      now++
      frame()
      assert.ok(labels.includes('任务完成'))
      break
    }
    tap(200,716)
    now+=1000
    frame()
  }
  assert.equal(storage.size,1)
  assert.equal(played.filter(s=>s.endsWith('rifle.mp3')).length,3)
  assert.equal(played.filter(s=>s.endsWith('dog-down.mp3')).length,1)
  assert.equal(JSON.parse([...storage.values()][0]).unlocked,1)
  host.destroy()
  const next=mini(t,storage)
  next.ready()
  assert.ok(next.labels.includes(levels[1].name))
})

test('抖音宿主模拟：延迟挂载时暂停，后台忽略输入，卸载后忽略迟到的查询',t=>{
  const {host,ready,labels,tap}=mini(t)
  host.hide()
  ready()
  assert.ok(labels.includes('任务暂停'))
  labels.length=0
  tap(200,454)
  assert.equal(labels.length,0)
  host.show()
  tap(200,454)
  assert.ok(labels.includes('开镜'))
  host.destroy()
  labels.length=0
  tap(200,716)
  assert.equal(labels.length,0)
  const late=mini(t)
  late.host.destroy()
  late.ready()
  assert.equal(late.labels.length,0)
})

test('抖音试验路由模拟：分离 WebGL 城市与 2D 界面，缺少图形节点时提示回退',()=>{
  const layers=[]
  const hud={getContext:()=>new Proxy({createLinearGradient:()=>({addColorStop(){}})},{
    get:(o,k)=>o[k]??(()=>{})
  })}
  const city={}
  let ready,draws=0,released=false
  const page={$nextTick:fn=>fn()}
  const sdk={
    getSystemInfoSync:()=>({windowHeight:800,windowWidth:400,pixelRatio:2}),
    createSelectorQuery(){return this},
    select(id){layers.push(id);return this},
    fields(options){assert.ok(options.node);return this},
    exec(callback){ready=callback},
    getStorageSync(key){assert.equal(key,'webgl.city-sniper.v1');return ''}
  }
  const stage=node=>{
    assert.equal(node,city)
    return {resize(w,h){assert.deepEqual([w,h],[800,1600])},draw(){draws++},destroy(){released=true}}
  }
  const box={node:hud,width:400,height:800,left:0,top:0}
  const host=attachMini(page,'douyin',sdk,stage)
  assert.deepEqual(layers,['#street','#city'])
  ready([box,{node:city}])
  host.destroy()
  assert.ok(released&&draws>0)
  const unsupported=attachMini(page,'douyin',sdk,stage)
  ready([box,null])
  assert.match(page.error,/WebGL/)
  unsupported.destroy()
  const noHUD=attachMini(page,'douyin',sdk)
  ready([{...box,node:{getContext:()=>null}}])
  assert.match(page.error,/Canvas 2D/)
  noHUD.destroy()
})

test('情报、命中、落地各播放一次，暂停冻结动作，缺失音频不影响计数',t=>{
  let now=0,frame
  t.mock.method(globalThis,'setInterval',fn=>{frame=fn})
  t.mock.method(Date,'now',()=>now)
  const played=[]
  for(const create of [()=>({play(){played.push(this.src)}}),()=>{throw Error('audio unavailable')}]){
    const {host,tap,ready,labels}=mini(t,new Map(),create)
    ready()
    tap(66,642)
    host.down({touches:[{x:100,y:300}]})
    host.move({touches:[{x:215,y:365}]})
    host.up({changedTouches:[]})
    tap(200,716)
    now+=300
    tap(334,716)
    tap(334,716)
    assert.ok(labels.includes('剩余 2'))
    const beforePause=played.length
    tap(40,27)
    now+=1500
    frame()
    assert.equal(played.length,beforePause)
    tap(200,454)
    now+=600
    frame()
    frame()
    host.destroy()
  }
  assert.deepEqual(played,['street','lion-idle','rifle','lion-hit','street','lion-down'].map(s=>'/static/sfx/'+s+'.mp3'))
})
test('重玩旧关后退出，重新打开回到该关，独立保留最高关和星级',t=>{
  const old={version:1,unlocked:3,best:[3,2,1,0],coins:230}
  const storage=new Map([['city-sniper.v1',JSON.stringify(old)]])
  const first=mini(t,storage)
  first.ready()
  assert.ok(first.labels.includes(levels[3].name))
  first.tap(40,27)
  first.tap(200,566)
  first.tap(200,366)
  first.host.hide()
  first.host.destroy()
  const again=mini(t,storage)
  again.ready()
  assert.ok(again.labels.includes(levels[1].name))
  assert.ok(again.labels.includes('05:00'))
  const saved=JSON.parse(storage.get('city-sniper.v1'))
  assert.equal(saved.unlocked,3)
  assert.equal(saved.coins,230)
  assert.deepEqual(saved.best.slice(0,4),old.best)
})
test('超时后未配置广告不会补命，免费重试恢复 05:00',async t=>{
  let now=0,frame
  t.mock.method(globalThis,'setInterval',fn=>{frame=fn})
  t.mock.method(Date,'now',()=>now)
  const {ready,tap,labels}=mini(t)
  ready()
  now=300001
  frame()
  assert.ok(labels.includes('看视频续命 60 秒 + 道具'))
  labels.length=0
  tap(200,454)
  await Promise.resolve()
  assert.ok(labels.includes('未配置激励广告，无法补充'))
  assert.ok(!labels.includes('01:00'))
  labels.length=0
  tap(200,510)
  assert.ok(labels.includes('05:00'))
})
