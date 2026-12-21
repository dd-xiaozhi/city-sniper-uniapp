import {createSound} from './audio.js'
import {mount} from '../game/controller.js'
import {platformAds} from './services.js'

export function attachMini(page,platform,sdk,createStage){
  let game,box,closed=false,hidden=false
  // 抖音播放器不能直接读取包内路径。仅在首次播放该音效时复制到小程序私有目录。
  const sounds=new Map()
  function audioSource(src){
    if(platform!=='douyin'||!sdk.getFileSystemManager||!sdk.getEnvInfoSync)return src
    if(!sounds.has(src)){
      const fs=sdk.getFileSystemManager()
      const dest=sdk.getEnvInfoSync().common.USER_DATA_PATH+'/city-sniper-'+src.split('/').pop()
      fs.writeFileSync(dest,fs.readFileSync(src.slice(1)))
      sounds.set(src,dest)
    }
    return sounds.get(src)
  }
  const info=sdk.getSystemInfoSync()
  const h=Number(info.windowHeight),w=Math.min(info.windowWidth,h*0.6)
  page.size='width:'+w+'px;height:'+h+'px'
  const safe=info.safeArea||{}
  const menu=sdk.getMenuButtonBoundingClientRect && sdk.getMenuButtonBoundingClientRect()
  const insets={
    // 抖音默认导航栏在画布之外，避免重复预留胶囊高度。
    top:platform==='douyin'?0:menu?.bottom || (info.statusBarHeight||safe.top||0)+44,
    bottom:info.safeAreaInsets?.bottom ?? Math.max(0,(info.screenHeight||h)-(safe.bottom||info.screenHeight||h))
  }
  page.$nextTick(()=>{
    if(closed)return
    const query=sdk.createSelectorQuery()
    query.select('#street').fields({node:true,size:true,rect:true})
    if(createStage)query.select('#city').fields({node:true})
    query.exec(res=>{
      if(closed)return
      box=res&&res[0]
      if(!box?.node||!box.width||!box.height){
        page.error='画布不可用，请检查客户端是否支持 Canvas 2D'
        return
      }
      let stage
      if(createStage){
        try{
          if(!res[1]?.node)throw Error('未获取到 WebGL 画布')
          stage=createStage(res[1].node)
        }catch(error){
          page.error=error.message
          return
        }
      }
      const prefix=stage?'webgl.':''
      const createBuffer=platform==='douyin'&&!stage&&sdk.createOffscreenCanvas
        ?()=>sdk.createOffscreenCanvas():null
      game=mount(box.node,box.width,box.height,info.pixelRatio||1,insets,platformAds(platform,sdk),{
        read:key=>sdk.getStorageSync(prefix+key),write:(key,value)=>sdk.setStorageSync(prefix+key,value)
      },stage,sdk.createInnerAudioContext?createSound(()=>sdk.createInnerAudioContext(),audioSource):null,createBuffer)
      if(!game){page.error='无法创建 Canvas 2D 画布';return}
      if(hidden)game.hide()
    })
  })
  function input(method,t){
    if(!game||!t||hidden||closed)return
    // CanvasTouch 已经相对画布定位，普通触摸事件才需要扣除页面偏移。
    const x=t.x ?? (t.clientX-box.left)
    const y=t.y ?? (t.clientY-box.top)
    if(Number.isFinite(x)&&Number.isFinite(y))game[method](x,y)
  }
  return {
    down(e){if(e.touches.length===1)input('down',e.touches[0]);else game?.cancel()},
    move(e){if(e.touches.length===1)input('move',e.touches[0])},
    up(e){input('up',e.changedTouches[0])},
    cancel(){game?.cancel()},
    hide(){hidden=true;game?.hide()},
    show(){hidden=false;game?.show()},
    destroy(){closed=true;game?.destroy();game=null}
  }
}
