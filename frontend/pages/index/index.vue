<template>
  <view class="stage">
    <!-- #ifdef H5 -->
    <view v-if="!error" id="street" class="screen" />
    <!-- #endif -->
    <!-- #ifdef MP-TOUTIAO || MP-WEIXIN -->
    <canvas v-if="!error" id="street" type="2d" class="screen" :style="size"
      @touchstart="down" @touchmove.stop.prevent="move" @touchend="up" @touchcancel="cancel" />
    <!-- #endif -->
    <text v-if="error">{{error}}</text>
    <!-- #ifndef H5 -->
    <!-- #ifndef MP-WEIXIN -->
    <!-- #ifndef MP-TOUTIAO -->
    <text>此平台尚未适配画布</text>
    <!-- #endif -->
    <!-- #endif -->
    <!-- #endif -->
  </view>
</template>
<script>
// #ifdef H5
import {attach} from '../../platform/web.js'
// #endif
// #ifdef MP-TOUTIAO || MP-WEIXIN
import {attachMini} from '../../platform/mini.js'
// #endif
export default {
  data(){return {size:'',error:''}},
  onReady(){
    // #ifdef H5
    const host=document.getElementById('street')
    if(!host){this.error='画布初始化失败';return}
    const canvas=document.createElement('canvas')
    canvas.style.cssText='width:100%;height:100%;display:block'
    host.appendChild(canvas)
    try{this.game=attach(canvas)}
    catch(error){canvas.remove();this.error=error.message}
    // #endif
    // #ifdef MP-TOUTIAO
    this.game=attachMini(this,'douyin',tt)
    // #endif
    // #ifdef MP-WEIXIN
    this.game=attachMini(this,'weixin',wx)
    // #endif
    if(this.background)this.game?.hide()
  },
  onHide(){this.background=true;if(this.game)this.game.hide()},
  onShow(){this.background=false;if(this.game)this.game.show()},
  onUnload(){if(this.game)this.game.destroy()},
  methods:{
    down(e){this.game?.down(e)},
    move(e){this.game?.move(e)},
    up(e){this.game?.up(e)},
    cancel(){if(this.game)this.game.cancel()}
  }
}
</script>
<style>
.stage{height:100vh;display:flex;align-items:center;justify-content:center;color:white}
.screen{width:min(100vw,60vh,480px);height:min(100vh,220vw,1056px);touch-action:none}
</style>
