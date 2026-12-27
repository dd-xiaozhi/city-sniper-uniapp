export function platformAds(platform,sdk){
  return createAds(platform,sdk,globalThis.__citySniperAdUnits?.[platform])
}

export function createAds(platform,sdk,ids={},now=Date.now){
  const douyin=platform==='BYTEDANCE_MINI_GAME'
  let pending,disposed=false,destroying=false
  let nextInterstitial=now()+30000
  let attempts=[]
  function show(kind){
    const video=kind==='rewarded'
    const unit=typeof ids[kind]==='string'?ids[kind].trim():''
    if(disposed||!unit||(!douyin&&platform!=='WECHAT_GAME'))return Promise.resolve('disabled')
    const create=sdk?.[video?'createRewardedVideoAd':'createInterstitialAd']
    if(typeof create!=='function')return Promise.resolve('disabled')
    if(pending||destroying)return Promise.resolve('busy')
    if(douyin){
      attempts=attempts.filter(time=>now()-time<60000)
      if(video?attempts.length>=5:now()<nextInterstitial)return Promise.resolve('limited')
      if(video)attempts.push(now())
    }
    return new Promise(resolve=>{
      let ad,showing=false,close,error,loaded
      let timeout=setTimeout(cancel,15000)
      async function cleanup(method,...args){
        // 解绑或销毁可能抛错或返回被拒绝的 Promise，不能中断其他清理。
        try{
          const result=ad?.[method]?.(...args)
          if(result?.then)await result
        }catch{}finally{
          if(method==='destroy')destroying=false
        }
      }
      function finish(status){
        if(pending!==cancel)return
        clearTimeout(timeout)
        pending=null
        if(douyin&&showing)nextInterstitial=now()+60000
        destroying=true
        detach()
        cleanup('destroy')
        resolve(status)
      }
      function cancel(){finish('failed')}
      function detach(){
        if(loaded)cleanup('offLoad',loaded)
        const oldClose=close,oldError=error
        close=error=null
        if(oldClose)cleanup('offClose',oldClose)
        if(oldError)cleanup('offError',oldError)
      }
      async function play(retry=false){
        if(!retry)ad=create.call(sdk,video&&!douyin?{adUnitId:unit,disableFallbackSharePage:true}:{adUnitId:unit})
        const canRetry=!douyin&&!retry&&typeof ad.load==='function'
        let shown=false,completed=false,showError
        function onClose(event){
          if(pending!==cancel||close!==onClose||completed)return
          if(!showing)return cancel()
          if(video&&event?.isEnded!==true)return finish('cancelled')
          if(video&&douyin&&event.count!==undefined&&!(Number.isInteger(event.count)&&event.count>0))return finish('cancelled')
          completed=true
          if(shown)finish(video?'rewarded':'closed')
        }
        function onError(err){
          if(pending!==cancel||error!==onError)return
          if(douyin&&!video&&err?.errCode===2002)nextInterstitial=now()+30000
          // 微信自动拉取失败可能同时触发 onError 和 show 拒绝，只让后者发起重试。
          if(canRetry&&showing&&!shown)showError=err||{}
          else cancel()
        }
        close=onClose
        error=onError
        ad.onError(error)
        if(pending!==cancel)return
        ad.onClose(close)
        if(pending!==cancel)return
        // 抖音插屏在创建后自动加载，重复调用 load 会导致部分宿主拒绝。
        if(douyin&&!video&&ad.onLoad){
          await new Promise(resolve=>{
            loaded=resolve
            ad.onLoad(loaded)
          })
        }else if((douyin&&video)||retry)await ad.load()
        if(pending!==cancel)return
        showing=true
        try{
          const result=ad.show()
          if(typeof result?.then!=='function')return cancel()
          await result
        }catch(err){
          if(pending!==cancel||!canRetry||completed)return cancel()
          if(!video&&[2001,2002,2003,2005].includes(err?.errCode??showError?.errCode))return cancel()
          showing=false
          detach()
          if(pending===cancel)return play(true)
          return
        }
        if(pending!==cancel)return
        if(showError)return cancel()
        shown=true
        clearTimeout(timeout)
        if(completed)finish(video?'rewarded':'closed')
        else timeout=setTimeout(cancel,120000)
      }
      pending=cancel
      play().catch(cancel)
    })
  }
  return {rewarded:()=>show('rewarded'),interstitial:()=>show('interstitial'),
    dispose(){disposed=true;pending?.()}}
}
