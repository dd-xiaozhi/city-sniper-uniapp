import assert from 'node:assert/strict'
import {species} from '../game/model.js'
import {spawnSync} from 'node:child_process'
import {readFileSync,existsSync} from 'node:fs'

const root=new URL('../',import.meta.url)
const read=path=>readFileSync(new URL(path,root),'utf8')
const json=path=>JSON.parse(read(path))
const mode=process.argv[2]
assert.ok(!mode||['dev','build'].includes(mode),'仓库根目录用法：node frontend/scripts/check-douyin.mjs [dev|build]')

function checkSyntax(file,source){
  const check=spawnSync(process.execPath,['--input-type=module','--check'],{input:source,encoding:'utf8'})
  assert.equal(check.status,0,file+' 语法检查失败\n'+(check.stderr||check.error))
}

// 只处理本页使用的 ifdef / ifndef 和 ||，用于检查目标分支，不编译 Vue 模板。
function toutiao(source){
  const stack=[true]
  const lines=[]
  for(const line of source.split(/\r?\n/)){
    const directive=line.match(/^\s*(?:\/\/|<!--)\s*#(ifdef|ifndef|endif)\b(.*?)(?:-->)?\s*$/)
    if(!directive){
      if(stack.at(-1))lines.push(line)
    }else if(directive[1]==='endif'){
      assert.ok(stack.length>1,'多余的 #endif')
      stack.pop()
    }else{
      const match=directive[2].trim().split(/\s*\|\|\s*/).includes('MP-TOUTIAO')
      stack.push(stack.at(-1)&&(directive[1]==='ifdef'?match:!match))
    }
  }
  assert.equal(stack.length,1,'条件编译缺少 #endif')
  return lines.join('\n')
}

const manifest=json('manifest.json')
const mp=manifest['mp-toutiao']
assert.equal(manifest.vueVersion,'3')
assert.ok(mp?.projectname&&typeof mp.appid==='string','缺少 mp-toutiao 项目配置')
assert.equal(mp.setting?.urlCheck,true,'抖音调试应保留安全域名和证书校验')
const {pages}=json('pages.json')
const home=pages[0]
assert.equal(home.path,'pages/index/index')
assert.equal(home.style['mp-toutiao'].navigationStyle,'default')
assert.equal(home.style.disableScroll,true)
const page=toutiao(read(home.path+'.vue'))
const lab=pages.find(p=>p.path==='pages/lab/index')
assert.ok(lab,'缺少 WebGL 试验场独立路由')
const experiment=toutiao(read(lab.path+'.vue'))
assert.match(experiment,/<canvas\b[^>]*id="city"[^>]*type="webgl"/)
assert.match(experiment,/attachMini\(this,'douyin',tt,createStage\)/)
assert.doesNotMatch(experiment,/\bdocument\.|platform\/web\.js/)
assert.match(page,/<canvas\b[^>]*id="street"[^>]*type="2d"/)
assert.match(page,/attachMini\(this,\s*['"]douyin['"],\s*tt\)/)
assert.doesNotMatch(page,/platform\/web\.js|\bdocument\.|\bwx\b|此平台尚未适配画布/)
for(const event of ['touchstart','touchmove','touchend','touchcancel'])assert.ok(page.includes('@'+event),event)
checkSyntax('main.js',read('main.js'))
for(const [file,source] of [['App.vue',read('App.vue')],[home.path+'.vue',page],[lab.path+'.vue',experiment]]){
  const script=source.match(/<script>([\s\S]*?)<\/script>/)
  assert.ok(script,file+' 缺少 script')
  checkSyntax(file,script[1])
}
console.log('源码静态检查通过。此检查没有调用 uni-app 编译器。')
if(!mp.appid.trim())console.log('抖音 AppID 留空，尚未核验项目身份。')

if(mode){
  const dir='unpackage/dist/'+mode+'/mp-toutiao/'
  if(!existsSync(new URL(dir+'app.json',root))){
    console.error('尚未找到 '+dir+'app.json，请先通过 HBuilderX 生成对应产物。')
    process.exit(1)
  }
  for(const s of Object.values(species)){
    for(const path of Object.values(s.sounds)){
      const file=path.slice(1)
      assert.deepEqual(readFileSync(new URL(dir+file,root)),readFileSync(new URL(file,root)),file+' 产物与原件不一致')
    }
  }
  for(const name of ['street','rifle']){
    const file='static/sfx/'+name+'.mp3'
    assert.deepEqual(readFileSync(new URL(dir+file,root)),readFileSync(new URL(file,root)))
  }
  const app=json(dir+'app.json')
  const project=json(dir+'project.config.json')
  assert.equal(project.setting?.urlCheck,true,'产物未保留安全域名和证书校验')
  assert.equal(app.pages[0],home.path,'产物首页不匹配')
  if(mp.appid.trim())assert.ok(project.appid===mp.appid,'产物 AppID 与 manifest 不一致')
  else if(project.appid==='touristappid')console.log('编译器占位值 touristappid 未被本机 IDE 识别。请在本地调试副本选择 IDE 内置测试号。')
  else assert.ok(!project.appid,'源码未配置 AppID，产物却含其他身份，请核查来源')
  assert.ok(read(dir+'app.js').trim(),'app.js 为空')
  for(const {path} of [home,lab]){
    assert.ok(app.pages.includes(path)&&read(dir+path+'.js').trim(),path+' 缺少脚本或路由')
    const style=json(dir+path+'.json')
    assert.equal(style.navigationStyle??app.window?.navigationStyle??'default','default','请检查抖音导航栏权限')
    assert.equal(style.disableScroll,true,'产物未保留页面禁滚设置')
    const ttml=read(dir+path+'.ttml')
    const street=ttml.match(/<canvas\b[^>]*id=["']street["'][^>]*>/)?.[0]||''
    assert.match(street,/type=["']2d["']/)
    for(const event of ['bindtouchstart','catchtouchmove','bindtouchend','bindtouchcancel']){
      assert.ok(street.includes(event+'='),path+' 缺少触摸绑定 '+event)
    }
    if(path===lab.path)assert.match(ttml,/<canvas\b[^>]*id=["']city["'][^>]*type=["']webgl["']/)
  }
  console.log(dir+' 产物结构检查通过，仍需在抖音开发者工具中运行。')
  console.log('用 Node 和模拟 SDK 回归产物中的宿主和广告模块。')
  const result=spawnSync(process.execPath,['--test','tests/mini.test.mjs','tests/ads.test.mjs'],{
    cwd:root,stdio:'inherit',env:{...process.env,TEST_DOUYIN_DIST:mode}
  })
  if(result.status!==0)process.exitCode=1
}
