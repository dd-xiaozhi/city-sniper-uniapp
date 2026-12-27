import {species,rig,paintCoat} from '../game/model.js'
import {drawActor} from '../game/actor.js'
import {targetPoint} from './camera.js'

export function addTarget(boxes,t,pose){
  const [x,y,z]=targetPoint(t),base=t.anchor?.[1]??(t.elevation||0)/10
  const {chest,head,r}=rig(t)
  const sx=species[t.type].meshScale*t.size*.013,sy=(y-base)*pose.height/chest
  const core={x,z,t,shape:'sphere',color:t.coat}
  boxes.push({...core,part:'body',y:base+chest*sy,w:64*sx,h:chest*.8*sy,d:34*sx,base,sx,sy,pose})
  boxes.push({...core,part:'head',y:base+head*sy,w:2*r*sx,h:2*r*sy,d:16*sx})
}

// 一张动态图集供全关共用。曲面跟随锚点，深度测试由城市场景统一处理。
export function actorAtlas(atlas,gl){
  const cell=192,n=4
  atlas.width=atlas.height=n*cell
  const ctx=atlas.getContext('2d')
  const texture=gl.createTexture(),target=gl.TEXTURE_2D
  gl.bindTexture(target,texture)
  gl.texParameteri(target,gl.TEXTURE_MIN_FILTER,gl.LINEAR)
  gl.texParameteri(target,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE)
  gl.texParameteri(target,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE)
  gl.texImage2D(target,0,gl.RGBA,atlas.width,atlas.height,0,gl.RGBA,gl.UNSIGNED_BYTE,null)
  // 部分小游戏宿主只支持像素数组，首次上传时选定路径。
  let pixels
  function upload(){
    if(!pixels){
      try{
        gl.texSubImage2D(target,0,0,0,gl.RGBA,gl.UNSIGNED_BYTE,atlas)
        if(pixels===undefined)pixels=!!gl.getError()
      }catch{pixels=true}
    }
    if(pixels){
      const {width,height}=atlas
      const {data}=ctx.getImageData(0,0,width,height)
      gl.texSubImage2D(target,0,0,0,width,height,gl.RGBA,gl.UNSIGNED_BYTE,
        new Uint8Array(data.buffer,data.byteOffset,data.byteLength))
    }
  }
  let previous,frame,heat,left
  function update(g,actors,point){
    const step=Math.floor(g.patrolMs/66)
    if(previous!==g||frame!==step||heat!==!!g.heat||left!==g.left){
      previous=g
      frame=step
      heat=!!g.heat
      left=g.left
      ctx.clearRect(0,0,atlas.width,atlas.height)
      for(const {t,pose} of actors){
        const i=g.targets.indexOf(t)
        ctx.save()
        ctx.translate((i%n+.5)*cell,(Math.floor(i/n)+240/256)*cell)
        ctx.scale(t.dir*cell/256,cell/256)
        drawActor(ctx,t.type,pose.time*2.2,t.move,paintCoat(g,t,t.background),t.stance,pose.alert)
        ctx.restore()
      }
      upload()
    }
    for(const {x,z,base,sx,sy,t,pose} of actors){
      const i=g.targets.indexOf(t)
      const dist=Math.hypot(x,z),rx=-z/dist,rz=x/dist
      const tilt=t.dir*pose.fall*1.36,cs=Math.cos(tilt),sn=Math.sin(tilt)
      function corner(u,v){
        const a=(u-.5)*256*sx,b=(240-v*256)*sy
        const side=a*cs+b*sn,q=-a*a*.09
        point(x+rx*side-rz*q,base+b*cs-a*sn,z+rz*side+rx*q,(i%n+u)/n,(Math.floor(i/n)+v)/n)
      }
      for(let k=0;k<8;k++){
        corner(k/8,1)
        corner((k+1)/8,1)
        corner((k+1)/8,0)
        corner(k/8,0)
      }
    }
  }
  return {update,destroy:()=>gl.deleteTexture(texture)}
}
