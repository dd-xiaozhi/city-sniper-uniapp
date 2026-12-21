import {levels} from '../../frontend/game/model.js'
import {loadProgress,settle} from '../../frontend/game/progress.js'

// 单进程演示。每个玩家的进度与结算回执在同一个同步操作中更新。
export function createMemoryService(){
  const players=new Map()

  function progress(player){
    const saved=players.get(player)?.progress
    return saved?structuredClone(saved):loadProgress({read:()=>null})
  }

  // 只供可信的对局验证器调用，不映射到 HTTP 请求。
  function settleVerifiedWin({player,roundId,index,elapsedMs,shots}){
    const level=levels[index]
    if(![player,roundId].every(id=>typeof id==='string'&&id.trim())||
      !Number.isInteger(index)||!level||!Number.isInteger(elapsedMs)||
      elapsedMs<0||elapsedMs>=level.seconds*1000||
      !Number.isSafeInteger(shots)||shots<level.targets.length)throw Error('invalid win')
    const p=progress(player)
    if(index>p.unlocked)throw Error('level locked')
    const receipts=players.get(player)?.receipts??new Map()
    const previous=receipts.get(roundId)
    if(previous){
      if(previous.index!==index||previous.elapsedMs!==elapsedMs||previous.shots!==shots)
        throw Error('round conflict')
      return previous
    }
    const game={phase:'win',index,ms:level.seconds*1000-elapsedMs,hits:level.targets.length,shots}
    settle(game,p,{write(){}})
    const receipt=Object.freeze({roundId,index,elapsedMs,shots,...game.result})
    receipts.set(roundId,receipt)
    players.set(player,{progress:p,receipts})
    return receipt
  }
  return {progress,settleVerifiedWin}
}
