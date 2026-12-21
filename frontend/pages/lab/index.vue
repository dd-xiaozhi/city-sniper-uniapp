<template>
  <view class="stage">
    <view v-if="error" class="error">
      <text>{{error}}</text>
      <button @tap="fallback">打开原版</button>
    </view>
    <!-- #ifdef H5 -->
    <view v-else id="lab" class="screen" />
    <!-- #endif -->
    <!-- #ifdef MP-TOUTIAO -->
    <view v-else class="screen" :style="size">
      <canvas id="city" type="webgl" class="layer" :style="size" />
      <canvas id="street" type="2d" class="layer hud" :style="size"
        @touchstart="down" @touchmove.stop.prevent="move" @touchend="up" @touchcancel="cancel" />
    </view>
    <!-- #endif -->
    <!-- #ifndef H5 -->
    <!-- #ifndef MP-TOUTIAO -->
    <button @tap="fallback">此平台暂未适配试验场，打开原版</button>
    <!-- #endif -->
    <!-- #endif -->
  </view>
</template>
<script>
import {createStage} from '../../game3d/stage.js'
// #ifdef H5
import {attach} from '../../platform/web.js'
// #endif
// #ifdef MP-TOUTIAO
import {attachMini} from '../../platform/mini.js'
// #endif
export default {
  data(){return {size:'',error:''}},
  onReady(){
    // #ifdef H5
    const host=document.getElementById('lab')
    const layer=()=>{
      const canvas=document.createElement('canvas')
      canvas.style.cssText='position:absolute;inset:0;width:100%;height:100%'
      host.appendChild(canvas)
      return canvas
    }
    try{
      const stage=createStage(layer())
      this.game=attach(layer(),stage)
    }catch(error){this.error=error.message}
    // #endif
    // #ifdef MP-TOUTIAO
    this.game=attachMini(this,'douyin',tt,createStage)
    // #endif
    if(this.background)this.game?.hide()
  },
  onHide(){this.background=true;this.game?.hide()},
  onShow(){this.background=false;this.game?.show()},
  onUnload(){this.game?.destroy()},
  methods:{
    fallback(){uni.reLaunch({url:'/pages/index/index'})},
    down(e){this.game?.down(e)},
    move(e){this.game?.move(e)},
    up(e){this.game?.up(e)},
    cancel(){this.game?.cancel()}
  }
}
</script>
<style>
.stage{height:100vh;display:flex;align-items:center;justify-content:center;color:white}
.screen{position:relative;width:min(100vw,60vh,480px);height:min(100vh,220vw,1056px)}
.layer{position:absolute;left:0;top:0}
.hud{z-index:1}
.error{padding:20px}
</style>
