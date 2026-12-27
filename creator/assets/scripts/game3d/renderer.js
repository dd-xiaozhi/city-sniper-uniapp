import {actorAtlas} from './animals.js'
import {levels} from '../game/levels.js'
import {scene} from './scene.js'
import {viewProjection} from './camera.js'

const vertex=`
attribute vec3 position;
attribute vec4 paint;
uniform mat4 vp;
uniform bool actors;
varying mediump vec2 uv;
varying lowp vec3 color;
varying mediump vec3 world;
varying mediump float distanceToEye;
void main(){
  world=position;
  uv=paint.xy;
  if(!actors&&paint.a==0.0){
    // Sky quad in clip space, behind every solid face.
    gl_Position=vec4(position.xy,1.0,1.0);
    color=paint.rgb;
    distanceToEye=0.0;
  }else{
    gl_Position=vp*vec4(position,1.0);
    color=paint.rgb*mix(vec3(0.46,0.55,0.68),vec3(1.0,.98,.94),paint.a);
    distanceToEye=gl_Position.w;
  }
}`
const fragment=`
precision mediump float;
uniform bool actors;
varying mediump vec2 uv;
varying lowp vec3 color;
varying mediump vec3 world;
varying mediump float distanceToEye;
uniform vec3 haze;
uniform float night;
uniform float water;
uniform float time;
uniform sampler2D sheet;
void main(){
  if(actors){
    vec4 pixel=texture2D(sheet,uv);
    if(pixel.a<.5)discard;
    gl_FragColor=vec4(pixel.rgb,1.);
    return;
  }
  if(distanceToEye==0.0){
    float glow=max(0.0,1.0-length((world.xy-vec2(.47,.35))*vec2(.58,1.)));
    float cloud=sin(world.x*3.8+world.y*11.+time*.03)+sin(world.y*22.-world.x*1.5)+sin(world.x*7.+world.y*37.);
    vec3 sky=mix(color,vec3(1.,.94,.84),.2*smoothstep(.3,2.7,cloud));
    gl_FragColor=vec4(mix(sky,color,night)+vec3(.27,.17,.09)*glow*glow*(1.0-night),1.0);
    return;
  }
  vec3 surface=color;
  float grain=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.00583))));
  surface*=.966+.064*grain;
  surface*=.86+.14*smoothstep(0.,3.,world.y);
  if(water>0. && world.z>-water && world.y<.06 && color.b>color.r){
    float wave=sin(world.z*9.+sin(world.x*1.8+time)+time*1.5)+sin(world.z*17.+world.x*.84-time);
    surface+=vec3(.06,.113,.116)*smoothstep(.96,1.99,wave);
  }
  float fog=mix(.64,.22,night)*smoothstep(34.,125.,distanceToEye);
  gl_FragColor=vec4(mix(surface,haze,fog),1.0);
}`

// 用三个位选择角点 x/y/z 的正负方向。末列为每个轴向面的固定光照强度。
const faces=[
  [2,6,7,3,255], [0,1,5,4,20],
  [4,5,7,6,201], [1,0,2,3,95],
  [0,4,6,2,81], [5,1,3,7,150]
]
const skies=[
  [0x64bde9,0xffedcd], [0xef927b,0xffd495],
  [0x46b5d2,0xdff4ea], [0x4f4987,0xe8a395]
]

// 共用单位球网格，顶点亮度在三角形内连续插值。
function globe(columns,rows){
  const grid=[],mesh=[]
  for(let j=0;j<=rows;j++){
    const phi=Math.PI*(j/rows-.5),r=Math.cos(phi),y=Math.sin(phi)
    for(let i=0;i<columns;i++){
      const theta=2*Math.PI*i/columns,x=r*Math.cos(theta),z=r*Math.sin(theta)
      grid.push([x/2,y/2,z/2,Math.round(148+94*(.79*y-.45*x+.4*z))])
    }
  }
  for(let i=0;i<rows*columns;i++){
    const next=i%columns===columns-1?i+1-columns:i+1
    mesh.push(grid[i],grid[i+columns],grid[next+columns],grid[next])
  }
  return mesh
}
const large=globe(16,10),small=globe(8,5)

export function createRenderer(canvas,atlas){
  const gl=canvas.getContext('webgl')
  if(!gl)throw Error('当前设备无法创建 WebGL 上下文')
  const program=gl.createProgram()
  function compile(type,source){
    const shader=gl.createShader(type)
    gl.shaderSource(shader,source)
    gl.compileShader(shader)
    if(gl.getShaderParameter(shader,gl.COMPILE_STATUS))gl.attachShader(program,shader)
    else {
      const reason=gl.getShaderInfoLog(shader)
      gl.deleteShader(shader)
      gl.deleteProgram(program)
      throw Error('WebGL 着色器编译失败 '+reason)
    }
    gl.deleteShader(shader)
  }
  compile(gl.VERTEX_SHADER,vertex)
  compile(gl.FRAGMENT_SHADER,fragment)
  gl.linkProgram(program)
  if(!gl.getProgramParameter(program,gl.LINK_STATUS)){
    const reason=gl.getProgramInfoLog(program)
    gl.deleteProgram(program)
    throw Error('WebGL 程序链接失败 '+reason)
  }

  // WebGL 1 的 16 位索引最多寻址 65536 个顶点。一面四顶点，预留一面给天空。
  const maxBoxes=Math.floor((16384-1)/6)
  const indices=new Uint16Array((1+6*maxBoxes)*6)
  for(let i=0,j=0;i<indices.length;i+=6,j+=4){
    indices.set([j,j+1,j+2,j,j+2,j+3],i)
  }
  const indexBuffer=gl.createBuffer()
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,indexBuffer)
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,indices,gl.STATIC_DRAW)
  const buffer=gl.createBuffer()
  gl.bindBuffer(gl.ARRAY_BUFFER,buffer)
  // 每顶点 16 字节，浮点位置与归一化的颜色/光照共用一块内存。
  const bytes=new Uint8Array(16*4*(1+6*maxBoxes))
  const coords=new Float32Array(bytes.buffer)
  gl.bufferData(gl.ARRAY_BUFFER,bytes.byteLength,gl.DYNAMIC_DRAW)
  const pos=gl.getAttribLocation(program,'position')
  const paint=gl.getAttribLocation(program,'paint')
  gl.enableVertexAttribArray(pos)
  gl.enableVertexAttribArray(paint)
  gl.vertexAttribPointer(pos,3,gl.FLOAT,false,16,0)
  gl.vertexAttribPointer(paint,4,gl.UNSIGNED_BYTE,true,16,12)
  gl.useProgram(program)
  const sprites=actorAtlas(atlas,gl)
  const actors=gl.getUniformLocation(program,'actors')
  const uv=new Uint16Array(bytes.buffer)
  function textured(x,y,z,u,v){
    point(x,y,z,0,0)
    uv[count*8-2]=Math.round(u*65535)
    uv[count*8-1]=Math.round(v*65535)
  }
  const vp=gl.getUniformLocation(program,'vp')
  const haze=gl.getUniformLocation(program,'haze')
  const night=gl.getUniformLocation(program,'night')
  const water=gl.getUniformLocation(program,'water')
  const time=gl.getUniformLocation(program,'time')
  gl.enable(gl.DEPTH_TEST)
  gl.depthFunc(gl.LEQUAL)
  gl.enable(gl.CULL_FACE)

  let count=0
  function point(x,y,z,rgb,light){
    const i=count++*4
    coords[i]=x
    coords[i+1]=y
    coords[i+2]=z
    const offset=i*4+12
    bytes[offset]=rgb>>16
    bytes[offset+1]=rgb>>8
    bytes[offset+2]=rgb
    bytes[offset+3]=light
  }
  function flush(){
    gl.bufferSubData(gl.ARRAY_BUFFER,0,bytes.subarray(0,count*16))
    gl.drawElements(gl.TRIANGLES,count/4*6,gl.UNSIGNED_SHORT,0)
    count=0
  }
  function draw(g){
    gl.viewport(0,0,canvas.width,canvas.height)
    gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT)
    const m=viewProjection(g,canvas.width/canvas.height)
    gl.uniformMatrix4fv(vp,false,m)
    const [sky,mist]=g.index===9?[0x0b132d,0x533158]:skies[levels[g.index].scene]
    gl.uniform1f(night,g.index===9?1:0)
    gl.uniform1f(time,g.patrolMs/1000)
    gl.uniform1f(water,g.index===0?18:g.index===2?15:g.index===4?16:0)
    gl.uniform3f(haze,(mist>>16)/255,((mist>>8)&255)/255,(mist&255)/255)
    point(-1,-1,1,mist,0)
    point(1,-1,1,mist,0)
    point(1,1,1,sky,0)
    point(-1,1,1,sky,0)
    function box({x,y,z,w,h,d,color,tone=0,shape,slope=0,lean=0,detail=false}){
      if(detail&&!g.scope)return
      // 在展开曲面顶点前，用左右裁剪平面剔除整个视野外部件，计入倾斜余量。
      const depth=m[3]*x+m[7]*y+m[11]*z+m[15]
      const horizontal=Math.abs(m[0]*x+m[8]*z)
      const span=w+Math.abs(lean)*h
      if(horizontal>depth+((Math.abs(m[0])+Math.abs(m[3]))*span+Math.abs(m[7])*h+
        (Math.abs(m[8])+Math.abs(m[11]))*(d+Math.abs(slope)*w))*.5)return
      const rgb=parseInt(color.slice(1),16)
      if(shape==='sphere'){
        const mesh=Math.max(w,h,d)*g.zoom>(detail?.022:.052)*Math.hypot(x,z)?large:small
        if(count+mesh.length>bytes.length/16)flush()
        for(let j=0;j<mesh.length;j++){
          const [u,v,q,light]=mesh[j]
          const value=tone?Math.min(255,Math.max(1,120+light*.54+tone*2.45)):light
          point(x+u*w+lean*v*h,y+v*h,z+q*d+slope*u*w,rgb,value)
        }
        return
      }
      if(count+24>bytes.length/16)flush()
      for(const face of faces){
        for(let j=0;j<4;j++){
          const k=face[j]
          const dx=(k&1?w:-w)/2
          const dy=(k&2?h:-h)/2
          point(x+dx+lean*dy,y+dy,z+(k&4?d:-d)/2+slope*dx,rgb,face[4])
        }
      }
    }
    const bodies=[]
    for(const item of scene(g)){
      if(!item.t)box(item)
      else if(item.part==='body')bodies.push(item)
    }
    flush()
    gl.uniform1i(actors,1)
    gl.vertexAttribPointer(paint,2,gl.UNSIGNED_SHORT,true,16,12)
    sprites.update(g,bodies,textured)
    flush()
    gl.vertexAttribPointer(paint,4,gl.UNSIGNED_BYTE,true,16,12)
    gl.uniform1i(actors,0)
  }
  function destroy(){
    sprites.destroy()
    gl.deleteBuffer(indexBuffer)
    gl.deleteBuffer(buffer)
    gl.deleteProgram(program)
  }
  return {draw,destroy}
}
