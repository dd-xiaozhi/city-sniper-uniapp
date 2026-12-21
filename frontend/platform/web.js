import {createSound} from './audio.js'
import {mount} from '../game/controller.js'
import {platformAds} from './services.js'

export function attach(canvas,stage){
  let box=canvas.getBoundingClientRect()
  const prefix=stage?'webgl.':''
  const game=mount(canvas,box.width,box.height,window.devicePixelRatio,{top:0,bottom:0},platformAds('h5'),{
    read:key=>localStorage.getItem(prefix+key),write:(key,value)=>localStorage.setItem(prefix+key,value)
  },stage,createSound(()=>new Audio()))
  if(!game)throw Error('无法创建 Canvas 2D 画布')
  function bind(method){
    return event=>{
      if(!event.isPrimary)return
      if(method==='down')canvas.setPointerCapture(event.pointerId)
      const r=canvas.getBoundingClientRect()
      game[method]((event.clientX-r.left)*box.width/r.width,(event.clientY-r.top)*box.height/r.height)
    }
  }
  canvas.style.touchAction='none'
  canvas.onpointerdown=bind('down')
  canvas.onpointermove=bind('move')
  canvas.onpointerup=bind('up')
  canvas.onpointercancel=game.cancel
  const visibility=()=>document.hidden?game.hide():game.show()
  document.addEventListener('visibilitychange',visibility)
  function resize(){
    box=canvas.getBoundingClientRect()
    game.resize(box.width,box.height)
  }
  window.addEventListener('resize',resize)
  return {...game,destroy(){
    window.removeEventListener('resize',resize)
    document.removeEventListener('visibilitychange',visibility)
    canvas.onpointerdown=canvas.onpointermove=canvas.onpointerup=canvas.onpointercancel=null
    game.destroy()
  }}
}
