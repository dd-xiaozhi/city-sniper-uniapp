import test from 'node:test'
import assert from 'node:assert/strict'
import {createAds,platformAds} from '../assets/scripts/ads.js'

const wx='WECHAT_GAME',tt='BYTEDANCE_MINI_GAME'
const ids={rewarded:' video ',interstitial:'screen'}
const flush=()=>new Promise(resolve=>setImmediate(resolve))

function fixture(platform,overrides={}){
  let ms=0
  const calls=[]
  const ad={
    onError(fn){this.error=fn},onClose(fn){this.close=fn},
    async load(){calls.push('load')},async show(){calls.push('show')},
    offClose(fn){calls.push(fn===this.close?'offClose':'wrong')},
    offError(fn){calls.push(fn===this.error?'offError':'wrong')},
    destroy(){calls.push('destroy')},...overrides
  }
  const sdk={
    createRewardedVideoAd(options){
      assert.equal(options.disableFallbackSharePage,platform===wx?true:undefined)
      calls.push(['video',options.adUnitId])
      return ad
    },
    createInterstitialAd({adUnitId}){calls.push(['screen',adUnitId]);return ad}
  }
  return {ad,calls,sdk,ads:createAds(platform,sdk,ids,()=>ms),advance:n=>ms+=n}
}

test('默认空配置、未知平台、空白广告位或缺少 SDK 均禁用',async()=>{
  const {sdk,calls}=fixture(wx,{show(){throw Error('禁用时不得展示')}})
  for(const ads of [platformAds(wx,sdk),platformAds(tt,sdk),platformAds('H5',sdk),
    createAds('H5',sdk,ids),createAds(wx,sdk,{rewarded:' '}),createAds(tt,undefined,ids)]){
    assert.equal(await ads.rewarded(),'disabled')
    assert.equal(await ads.interstitial(),'disabled')
  }
  assert.deepEqual(calls,[])
})

for(const platform of [wx,tt]){
  test(platform+' 完整观看仅返回一次，解绑并销毁，插屏不发奖',async()=>{
    const {ads,ad,calls,advance}=fixture(platform)
    const result=ads.rewarded()
    assert.equal(await ads.interstitial(),'busy')
    await flush()
    const steps=platform===tt?['load','show']:['show']
    assert.deepEqual(calls,[['video','video'],...steps])
    const oldClose=ad.close
    oldClose({isEnded:true})
    oldClose({isEnded:true})
    assert.equal(await result,'rewarded')
    assert.deepEqual(calls.slice(-3),['offClose','offError','destroy'])
    assert.equal(calls.length,steps.length+4)
    advance(60000)
    const screen=ads.interstitial()
    await flush()
    assert.deepEqual(calls.slice(-2),[['screen','screen'],'show'])
    oldClose({isEnded:true})
    ad.close({isEnded:true})
    assert.equal(await screen,'closed')
  })

  test(platform+' 取消、缺字段、错误和销毁后迟到的关闭均不发奖',async()=>{
    for(const event of [undefined,{}, {isEnded:false},{isEnded:1}]){
      const {ads,ad}=fixture(platform)
      const result=ads.rewarded()
      await flush()
      ad.close(event)
      ad.close({isEnded:true})
      assert.equal(await result,'cancelled')
    }
    for(const action of ['error','dispose']){
      const {ads,ad}=fixture(platform)
      const result=ads.rewarded()
      await flush()
      if(action==='error')ad.error()
      else ads.dispose()
      ad.close({isEnded:true})
      assert.equal(await result,'failed')
      ads.dispose()
      assert.equal(await ads.rewarded(),'disabled')
    }
  })

  test(platform+' 展示结果晚于完整关闭，仍须等成功，失败正常返回',async()=>{
    for(const success of [false,true]){
      const gate=Promise.withResolvers()
      const {ads,ad}=fixture(platform,{show:()=>gate.promise})
      const result=ads.rewarded()
      await flush()
      ad.close({isEnded:true})
      ad.close({isEnded:false})
      assert.equal(await ads.rewarded(),'busy')
      if(success)gate.resolve()
      else gate.reject(Error('show'))
      assert.equal(await result,success?'rewarded':'failed')
    }
  })
}

test('展示缺失成功凭据、同步报错及清理重入均不重复结算',async()=>{
  const missing=fixture(wx,{show(){this.close({isEnded:true})}})
  assert.equal(await missing.ads.rewarded(),'failed')
  const early=fixture(tt,{onError(fn){fn()}})
  assert.equal(await early.ads.rewarded(),'failed')
  assert.ok(!early.calls.includes('load'))
  const f=fixture(wx,{offClose(){this.close({isEnded:true});throw Error('off')},
    async offError(){throw Error('off')},destroy(){f.calls.push('destroy');this.error()}})
  const result=f.ads.rewarded()
  await flush()
  f.ad.close({isEnded:false})
  assert.equal(await result,'cancelled')
  assert.equal(f.calls.filter(x=>x==='destroy').length,1)
})

test('抖音异步销毁期间不重建实例，销毁失败后仍可再请求',async()=>{
  const gate=Promise.withResolvers()
  const {ads,ad}=fixture(tt,{destroy:()=>gate.promise})
  const first=ads.rewarded()
  await flush()
  ad.close({isEnded:true,count:1})
  assert.equal(await first,'rewarded')
  assert.equal(await ads.rewarded(),'busy')
  gate.reject(Error('destroy'))
  await flush()
  const second=ads.rewarded()
  await flush()
  ad.close({isEnded:false})
  assert.equal(await second,'cancelled')
})

test('创建、加载、展示及清理异常不阻断激励或插屏',async()=>{
  const fail=()=>{throw Error('sdk')}
  for(const kind of ['rewarded','interstitial']){
    const {sdk}=fixture(wx)
    sdk.createRewardedVideoAd=sdk.createInterstitialAd=fail
    assert.equal(await createAds(wx,sdk,ids)[kind](),'failed')
    for(const stage of kind==='rewarded'?['load','show']:['show']){
      const f=fixture(tt,{[stage]:async()=>fail(),offClose:fail,destroy:async()=>fail()})
      f.advance(30000)
      assert.equal(await f.ads[kind](),'failed')
      assert.ok(f.calls.includes('offError'))
    }
  }
})

test('抖音插屏等自动加载，不重复调用 load，频控错误后冷却',async()=>{
  let ready
  const {ads,ad,calls,advance}=fixture(tt,{
    onLoad(fn){ready=fn},offLoad(fn){assert.equal(fn,ready)},
    async load(){throw Error('重复加载')}
  })
  advance(30000)
  const first=ads.interstitial()
  ad.error({errCode:2002})
  assert.equal(await first,'failed')
  assert.equal(await ads.interstitial(),'limited')
  advance(60000)
  const next=ads.interstitial()
  assert(!calls.includes('show'))
  ready()
  await flush()
  assert(calls.includes('show'))
  ad.close()
  assert.equal(await next,'closed')
})

test('平台只使用自己的广告位，分享回调不能代替完整观看',async t=>{
  const {sdk,ad,calls}=fixture(tt)
  globalThis.__citySniperAdUnits={[tt]:{rewarded:'tt-test-unit'}}
  t.after(()=>delete globalThis.__citySniperAdUnits)
  assert.equal(await platformAds(wx,sdk).rewarded(),'disabled')
  const result=platformAds(tt,sdk).rewarded()
  await flush()
  assert.deepEqual(calls[0],['video','tt-test-unit'])
  ad.close({count:1})
  assert.equal(await result,'cancelled')
})

test('抖音首屏 30 秒、展示后 60 秒、滚动一分钟五次激励',async()=>{
  const {ads,ad,advance}=fixture(tt)
  advance(29999)
  assert.equal(await ads.interstitial(),'limited')
  advance(1)
  const screen=ads.interstitial()
  await flush()
  ad.close()
  assert.equal(await screen,'closed')
  for(let n=0;n<5;n++){
    const result=ads.rewarded()
    await flush()
    ad.close({isEnded:false})
    assert.equal(await result,'cancelled')
  }
  advance(59999)
  assert.equal(await ads.rewarded(),'limited')
  assert.equal(await ads.interstitial(),'limited')
  advance(1)
  const next=ads.interstitial()
  await flush()
  ad.close()
  assert.equal(await next,'closed')
  const video=ads.rewarded()
  await flush()
  ad.close({isEnded:true,count:0})
  assert.equal(await video,'cancelled')
})

test('展示前 15 秒超时或提前关闭，加载完成后不再展示',async t=>{
  t.mock.timers.enable({apis:['setTimeout']})
  for(const early of [true,false]){
    const gate=Promise.withResolvers()
    const {ads,ad,calls}=fixture(tt,{load:()=>gate.promise})
    const result=ads.rewarded()
    if(early)ad.close({isEnded:true})
    else t.mock.timers.tick(15000)
    assert.equal(await result,'failed')
    gate.resolve()
    await flush()
    assert.ok(!calls.includes('show'))
  }
})

for(const platform of [wx,tt]){
  test(platform+' 展示后另计 120 秒，缺失关闭时释放请求，过期事件不影响下一次',async t=>{
    t.mock.timers.enable({apis:['setTimeout']})
    for(const kind of ['rewarded','interstitial']){
      const {ads,ad,calls,advance}=fixture(platform)
      advance(30000)
      const gate=Promise.withResolvers()
      const show=ad.show
      ad.show=()=>gate.promise
      const result=ads[kind]()
      await flush()
      t.mock.timers.tick(14999)
      gate.resolve()
      await flush()
      const staleClose=ad.close,staleError=ad.error
      t.mock.timers.tick(119999)
      assert.equal(await ads.rewarded(),'busy')
      t.mock.timers.tick(1)
      assert.equal(await Promise.race([result,flush()]),'failed')
      assert.deepEqual(calls.slice(-3),['offClose','offError','destroy'])
      ad.show=show
      const next=ads.rewarded()
      await flush()
      staleClose({isEnded:true})
      staleError()
      ad.close({isEnded:false})
      assert.equal(await next,'cancelled')
      t.mock.timers.tick(120000)
      assert.equal(calls.filter(v=>v==='destroy').length,2)
    }
  })
}

test('微信首次展示拒绝可加载一次，旧监听不为重试发奖，插屏仅关闭',async()=>{
  for(const kind of ['rewarded','interstitial']){
    let oldClose
    const {ad,ads,calls}=fixture(wx,{async show(){
      calls.push('show')
      if(!oldClose){
        oldClose=this.close
        this.error(Error('load'))
        throw Error('show')
      }
    }})
    const result=ads[kind]()
    await flush()
    assert.deepEqual(calls.filter(c=>c==='load'||c==='show'),['show','load','show'])
    oldClose({isEnded:true})
    assert.equal(await ads.rewarded(),'busy')
    ad.close({isEnded:true})
    ad.close({isEnded:true})
    assert.equal(await result,kind==='rewarded'?'rewarded':'closed')
    assert.equal(calls.filter(c=>c==='destroy').length,1)
  }
})

test('微信早到完整关闭后展示失败不重试，重试加载或展示失败均不发奖',async()=>{
  for(const failure of ['early','load','retry','retryClose','limit']){
    let shows=0,loads=0
    const {ads}=fixture(wx,{
      async load(){loads++;if(failure==='load')throw Error('load')},
      async show(){
        shows++
        if(failure==='early'||failure==='retryClose'&&shows===2)this.close({isEnded:true})
        throw Object.assign(Error('show'),{errCode:failure==='limit'?2002:1004})
      }
    })
    assert.equal(await (failure==='limit'?ads.interstitial():ads.rewarded()),'failed')
    assert.equal(shows,failure.startsWith('retry')?2:1)
    assert.equal(loads,failure==='early'||failure==='limit'?0:1)
  }
})

test('微信重新加载期间超时或销毁，迟到的加载成功不能再展示',async t=>{
  t.mock.timers.enable({apis:['setTimeout']})
  for(const dispose of [true,false]){
    const gate=Promise.withResolvers()
    const {ad,ads,calls}=fixture(wx,{
      async show(){calls.push('show');throw Error('show')},
      load(){calls.push('load');return gate.promise}
    })
    const result=ads.rewarded()
    await flush()
    assert.deepEqual(calls.filter(c=>c==='load'||c==='show'),['show','load'])
    if(dispose)ads.dispose()
    t.mock.timers.tick(15000)
    assert.equal(await result,'failed')
    gate.resolve()
    await flush()
    ad.close({isEnded:true})
    assert.equal(calls.filter(c=>c==='show').length,1)
    assert.equal(calls.filter(c=>c==='destroy').length,1)
  }
})

test('微信展示超时后成功或拒绝均不重试，不影响新请求',async t=>{
  t.mock.timers.enable({apis:['setTimeout']})
  for(const rejected of [true,false]){
    const gate=Promise.withResolvers()
    const {ad,ads,calls}=fixture(wx,{show:()=>gate.promise})
    const first=ads.rewarded()
    const stale=ad.close
    t.mock.timers.tick(15000)
    assert.equal(await first,'failed')
    ad.show=async()=>{}
    const next=ads.rewarded()
    if(rejected)gate.reject(Error('late'))
    else gate.resolve()
    await flush()
    stale({isEnded:true})
    assert.equal(await ads.rewarded(),'busy')
    ad.close({isEnded:false})
    assert.equal(await next,'cancelled')
    assert.ok(!calls.includes('load'))
  }
})

test('微信重试解绑时重入旧回调，不影响本次新展示',async()=>{
  let shows=0
  const {ad,ads,calls}=fixture(wx,{
    async show(){if(++shows===1)throw Error('load')},
    offClose(fn){fn({isEnded:true})},
    offError(fn){fn()}
  })
  const result=ads.rewarded()
  await flush()
  assert.equal(shows,2)
  ad.close({isEnded:false})
  assert.equal(await result,'cancelled')
  assert.equal(calls.filter(c=>c==='destroy').length,1)
})
