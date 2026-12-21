// 默认跑源码。产物检查另起进程，用同一组模拟事件回归这次构建出的适配器。
const mode=process.env.TEST_DOUYIN_DIST
if(mode&&!['dev','build'].includes(mode))throw Error('未知抖音产物类型')
const path=mode?'../unpackage/dist/'+mode+'/mp-toutiao/':'../'
export const {attachMini}=await import(path+'platform/mini.js')
export const {createAds}=await import(path+'platform/ads.js')
export const {platformAds}=await import(path+'platform/services.js')
