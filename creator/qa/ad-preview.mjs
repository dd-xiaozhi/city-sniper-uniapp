import {cpSync,lstatSync,mkdirSync,mkdtempSync,readFileSync,readdirSync,writeFileSync} from 'node:fs'
import {join,relative,resolve} from 'node:path'
import {fileURLToPath} from 'node:url'
import {check} from './mini-package.mjs'

const creator=fileURLToPath(new URL('../',import.meta.url))
const output=join(creator,'../output/r03/ad-preview')

function unit(env,name,optional=false){
  const id=(env[name]??'').trim()
  if(!id&&optional)return ''
  if(!/^[A-Za-z0-9][A-Za-z0-9_-]{2,127}$/.test(id)||/^(?:(?:wx|tt)[a-f0-9]{16,32}|[a-f0-9]{32,64}|undefined|null)$/i.test(id))
    throw Error(name+' 缺失或格式无效')
  return id
}

export function preview(platform,env,source){
  const wx=platform==='wechatgame'
  if(!wx&&platform!=='bytedance-mini-game')throw Error('目标必须为 wechatgame 或 bytedance-mini-game')
  const prefix=wx?'WX':'TT'
  const units={[wx?'WECHAT_GAME':'BYTEDANCE_MINI_GAME']:{
    rewarded:unit(env,prefix+'_REWARDED_AD_UNIT_ID'),
    interstitial:unit(env,prefix+'_INTERSTITIAL_AD_UNIT_ID',true)
  }}
  const root=source??join(creator,'build',platform)
  if(lstatSync(root).isSymbolicLink()||readdirSync(root,{recursive:true,withFileTypes:true}).some(f=>f.isSymbolicLink()))
    throw Error('构建包不能包含链接')
  check(root,platform)
  mkdirSync(output,{recursive:true})
  const copy=mkdtempSync(join(output,platform+'-'))
  cpSync(root,copy,{recursive:true,force:false,errorOnExist:true})
  const entry=join(copy,'game.js')
  const header='globalThis.__citySniperAdUnits='+JSON.stringify(units)+';\n'
  writeFileSync(entry,Buffer.concat([Buffer.from(header),readFileSync(entry)]))
  check(copy,platform)
  return copy
}

if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  try{
    if(process.argv.length!==3)throw Error('用法：node creator/qa/ad-preview.mjs <wechatgame|bytedance-mini-game>')
    console.log(relative(process.cwd(),preview(process.argv[2],process.env)))
  }catch(error){
    console.error(error.message)
    process.exitCode=1
  }
}
