import test from 'node:test'
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {createHash} from 'node:crypto'
import {readdirSync,readFileSync} from 'node:fs'
import {join} from 'node:path'
import {fileURLToPath} from 'node:url'
import {engine} from './engine.mjs'
import {audio,bundles,entry,originalAudio,partitions,verifyPlatform} from './mini-package.mjs'

const clips=fileURLToPath(new URL('../assets/resources/sfx/',import.meta.url))
test('Creator 3.8.8 双端原始入口模板不可作为已构建入口',()=>{
  for(const platform of ['wechatgame','bytedance-mini-game']){
    const template=readFileSync(join(engine,'templates',platform,'game.ejs'),'utf8')
    assert.throws(()=>entry(template,[]),/syntax error/)
  }
  assert.throws(()=>entry('',[]),/missing Cocos adapters/)
  const files=['web-adapter.js','engine-adapter.js','application.js']
  const source="require('./web-adapter');require('./engine-adapter');System.import('./application.js')"
  assert.equal(entry(source,files),'application.js')
  assert.throws(()=>entry(source,[]),/missing entry dependency/)
  assert.throws(()=>entry(source+";require('src/import-map.js')",files),/missing entry dependency/)
})

test('微信与抖音互换整包或单独互换设置、启动脚本、适配器均拒绝',()=>{
  const wx='wechatgame',tt='bytedance-mini-game'
  const wechat=[{engine:{platform:wx}},'wx.getSystemInfoSync();','wx.createCanvas()','wx.getSystemInfoSync()']
  const douyin=[{engine:{platform:tt}},'loadCC();','tt.createCanvas()','tt.getSystemInfoSync()']
  for(const [target,own,other] of [[wx,wechat,douyin],[tt,douyin,wechat]]){
    verifyPlatform(target,...own)
    assert.throws(()=>verifyPlatform(target,...other),/engine.platform mismatch/)
    assert.throws(()=>verifyPlatform(target,{platform:target},...own.slice(1)),/engine.platform mismatch/)
    for(const i of own.keys()){
      const mixed=own.slice()
      mixed[i]=other[i]
      assert.throws(()=>verifyPlatform(target,...mixed),/platform mismatch/)
    }
  }
})

test('双端分包声明、入口与 Creator bundle 配置必须一致',()=>{
  const root='subpackages/res/'
  const files=[root+'game.js',root+'config.json']
  const settings={assets:{subpackages:['res']}}
  for(const field of ['subPackages','subpackages']){
    const config={[field]:[{root}]}
    const roots=partitions(config,files)
    bundles(settings,roots,files)
    assert.throws(()=>partitions(config,[]),/missing/)
    assert.throws(()=>partitions(config,files.slice(1)),/game.js missing/)
    assert.throws(()=>partitions({[field]:[{root},{root}]},files),/overlapping/)
    assert.throws(()=>bundles(settings,roots,files.slice(0,1)),/config missing/)
    assert.throws(()=>bundles(settings,[],files),/missing from game.json/)
    assert.throws(()=>bundles({},[],files),/undeclared/)
  }
})

test('原 11 个 MP3 保持 S03 内容，缺枪声或旧街景音乐时拒绝',()=>{
  const original=originalAudio()
  assert.equal(original.length,11)
  for(const name of ['rifle.mp3','street.mp3']){
    assert.throws(()=>audio(clips,original.filter(f=>f!==name)),e=>e.message.includes(name))
  }
})

test('21 个 MP3 必须完整且互异，禁止用重复文件补足数量',()=>{
  const files=readdirSync(clips).filter(name=>name.endsWith('.mp3'))
  assert.equal(audio(clips,files),21)
  assert.throws(()=>audio(clips,files.filter(f=>f!=='bgm01.mp3')),/bgm01\.mp3/)
  assert.throws(()=>audio(clips,files.map(f=>f==='bgm10.mp3'?'bgm01.mp3':f)),/bgm10\.mp3/)
  assert.throws(()=>audio(clips,[...files,'bgm01.mp3']),/exactly 21/)
})

test('十首关卡配乐可独立解码，非静音且不能只改 MP3 标签',()=>{
  const decoded=new Set()
  for(let i=1;i<=10;i++){
    const name='bgm'+String(i).padStart(2,'0')+'.mp3'
    const pcm=execFileSync('ffmpeg',['-nostdin','-v','error','-xerror','-f','mp3','-i',join(clips,name),
      '-ar','24000','-ac','2','-f','s16le','pipe:1'],{maxBuffer:64*1024*1024,windowsHide:true})
    assert(pcm.some(b=>b!==0),name+' silent')
    const hash=createHash('sha256').update(pcm).digest('hex')
    assert(!decoded.has(hash),name+' duplicate decoded audio')
    decoded.add(hash)
  }
})
