import {levels} from './model.js'

const key='city-sniper.v1'
export function loadProgress(store){
  const fresh={version:1,unlocked:0,coins:0,best:levels.map(()=>0)}
  try{
    const p=JSON.parse(store.read(key)||'null')
    if(p&&p.version===1&&Number.isInteger(p.unlocked)&&levels[p.unlocked]&&
      Number.isSafeInteger(p.coins)&&p.coins>=0&&Array.isArray(p.best)&&p.best.length<=levels.length&&
      p.unlocked<p.best.length&&p.best.every(s=>Number.isInteger(s)&&s>=0&&s<=3)){
      if(p.best.length<levels.length){
        if(p.best.every(s=>s>0))p.unlocked=p.best.length
        p.best.push(...fresh.best.slice(p.best.length))
      }
      if(!Number.isInteger(p.current)||p.current<0||p.current>p.unlocked)delete p.current
      return p
    }
  }catch{ /* 存储不可用时仍可玩 */ }
  return fresh
}

export function remember(p,index,store){
  if(index===p.unlocked)delete p.current
  else p.current=index
  try{store.write(key,JSON.stringify(p));return true}
  catch{return false}
}

export function settle(g,p,store){
  if(g.phase!=='win'||g.result)return
  const level=levels[g.index]
  const stars=1+Number(level.seconds+(g.revived?60:0)-g.ms/1000<=level.par)+Number(g.hits/g.shots>=level.accuracy)
  const coins=level.reward+stars*25
  g.result={stars,coins}
  p.best[g.index]=Math.max(stars,p.best[g.index])
  p.coins+=coins
  p.unlocked=Math.max(p.unlocked,Math.min(levels.length-1,g.index+1))
  if(!remember(p,Math.min(levels.length-1,g.index+1),store))g.result.unsaved=true
}
