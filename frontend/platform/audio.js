// 音乐、枪机、叫声和落地声分轨。浏览器拒绝自动播放时，首次手势重试。
export function createSound(createPlayer,resolveSource=src=>src){
  const tracks=new Map()
  let musicOn=false
  function play(src,channel='animal'){
    if(!src)return
    const bg=channel==='music'
    try{
      let player=tracks.get(channel)
      if(!player){
        player=createPlayer()
        tracks.set(channel,player)
        player.onError?.(()=>{if(bg)musicOn=false})
        player.loop=bg
        player.volume=bg?.28:channel==='gun'?.73:1
      }
      const path=resolveSource(src)
      if(player.stop)player.stop()
      else player.pause?.()
      player.src=path
      if(bg)musicOn=true
      player.play()?.catch(()=>{if(bg)musicOn=false})
    }catch{if(bg)musicOn=false}
  }
  function stop(){
    musicOn=false
    for(const player of tracks.values()){
      try{
        if(player.stop)player.stop()
        else player.pause?.()
      }catch{ /* 已释放 */ }
    }
  }
  return {
    play,stop,
    music(){if(!musicOn)play('/static/sfx/street.mp3','music')},
    destroy(){
      stop()
      for(const player of tracks.values())player.destroy?.()
      tracks.clear()
    }
  }
}
