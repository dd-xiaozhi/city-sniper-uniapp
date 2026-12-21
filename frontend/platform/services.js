import {adConfig} from './config.js'
import {createAds} from './ads.js'

// 不支持广告的平台也返回相同接口，宿主无需伪造 SDK。
const providers={
  douyin:(sdk,ids)=>createAds('douyin',sdk,ids),
  weixin:(sdk,ids)=>createAds('weixin',sdk,ids)
}
const disabled=()=>Promise.resolve('disabled')
export function platformAds(name,sdk){
  const cfg=adConfig[name]
  if(!cfg?.enabled||!providers[name])return {rewarded:disabled,interstitial:disabled,dispose(){}}
  return providers[name](sdk,cfg)
}
