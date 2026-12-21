// 抖音和微信采用类似的实例事件接口。其余广告商可独立实现 services.js 的三个方法。
export function createAds(platform,sdk,ids={},now=Date.now){
  const douyin=platform==='douyin'
  let pending,disposed=false
  let nextInterstitial=now()+30000
  let attempts=[]
  function show(kind){
    const video=kind==='rewarded'
    const create=sdk?.[video?'createRewardedVideoAd':'createInterstitialAd']
    const unit=typeof ids[kind]==='string'?ids[kind].trim():''
    if(disposed||!unit||typeof create!=='function')return Promise.resolve('disabled')
    if(pending)return Promise.resolve('busy')
    if(douyin){
      attempts=attempts.filter(time=>now()-time<60000)
      if(video?attempts.length>=5:now()<nextInterstitial)return Promise.resolve('limited')
      if(video)attempts.push(now())
    }
    return new Promise(resolve=>{
      let ad,showing=false,shown=false,completed=false
      const timeout=setTimeout(cancel,15000)
      function finish(status){
        if(pending!==cancel)return
        clearTimeout(timeout)
        pending=null
        if(douyin&&showing)nextInterstitial=now()+60000
        resolve(status)
        ad?.offClose?.(close)
        ad?.offError?.(cancel)
        ad?.destroy?.()
      }
      function cancel(){finish('failed')}
      function close(event){
        if(!showing)return cancel()
        if(!video)return finish('closed')
        if(event?.isEnded!==true)return finish('cancelled')
        completed=true
        if(shown)finish('rewarded')
      }
      pending=cancel
      async function play(){
        ad=create.call(sdk,{adUnitId:unit})
        ad.onError(cancel)
        ad.onClose(close)
        if(douyin)await ad.load()
        if(pending!==cancel)return
        showing=true
        await ad.show()
        shown=true
        clearTimeout(timeout)
        if(completed)finish('rewarded')
      }
      play().catch(cancel)
    })
  }
  return {rewarded:()=>show('rewarded'),interstitial:()=>show('interstitial'),
    dispose(){disposed=true;pending?.()}}
}
