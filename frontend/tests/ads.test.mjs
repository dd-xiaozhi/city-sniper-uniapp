import test from 'node:test'
import assert from 'node:assert/strict'
import {createAds,platformAds} from './mini-modules.mjs'

// 只在本测试进程中产生事件。无平台网络、账号、实际发奖或存档。
function fixture(failure){
  const calls=[]
  let close,error,ms=0
  function create({adUnitId}){
    calls.push(adUnitId)
    return {
      onError(fn){error=fn},onClose(fn){close=fn},
      async load(){calls.push('load');if(failure==='load')throw Error('load')},
      async show(){calls.push('show');if(failure==='show')throw Error('show')},
      offClose(){calls.push('offClose')},offError(){calls.push('offError')},destroy(){calls.push('destroy')}
    }
  }
  const sdk={createRewardedVideoAd:create,createInterstitialAd:create}
  const ads=createAds('douyin',sdk,{rewarded:'unit-video',interstitial:'unit-interstitial'},()=>ms)
  return {calls,sdk,ads,advance:n=>ms+=n,close:e=>close(e),error:()=>error()}
}
const flush=()=>new Promise(resolve=>setImmediate(resolve))
test('正式配置关闭时不会调用抖音 SDK，未知平台默认禁用',async()=>{
  const f=fixture()
  for(const name of ['douyin','h5','unknown']){
    const disabled=platformAds(name,f.sdk)
    assert.equal(await disabled.rewarded(),'disabled')
    assert.equal(await disabled.interstitial(),'disabled')
  }
  assert.deepEqual(f.calls,[])
})
test('抖音模拟事件：成功加载和展示，完整关闭仅结算一次，插屏不奖励',async()=>{
  const f=fixture()
  assert.equal(await f.ads.interstitial(),'limited')
  const p=f.ads.rewarded()
  await flush()
  assert.deepEqual(f.calls,['unit-video','load','show'])
  assert.equal(await f.ads.rewarded(),'busy')
  f.close({isEnded:true})
  f.close({isEnded:true})
  assert.equal(await p,'rewarded')
  assert.deepEqual(f.calls.slice(3),['offClose','offError','destroy'])
  f.advance(45000)
  assert.equal(await f.ads.interstitial(),'limited')
  f.advance(15000)
  const ad=f.ads.interstitial()
  await flush()
  f.close({isEnded:true})
  assert.equal(await ad,'closed')
})
test('抖音模拟事件：缺少结果、提前退出、加载或播放失败、销毁均不得奖励',async()=>{
  for(const event of [undefined,{}, {isEnded:false},{isEnded:1}]){
    const f=fixture(),p=f.ads.rewarded()
    await flush()
    f.close(event)
    f.close({isEnded:true})
    assert.equal(await p,'cancelled')
  }
  for(const failure of ['load','show']){
    assert.equal(await fixture(failure).ads.rewarded(),'failed')
  }
  for(const action of ['error','dispose','premature']){
    const f=fixture(),p=f.ads.rewarded()
    if(action==='error')f.error()
    if(action==='dispose')f.ads.dispose()
    f.close({isEnded:true})
    assert.equal(await p,'failed')
    assert.ok(!f.calls.includes('show'))
  }
})
