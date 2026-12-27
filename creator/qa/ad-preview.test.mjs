import test from 'node:test'
import assert from 'node:assert/strict'
import {copyFileSync,mkdirSync,mkdtempSync,readFileSync,readdirSync,writeFileSync} from 'node:fs'
import {join,dirname,resolve} from 'node:path'
import {fileURLToPath} from 'node:url'
import {preview} from './ad-preview.mjs'
import {check} from './mini-package.mjs'

const output=fileURLToPath(new URL('../../output/r03/ad-preview/',import.meta.url))
const wx='wechatgame',tt='bytedance-mini-game'
const env={WX_REWARDED_AD_UNIT_ID:' adunit-exampleWX ',WX_INTERSTITIAL_AD_UNIT_ID:'adunit-screen',
  TT_REWARDED_AD_UNIT_ID:'example_TT01',APP_SECRET:'never-copy-this'}

function fixture(platform){
  mkdirSync(output,{recursive:true})
  const root=mkdtempSync(join(output,'fixture-'))
  function put(path,source){
    mkdirSync(dirname(join(root,path)),{recursive:true})
    writeFileSync(join(root,path),source)
  }
  const sdk=platform===wx?'wx':'tt'
  put('game.js',`throw Error("不得执行入口")
require('./web-adapter');require('./engine-adapter');System.import('./application.js');
${platform===wx?'wx.getSystemInfoSync();':'loadCC();'}`)
  put('web-adapter.js',sdk+'.createCanvas()')
  put('engine-adapter.js',sdk+'.getSystemInfoSync()')
  put('game.json','{"deviceOrientation":"portrait"}')
  put('project.config.json','{"setting":{},"compileType":"game","appid":""}')
  put('application.js',"settingsPath='src/settings.json'")
  put('src/settings.json',JSON.stringify({engine:{platform},launch:{launchScene:'db://Main.scene'}}))
  put('assets/main/config.json','{"scenes":{"db://Main.scene":0}}')
  put('assets/main/index.js','class CityGame {}')
  const sfx=new URL('../assets/resources/sfx/',import.meta.url)
  for(const name of readdirSync(sfx).filter(s=>s.endsWith('.mp3')))
    copyFileSync(new URL(name,sfx),join(root,name))
  return root
}

for(const [platform,key,rewarded,interstitial] of [
  [wx,'WECHAT_GAME','adunit-exampleWX','adunit-screen'],
  [tt,'BYTEDANCE_MINI_GAME','example_TT01','']
])test(platform+' 仅注入本平台，入口原文、原件和已有副本不变',()=>{
  const root=fixture(platform)
  const original=readFileSync(join(root,'game.js'),'utf8')
  const first=preview(platform,env,root)
  assert.equal(dirname(first),resolve(output))
  const expected='globalThis.__citySniperAdUnits='+JSON.stringify({[key]:{rewarded,interstitial}})+';\n'+original
  assert.equal(readFileSync(join(first,'game.js'),'utf8'),expected)
  assert.equal(check(first,platform).files,check(root,platform).files)
  const second=preview(platform,env,root)
  assert.notEqual(first,second)
  assert.equal(readFileSync(join(first,'game.js'),'utf8'),expected)
  assert.equal(readFileSync(join(root,'game.js'),'utf8'),original)
  assert.deepEqual(readFileSync(join(first,'project.config.json')),readFileSync(join(root,'project.config.json')))
})

test('错误平台、空或非法广告位、错包及带身份的包均不生成副本',()=>{
  const root=fixture(wx),before=readdirSync(output)
  assert.throws(()=>preview('../wechatgame',env,root))
  assert.throws(()=>preview(wx,{TT_REWARDED_AD_UNIT_ID:'example_TT01'},root))
  for(const id of ['','   ','---','bad id','abc";throw 1','wx1234567890abcdef']){
    assert.throws(()=>preview(wx,{...env,WX_REWARDED_AD_UNIT_ID:id},root))
  }
  assert.throws(()=>preview(wx,{...env,WX_INTERSTITIAL_AD_UNIT_ID:'bad/id'},root))
  assert.throws(()=>preview(tt,env,root),/platform mismatch/)
  writeFileSync(join(root,'project.config.json'),'{"setting":{},"compileType":"game","appid":"fixture"}')
  assert.throws(()=>preview(wx,env,root),/redacted/)
  assert.deepEqual(readdirSync(output),before)
})
