import test from 'node:test'
import assert from 'node:assert/strict'
import {start,tick,useFocus,shoot,drag,focusRule,aimY} from '../game/model.js'
import {settle,loadProgress} from '../game/progress.js'

test('命中、空枪、花箱均需上弹 1200ms，凝时不影响闭锁，拖动可继续',()=>{
  for(const [x,y,msg] of [[-115,-65,/命中/],[0,0,/未命中/],[100,-50,/花箱/]]){
    const g=start(0,0)
    g.scope=true
    g.x=x;g.y=y
    shoot(g,0)
    assert.match(g.notice,msg)
    tick(g,900)
    assert.equal(g.flash,0)
    drag(g,26,26)
    assert.deepEqual([g.x,g.y],[x-10,y-10])
    shoot(g,1199)
    assert.equal(g.shots,1)
    tick(g,1200)
    assert.equal(g.shots,1)
    shoot(g,1200)
    assert.equal(g.shots,2)
  }
  const g=start(1,0)
  useFocus(g)
  g.scope=true
  shoot(g,0)
  tick(g,1199)
  assert.equal(g.reload,1)
  shoot(g,1200)
  assert.equal(g.shots,2)
})

test('末击即时结算一次，880ms 后结束反馈，闭锁不拖延胜利',()=>{
  const g=start(0,0),p=loadProgress()
  let writes=0
  const store={write(){writes++}}
  g.scope=true
  for(const t of g.targets){
    g.x=t.x;g.y=t.y
    shoot(g,g.shots*1200)
    settle(g,p,store)
  }
  assert.deepEqual([g.phase,g.flash,g.reload,writes],['win',880,1200,1])
  tick(g,3280)
  assert.deepEqual([g.flash,g.celebrate],[0,2600])
  shoot(g,3600)
  settle(g,p,store)
  assert.deepEqual([g.shots,g.reload,writes],[3,0,1])
})

test('凝时只减慢巡逻，关卡、开镜与道具时间正常流逝',()=>{
  const g=start(1,0)
  const patrol=g.targets.find(t=>t.radius)
  const ms=g.ms
  g.scope=true
  g.hint=6000
  useFocus(g)
  tick(g,1000)
  assert.equal(g.ms,ms-1000)
  assert.equal(g.hint,5000)
  assert.equal(g.zoom,2.6)
  const expected=patrol.origin+patrol.radius*Math.sin(2*Math.PI*focusRule.speed/patrol.period)
  assert.ok(Math.abs(patrol.x-expected)<1e-6)
  g.x=patrol.x
  g.y=aimY(patrol)
  shoot(g,1000)
  assert.ok(patrol.down)
})

test('暂停冻结凝时，跨帧结束位置连续，重复使用无效，重试重置',()=>{
  const g=start(1,0)
  useFocus(g)
  tick(g,1000)
  g.phase='pause'
  tick(g,11000)
  g.phase='play'
  useFocus(g)
  assert.equal(g.focus,focusRule.duration-1000)
  tick(g,10000+focusRule.duration+500)
  assert.equal(g.patrolMs,focusRule.duration*focusRule.speed+500)
  assert.equal(g.focus,0)
  useFocus(g)
  assert.equal(g.focus,0)
  const retry=start(1,0)
  useFocus(retry)
  assert.equal(retry.focus,focusRule.duration)
})

test('无巡逻或暂停时无法使用，凝时不能延长截止时间',()=>{
  const g=start(0,0)
  useFocus(g)
  assert.equal(g.focus,0)
  const late=start(1,0)
  late.phase='pause'
  useFocus(late)
  assert.equal(late.focus,0)
  late.phase='play'
  tick(late,late.ms-100)
  useFocus(late)
  tick(late,late.last+100)
  assert.equal(late.phase,'lose')
})

test('超时前的非末击与空枪反馈均能正常结束，失败后不能补射',()=>{
  for(const hit of [true,false]){
    const g=start(0,0)
    const deadline=g.ms
    g.scope=true
    if(hit){
      g.x=g.targets[0].x
      g.y=g.targets[0].y
    }
    shoot(g,deadline-20)
    assert.equal(g.hits,Number(hit))
    tick(g,deadline)
    assert.equal(g.phase,'lose')
    assert.ok(g.flash>0)
    tick(g,deadline+1000)
    assert.equal(g.flash,0)
    shoot(g,deadline+1100)
    assert.deepEqual([g.phase,g.ms,g.shots],['lose',0,1])
  }
})
