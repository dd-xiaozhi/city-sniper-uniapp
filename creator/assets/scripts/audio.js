// 音乐、枪机、叫声和落地声分轨。浏览器拒绝自动播放时，首次手势重试。
export function createSound(createPlayer,resolveSource=src=>src){
  const tracks=new Map()
  let music,gun
  function play(src,channel='animal'){
    if(!src)return
    if(channel==='gun')gun=null
    const bg=channel==='music'
    try{
      let player=tracks.get(channel)
      if(bg)music=null
      if(player?.stop)player.stop()
      else player?.pause?.()
      const path=resolveSource(src)
      if(!path)return false
      if(!player){
        player=createPlayer()
        tracks.set(channel,player)
        player.onError?.(()=>{if(bg)music=null})
        player.loop=bg
        player.volume=bg?.28:channel==='gun'?.73:1
      }
      player.clip=path
      // 同一首重试时，旧的播放拒绝也不能清掉新请求。
      const attempt=bg?{src}:null
      if(bg)music=attempt
      player.play()?.catch(()=>{if(bg&&music===attempt)music=null})
      if(channel==='gun')gun=player
    }catch{if(bg)music=null}
  }
  function stop(keepGun=false){
    music=null
    const pending=keepGun?gun:null
    gun=null
    for(const player of tracks.values()){
      try{
        if(player===pending&&player.pause){
          player.pause()
          // 只续播已开始的片段，避免重新触发枪口瞬态。
          if(player.currentTime>0&&player.currentTime<player.duration)gun=player
        }else if(player.stop)player.stop()
        else player.pause?.()
      }catch{ /* 已释放 */ }
    }
  }
  return {
    play,stop,
    resumeGun(){
      try{gun?.play()?.catch(()=>{})}catch{ /* 音频不可用 */ }
    },
    music(index){
      if(!Number.isInteger(index)||index<0||index>=10)return
      const src='/static/sfx/bgm'+String(index+1).padStart(2,'0')+'.mp3'
      if(music?.src!==src)return play(src,'music')
    },
    destroy(){
      stop()
      for(const player of tracks.values())player.destroy?.()
      tracks.clear()
    }
  }
}
