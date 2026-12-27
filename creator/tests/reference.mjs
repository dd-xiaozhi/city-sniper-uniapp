/** Capture the shipped game contract and actual drag deltas, never import source into the H5 page. */
import assert from 'node:assert/strict'
import {readFileSync, writeFileSync, mkdirSync, existsSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {execFileSync} from 'node:child_process'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'

const root = new URL('../../', import.meta.url)
const out = new URL('output/r04/checks/', root)
const frozen = new URL('output/s03/qa/reference.json',root)
mkdirSync(out, {recursive:true})
const baseline = '928ad0d6c1c0b399dcb8269d82974b0854f36d7b'
const candidate = process.argv[2]
const dir = candidate ? pathToFileURL(resolve(candidate) + '/') : new URL('frontend/',root)
const read = file => JSON.parse(readFileSync(file,'utf8'))
const hash = data => createHash('sha256').update(JSON.stringify(data)).digest('hex')
const save = (name,data) => writeFileSync(new URL(name+'.json',out),JSON.stringify(data,null,2)+'\n')
if (!candidate) {
  execFileSync('git',['--no-optional-locks','diff','--exit-code','--quiet',baseline,'--','frontend','backend/levels.json'],{cwd:root})
}
const load = path => import(new URL(path+'.js',dir))
const {levels,start,shoot,tick,trace,aimY,drag,useFocus,depth,targetScale,hitShape,species} = await load('game/model')
const {loadProgress,remember,settle} = await load('game/progress')
const {scene} = await load('game3d/scene')
const {targetPoint,aimRay,horizontalFov,trace3d} = await load('game3d/camera')
const {pan} = await load('game3d/stage')
const catalog = levels.map(({name,seconds,par,accuracy,reward,targets},index)=>
  ({index,name,seconds,count:targets.length,par,accuracy,reward}))
assert.deepEqual(catalog,read(new URL('backend/levels.json',root)))
assert.deepEqual(catalog.map(l=>l.count),[3,7,8,9,10,11,12,13,14,15])
assert.equal(levels[1].targets.length,7)
const original = Math.random
function seed() {
  let n=20261223
  Math.random=()=>((n=(Math.imul(n,1664525)+1013904223)>>>0)/2**32)
}
const ray = g=>trace3d(g,scene(g))

// Split long pans so every pointer move stays inside the game surface.
function aim(g,t,gl,point) {
  const moves=[]
  for (let i=0;i<16;i++) {
    let dx=g.x-t.x,dy=g.y-aimY(t)
    if (gl) {
      const {origin,dir}=aimRay(g)
      const [x,y,z]=(point||targetPoint(t)).map((v,j)=>v-origin[j])
      const p=Math.asin(-dir[1]), f=200/Math.tan(horizontalFov/2)
      const delta=Math.atan2(dir[0],-dir[2])-Math.atan2(x,-z)
      dx=Math.atan2(Math.sin(delta),Math.cos(delta))*f*Math.cos(p)
      dy=(p-Math.atan2(-y,Math.hypot(x,z)))*f
    }
    const k=Math.max(1,Math.ceil(Math.max(Math.abs(dx),Math.abs(dy))/160))
    moves.push([dx/k,dy/k])
    ;(gl?pan:drag)(g,dx/k,dy/k)
    if (k===1) return moves
  }
  assert.fail(t.id+' unreachable')
}
function checkParts(index,gl,variant) {
  seed()
  const g=start(index,0,variant), boxes=gl&&scene(g)
  for (const t of g.targets) {
    if (gl) {
      const parts=new Set()
      for (const b of boxes.filter(b=>b.t===t)) {
        aim(g,t,true,[b.x,b.y,b.z])
        const hit=trace3d(g,boxes)
        if (hit.t===t) parts.add(hit.head?'head':'body')
        if (parts.size===2) break
      }
      assert.equal(parts.size,2,`3D ${t.id} v${variant} visible: ${[...parts]}`)
      if (candidate) assert(boxes.filter(b=>b.t===t).every(b=>b.shape==='sphere'),t.id)
      else if (index===1) assert(boxes.filter(b=>b.t===t).every(b=>!b.camo))
    } else for (const part of ['head','body']) {
      const [x,y]=hitShape(t)[part],s=targetScale(t)
      drag(g,g.x-t.x-x*t.dir*s,g.y-aimY(t)-y*depth(t.y)*s)
      const hit=trace(g)
      assert.deepEqual([hit.t?.id,hit.head],[t.id,part==='head'],`Canvas ${t.id} v${variant} ${part}: ${hit.msg}`)
    }
  }
}
function campaign(gl) {
  let saved
  const store={read:()=>saved,write:(_,s)=>{saved=s}}
  const test=gl?ray:trace
  return [...levels.keys(),9].map((index,round)=>{
    const variant=candidate?(index===1?0:round%3):undefined
    checkParts(index,gl,variant)
    seed()
    const p=loadProgress(store),g=start(index,0,variant)
    assert.equal(g.ms,300000)
    if(candidate)assert.equal(g.variant,variant)
    assert.equal(g.targets.length,catalog[index].count)
    assert(index<=p.unlocked)
    const shots=g.targets.map((t,j)=>{
      tick(g,1250*j)
      const future=structuredClone(g)
      tick(future,g.last+300)
      const next=future.targets[j]
      let point
      if(gl&&candidate){
        const boxes=scene(future)
        aim(future,next,true)
        if(trace3d(future,boxes).t!==next){
          console.log('Scan body',next.id,'v'+variant,future.last+'ms')
          for(const b of boxes.filter(b=>b.t===next&&b.part==='body')){
            point=[b.x,b.y,b.z]
            aim(future,next,true,point)
            if(trace3d(future,boxes).t===next)break
          }
        }
      }
      const moves=aim(g,next,gl,point)
      g.scope=true
      tick(g,g.last+300)
      const hit=shoot(g,g.last,test)
      assert.equal(hit?.id,t.id,`${gl?'3D':'Canvas'} ${t.id} v${variant} at ${g.last}ms: ${g.notice}`)
      assert.equal(g.reload,1200)
      const notice=g.notice
      const locked=structuredClone(g)
      shoot(locked,g.last+1199,test)
      assert.equal(locked.shots,j+1)
      assert.equal(locked.reload,1)
      g.scope=false
      assert.equal(g.shots,j+1)
      assert.equal(g.left,g.targets.length-j-1)
      return {id:t.id,type:t.type,moves,notice,left:g.left}
    })
    assert.equal(g.phase,'win')
    if(candidate)assert.deepEqual([g.intel,g.scans,g.focusReady,g.heatReady,g.baitReady],
      [2,2,true,true,true],`tool quota changed in ${index+1} v${variant}`)
    settle(g,p,store)
    const once=saved
    settle(g,p,store)
    assert.equal(saved,once)
    assert.deepEqual(g.result,{stars:3,coins:levels[index].reward+75})
    assert.deepEqual(loadProgress(store),p)
    return {variant,shots,result:g.result,progress:p}
  })
}
function traffic(gl) {
  seed()
  const g=start(1,0,candidate?0:undefined),test=gl?ray:trace
  const moves=aim(g,g.targets[0],gl)
  g.scope=true
  const frames=[],windows=[]
  let clearNotice
  for (let ms=0;ms<60000;ms+=25) {
    tick(g,ms)
    const hit=test(g)
    if (hit.t!==g.targets[0]) {
      assert.equal(hit.msg,'被车辆挡住',`T2-1 ${gl?'3D':'Canvas'} ${ms}ms: ${hit.msg}`)
      if (windows.at(-1)?.[1]===ms) windows.at(-1)[1]+=25
      else windows.push([ms,ms+25])
    }
    frames.push(g.traffic.cars.map(({kind,dir,color,speed,x,y})=>[kind,dir,color,speed,x,y]))
    if (ms===6300) assert.equal(hit.t?.id,'T2-1','T2-1 must be clear at 6300ms')
    if (ms===7250) {
      const copy=structuredClone(g)
      shoot(copy,ms,test)
      assert.equal(copy.notice,'被车辆挡住',`T2-1 ${gl?'3D':'Canvas'} 7250ms: ${copy.notice}`)
      assert.deepEqual([copy.shots,copy.hits,copy.reload,copy.left],[1,0,1200,7])
      if(!candidate)useFocus(copy)
      tick(copy,ms+100)
      copy.phase='pause'
      const frozen=structuredClone(copy)
      tick(copy,ms+5100)
      assert.deepEqual({...copy,last:frozen.last},frozen)
      copy.phase='play'
      shoot(copy,ms+6199,test)
      assert.equal(copy.shots,1)
      assert.equal(shoot(copy,ms+6200,test)?.id,'T2-1')
      clearNotice=copy.notice
      assert.deepEqual([copy.hits,copy.shots,copy.left],[1,2,6])
    }
  }
  return {moves,clearNotice,frames:frames.length,hash:hash(frames),windows,blockedMs:windows.reduce((sum,[a,b])=>sum+b-a,0)}
}
function scores() {
  const broken={read(){throw Error('read')},write(){throw Error('write')}}
  const fresh=loadProgress(broken)
  assert.equal(fresh.coins,0)
  assert.equal(remember(fresh,0,broken),false)
  assert.deepEqual(loadProgress({read:()=>'{'}),fresh)
  return levels.map((l,index)=>[0,1].flatMap(late=>[0,1].map(miss=>{
    const g=start(index,0),p=loadProgress(broken)
    Object.assign(g,{phase:'win',ms:(300-l.par)*1000-late,hits:l.targets.length,
      shots:Math.floor(l.targets.length/l.accuracy)+miss})
    settle(g,p,broken)
    assert.deepEqual(g.result,{stars:3-late-miss,coins:l.reward+25*(3-late-miss),unsaved:true})
    return g.result
  })))
}
try {
  const result={baseline,catalog,layoutHash:hash(levels),scores:scores()}
  for (const mode of ['canvas','webgl']) {
    const gl=mode==='webgl'
    const rounds=campaign(gl),flow=traffic(gl)
    assert.deepEqual(rounds[9].progress.best,Array(10).fill(3))
    assert.equal(rounds[9].progress.unlocked,9)
    result[mode]={rounds,flow}
    console.log(mode,'102 head/body pairs, 10 wins + replay, coins',rounds[9].progress.coins,
      rounds[10].progress.coins,'traffic blocked ms',flow.blockedMs)
  }
  if (candidate) {
    const old=read(existsSync(frozen)?frozen:new URL('reference.json',out))
    assert.equal(old.baseline,baseline)
    assert.deepEqual(result.catalog,old.catalog)
    assert.deepEqual(result.scores,old.scores)
    for (const mode of ['canvas','webgl']) {
      const contract=({shots,result,progress})=>({
        targets:shots.map(({id,left})=>[id,left]),result,progress
      })
      assert.deepEqual(result[mode].rounds.map(contract),old[mode].rounds.map(contract),mode)
      for(const key of ['frames','hash'])
        assert.equal(result[mode].flow[key],old[mode].flow[key],mode+' traffic '+key)
      for(const round of result[mode].rounds)for(const {id,type} of round.shots)
        assert(Object.hasOwn(species,type),id+' unknown species '+type)
    }
  }
  save(candidate?'candidate':'reference',result)
  console.log('PASS',candidate?'candidate diff':'928ad0d reference','40 settlement cases')
} finally { Math.random=original }
