import test from 'node:test'
import assert from 'node:assert/strict'
import {start,tick,useFocus,shoot,focusRule} from '../game/model.js'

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
  g.y=patrol.y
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
