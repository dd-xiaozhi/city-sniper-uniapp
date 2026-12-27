import test from 'node:test'
import assert from 'node:assert/strict'
import {createSound} from '../assets/scripts/audio.js'
import {mount} from '../assets/scripts/game/controller.js'

const track=i=>'/static/sfx/bgm'+String(i+1).padStart(2,'0')+'.mp3'
function audio(resolveSource){
  const players=[],plays=[]
  const sound=createSound(()=>{
    const player={
      play(){this.active=true;plays.push(this.clip)},
      stop(){this.active=false},destroy(){this.released=true}
    }
    players.push(player)
    return player
  },resolveSource)
  const active=()=>players.filter(p=>p.loop&&p.active).map(p=>p.clip)
  return {sound,players,plays,active}
}

test('十关循环曲目独立，同一关不重启，换曲复用单一音乐轨',()=>{
  const {sound,players,plays,active}=audio()
  for(let i=0;i<10;i++){
    sound.music(i)
    sound.music(i)
    assert.deepEqual(active(),[track(i)])
    assert.equal(plays.length,i+1)
  }
  assert.equal(players.length,1)
  sound.play('/static/sfx/rifle.mp3','gun')
  assert.equal(players[1].loop,false)
  assert.deepEqual(active(),[track(9)])
  sound.destroy()
  assert.ok(players.every(p=>!p.active&&p.released))
})

test('播放被拒可重试，旧请求迟到失败不重启当前音轨',async()=>{
  const {sound,players,plays}=audio()
  sound.music(0)
  const gate=Promise.withResolvers()
  const player=players[0],play=player.play
  player.play=function(){play.call(this);return gate.promise}
  sound.music(1)
  player.play=play
  sound.music(2)
  gate.reject(Error('late'))
  await Promise.resolve()
  sound.music(2)
  assert.deepEqual(plays,[track(0),track(1),track(2)])
  player.play=()=>Promise.reject(Error('blocked'))
  sound.music(3)
  await Promise.resolve()
  player.play=play
  sound.music(3)
  assert.equal(plays.at(-1),track(3))
})

function round(t,{index=0,resolveSource,rewarded,interstitial}={}){
  t.mock.timers.enable({apis:['Date'],now:10000})
  const mixer=audio(resolveSource)
  const ctx=new Proxy({createLinearGradient:()=>({addColorStop(){}})},{get:(o,k)=>o[k]??(()=>{})})
  const store={read:()=>JSON.stringify({version:1,current:index,unlocked:9,coins:0,best:Array(10).fill(0)}),write(){}}
  const stage={resize(){},draw(){},destroy(){},trace:g=>({t:g.targets.find(a=>!a.down),msg:'命中'})}
  const game=mount({getContext:()=>ctx},400,800,1,{top:0,bottom:0},
    {dispose(){},rewarded,interstitial},store,stage,mixer.sound,()=>{})
  t.after(()=>game.destroy())
  function tap(x,y){game.down(x,y);game.up(x,y)}
  function advance(ms){t.mock.timers.tick(ms);game.update()}
  return {...mixer,game,tap,advance}
}

test('从选关页逐关进入，曲目跟随实际关号，连续操作不重播',t=>{
  const {tap,active,plays}=round(t)
  for(let i=1;i<10;i++){
    tap(40,27)
    assert.deepEqual(active(),[])
    tap(200,566)
    if(i%4===0)tap(318,557)
    tap(200,306+i%4*60)
    tap(200,736)
    assert.deepEqual(active(),[track(i)])
    assert.equal(plays.length,i+1)
  }
})

test('加载未完成不播放空音源，后台加载后等待继续，静音和重试不串关',t=>{
  let ready=false
  const {game,tap,advance,active,plays}=round(t,{index:9,resolveSource:src=>ready?src:undefined})
  assert.deepEqual(plays,[])
  game.hide()
  ready=true
  advance(5000);game.show();advance(500)
  assert.deepEqual(plays,[])
  tap(200,454)
  assert.deepEqual(active(),[track(9)])
  tap(40,27);tap(79,250);tap(200,454)
  advance(2000);tap(40,27);tap(200,510)
  assert.deepEqual(active(),[])
  tap(40,27);tap(79,250)
  assert.deepEqual(active(),[])
  tap(200,454)
  assert.deepEqual(active(),[track(9)])
  tap(40,27);tap(200,566);tap(200,306)
  assert.deepEqual(active(),[track(8)])
  tap(40,27);tap(200,510)
  assert.deepEqual(plays,[track(9),track(9),track(8),track(8)])
  advance(300000)
  assert.deepEqual(active(),[])
})

test('激励等待停播，前台返回恢复原曲，跨后台等待手动继续',async t=>{
  let gate=Promise.withResolvers()
  const {game,tap,active,advance}=round(t,{index:2,rewarded:()=>gate.promise})
  tap(75,610)
  assert.deepEqual(active(),[])
  gate.resolve('cancelled')
  await Promise.resolve()
  assert.deepEqual(active(),[track(2)])
  gate=Promise.withResolvers()
  tap(75,610);game.hide()
  gate.resolve('rewarded')
  await Promise.resolve()
  game.show();advance(5000)
  assert.deepEqual(active(),[])
  tap(200,454)
  assert.deepEqual(active(),[track(2)])
})

test('胜局插屏期间停播，关闭后才播放下一关',async t=>{
  const gate=Promise.withResolvers()
  const {tap,advance,active}=round(t,{interstitial:()=>gate.promise})
  tap(200,736)
  for(let i=0;i<3;i++){tap(334,736);advance(1200)}
  tap(200,454)
  assert.deepEqual(active(),[])
  gate.resolve('closed')
  await Promise.resolve()
  assert.deepEqual(active(),[track(1)])
})
