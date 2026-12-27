import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFileSync,readdirSync,existsSync,statSync} from 'node:fs'
import {join,resolve} from 'node:path'
import {fileURLToPath} from 'node:url'
import {Script} from 'node:vm'

const project=fileURLToPath(new URL('../',import.meta.url))
const text=file=>readFileSync(file,'utf8').replace(/^\uFEFF/,'')
const digest=file=>createHash('sha256').update(readFileSync(file)).digest('hex')
const list=root=>readdirSync(root,{recursive:true,withFileTypes:true})
  .filter(f=>f.isFile()).map(f=>join(f.parentPath,f.name).slice(root.length+1).replaceAll('\\','/'))

function json(root,path){
  assert.ok(existsSync(join(root,path)),path+' missing')
  try{return JSON.parse(text(join(root,path)))}catch{throw Error(path+' invalid JSON')}
}

export function partitions(config,files){
  assert.ok(!(config.subPackages&&config.subpackages),'ambiguous subpackage lists')
  const parts=config.subpackages??config.subPackages??[]
  assert.ok(Array.isArray(parts),'invalid subpackages')
  const roots=[],names=new Set()
  for(const part of parts){
    const root=part.root?.replace(/\/$/,'')
    assert.ok(root&&root.split('/').every(p=>p&&p!=='.'&&p!=='..'&&!p.includes('\\')),'invalid subpackage root')
    const prefix=root+'/'
    assert.ok(!roots.some(p=>p.startsWith(prefix)||prefix.startsWith(p)),'overlapping subpackages')
    assert.ok(!names.has(part.name??root),'duplicate package name')
    assert.ok(files.some(p=>p.startsWith(prefix)),'subpackage directory empty or missing')
    assert.ok(files.includes(prefix+'game.js'),'subpackage game.js missing')
    names.add(part.name??root)
    roots.push(prefix)
  }
  return roots
}

export function bundles(settings,roots,files){
  for(const name of settings.assets?.subpackages??[]){
    const base='subpackages/'+name+'/'
    assert.ok(roots.includes(base),'bundle missing from game.json')
    assert.ok(files.some(p=>p.startsWith(base)&&/^config(?:\.[\w-]+)?\.json$/.test(p.slice(base.length))),'subpackage config missing')
  }
  for(const path of files.filter(p=>p.startsWith('subpackages/')))
    assert.ok(roots.some(root=>path.startsWith(root)),'undeclared subpackage')
}

export function entry(source,files){
  try{new Script(source)}catch{throw Error('game.js syntax error')}
  const modules=[...source.matchAll(/(?:require|System\.import)\(\s*['"]((?:\.\/|src\/)[^'"]+)['"]\s*\)/g)]
  for(const name of ['web-adapter','engine-adapter'])
    assert.ok(modules.some(([,path])=>path==='./'+name||path==='./'+name+'.js'),'missing Cocos adapters')
  const app=source.match(/System\.import\(\s*['"]\.\/(application(?:\.[\w-]+)?\.js)['"]\s*\)/)
  assert.ok(app,'application not loaded')
  for(const [,path] of modules){
    assert.ok(['','.js','/index.js'].some(ext=>files.includes(path.replace(/^\.\//,'')+ext)),'missing entry dependency')
  }
  return app[1]
}

export function verifyPlatform(platform,settings,startup,web,engine){
  assert.ok(settings.engine?.platform===platform,'settings.engine.platform mismatch')
  const wx=platform==='wechatgame'
  assert.ok(wx||platform==='bytedance-mini-game','unknown platform')
  // Creator 3.8.8 抖音入口由 loadCC 启动，tt 调用在适配器中。
  const boot=wx?/\bwx\.getSystemInfoSync\s*\(/:/\bloadCC\s*\(\s*\)\s*;/
  assert.ok(boot.test(startup),'game.js platform mismatch')
  assert.ok((wx?/\bwx\.createCanvas\s*\(/:/\btt\.createCanvas\s*\(/).test(web),'web-adapter platform mismatch')
  assert.ok((wx?/\bwx\.getSystemInfoSync\s*\(/:/\btt\.getSystemInfoSync\s*\(/).test(engine),'engine-adapter platform mismatch')
}

const clips=join(project,'assets/resources/sfx')
const music=Array.from({length:10},(_,i)=>'bgm'+String(i+1).padStart(2,'0')+'.mp3')

export function originalAudio(){
  const names=readdirSync(clips).filter(f=>f.endsWith('.mp3')&&!music.includes(f)).sort()
  const lines=names.map(f=>f+' '+digest(join(clips,f)))
  // S03 CE21C2A9 的 11 个原文件名和 SHA-256，按文件名排序，LF 分隔。
  assert.equal(createHash('sha256').update(lines.join('\n')).digest('hex'),
    '1884d8c79952b0dfae8f047a34269d7aecfef18e18715375f20cc7ca2dbf38f6','original 11 MP3 changed')
  return names
}

export function audio(root,files){
  const expected=[...originalAudio(),...music]
  const packed=files.filter(f=>/\.mp3$/i.test(f))
  const hashes=new Set(packed.map(f=>digest(join(root,f))))
  for(const name of expected){
    const path=join(clips,name)
    assert.ok(existsSync(path)&&statSync(path).size>0,'missing or empty MP3 '+name)
    assert.ok(hashes.has(digest(path)),'missing or changed MP3 '+name)
  }
  assert.equal(packed.length,21,'expected exactly 21 MP3 files')
  assert.equal(hashes.size,21,'duplicate MP3 content')
  return packed.length
}

export function check(root,platform){
  const files=list(root)
  const game=json(root,'game.json')
  const config=json(root,'project.config.json')
  assert.ok(config.setting&&typeof config.setting==='object','project settings missing')
  if(platform==='wechatgame')assert.ok(config.compileType==='game','not a WeChat game')
  assert.ok(game.deviceOrientation==='portrait','expected portrait')
  assert.ok(files.includes('game.js'),'missing game.js')
  const startup=text(join(root,'game.js'))
  const app=entry(startup,files)
  const roots=partitions(game,files)
  const bytes=new Map(['main',...roots].map(k=>[k,0]))
  for(const file of files){
    const path=join(root,file),size=statSync(path).size
    const group=roots.find(p=>file.startsWith(p))??'main'
    bytes.set(group,bytes.get(group)+size)
    if(file.endsWith('.json')){
      const cfg=json(root,file)
      JSON.stringify(cfg,(key,value)=>{
        if(/^(appid|appsecret|clientsecret|access_token|session_key|privatekey)$/i.test(key)&&value)
          throw Error('nonempty identity or credential field in JSON (redacted)')
        return value
      })
    }
    if(file.endsWith('.js')&&/\b(?:wx|tt)[0-9a-f]{16,32}\b|(?:appsecret|session_key|access_token|privatekey)["']?\s*[:=]\s*["'][^"']+["']/i.test(text(path)))
      throw Error('possible embedded identity or credential in JS (redacted)')
  }
  for(const prefix of roots){
    const source=text(join(root,prefix,'game.js'))
    assert.ok(source.trim(),'blank subpackage entry')
    try{new Script(source)}catch{throw Error('subpackage game.js syntax error')}
  }
  const settingsPath=text(join(root,app)).match(/\bsettingsPath\s*=\s*['"](src\/settings(?:\.[\w-]+)?\.json)['"]/)?.[1]
  assert.ok(settingsPath&&files.includes(settingsPath),'application settings missing')
  const settings=json(root,settingsPath)
  verifyPlatform(platform,settings,startup,text(join(root,'web-adapter.js')),text(join(root,'engine-adapter.js')))
  assert.ok(settings.launch?.launchScene?.endsWith('/Main.scene'),'Main.scene not selected')
  assert.ok(!settings.assets?.remoteBundles?.length,'remote bundles require separate verification')
  bundles(settings,roots,files)
  const main=files.find(p=>/\/main\/config(?:\.[\w-]+)?\.json$/.test(p))
  assert.ok(main&&Object.hasOwn(json(root,main).scenes??{},settings.launch.launchScene),'main bundle missing launch scene')
  assert.ok(files.some(p=>/\/main\/index(?:\.[\w-]+)?\.js$/.test(p)&&text(join(root,p)).includes('CityGame')),'CityGame missing')
  const mp3=audio(root,files)
  return {platform,files:files.length,rawBytes:Object.fromEntries(bytes),mp3,gameJS:digest(join(root,'game.js'))}
}

if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  for(const [i,platform] of ['wechatgame','bytedance-mini-game'].entries()){
    const root=resolve(process.argv[i+2]||join(project,'build',platform))
    if(!existsSync(root)){
      console.log('NOT BUILT',platform,root)
      process.exitCode=1
      continue
    }
    try{console.log('STATIC OK',JSON.stringify(check(root,platform)))}
    catch(error){console.log('FAILED',platform,error.message);process.exitCode=1}
  }
}
