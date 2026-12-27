import test from 'node:test'
import assert from 'node:assert/strict'
import {actorAtlas} from '../assets/scripts/game3d/animals.js'
import {scene} from '../assets/scripts/game3d/scene.js'
import {start} from '../assets/scripts/game/model.js'

for(const mode of ['canvas','throw','error'])test('角色纹理上传、缓存和复色 '+mode,()=>{
  let direct=0,raw=0,released=0
  const mock=obj=>new Proxy(obj,{get:(o,k)=>o[k]??(()=>{})})
  const ctx=mock({getImageData:()=>({data:new Uint8ClampedArray(4)})})
  const gl=mock({
    getError:()=>mode==='error'?1280:0,
    texSubImage2D(...args){
      if(args.length===7){
        direct++
        if(mode==='throw')throw Error('Canvas unsupported')
      }else{
        assert(args[8] instanceof Uint8Array)
        raw++
      }
    },
    deleteTexture(){released++}
  })
  const atlas=actorAtlas({getContext:()=>ctx},gl)
  const g=start(0,0,0)
  const draw=()=>atlas.update(g,scene(g).filter(b=>b.t&&b.part==='body'),()=>{})
  draw()
  draw()
  g.falling=g.targets[1]
  g.falling.down=true
  g.flash=880
  g.left--
  draw()
  g.patrolMs=100
  draw()
  atlas.destroy()
  assert.deepEqual([direct,raw,released],mode==='canvas'?[3,0,1]:[1,3,1])
})
