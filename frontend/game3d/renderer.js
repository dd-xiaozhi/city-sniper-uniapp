import {levels} from '../game/levels.js'
import {scene} from './scene.js'
import {viewProjection} from './camera.js'

const vertex=`
attribute vec3 position;
attribute vec4 paint;
uniform mat4 vp;
varying lowp vec3 color;
varying mediump float distanceToEye;
void main(){
  if(paint.a==0.0){
    // Sky quad in clip space, behind every solid face.
    gl_Position=vec4(position.xy,1.0,1.0);
    color=paint.rgb;
    distanceToEye=0.0;
  }else{
    gl_Position=vp*vec4(position,1.0);
    color=paint.rgb*mix(vec3(0.60,0.67,0.79),vec3(1.0),paint.a);
    distanceToEye=gl_Position.w;
  }
}`
const fragment=`
precision mediump float;
varying lowp vec3 color;
varying mediump float distanceToEye;
uniform vec3 haze;
uniform bool camouflage;
void main(){
  if(camouflage){
    gl_FragColor=vec4(color,1.0);
    return;
  }
  float fog=0.70*smoothstep(45.0,160.0,distanceToEye);
  gl_FragColor=vec4(mix(color,haze,fog),1.0);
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

export function createRenderer(canvas){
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
  const vp=gl.getUniformLocation(program,'vp')
  const haze=gl.getUniformLocation(program,'haze')
  const camouflage=gl.getUniformLocation(program,'camouflage')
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
    gl.uniformMatrix4fv(vp,false,viewProjection(g,canvas.width/canvas.height))
    const [sky,mist]=skies[levels[g.index].scene]
    gl.uniform3f(haze,(mist>>16)/255,((mist>>8)&255)/255,(mist&255)/255)
    point(-1,-1,1,mist,0)
    point(1,-1,1,mist,0)
    point(1,1,1,sky,0)
    point(-1,1,1,sky,0)
    function box({x,y,z,w,h,d,color,camo,tone,t,slope=0,lean=0}){
      if(count+24>bytes.length/16)flush()
      const support=t&&!t.down&&t.support
      let rgb=camo?Math.round((11-tone*.57)*(1-t.blend)*25)*0x010101:parseInt(color.slice(1),16)
      // 屋顶轮廓背后是晚霞。取天空中段的颜色，不随镜头俯仰和倍率变化。
      if(support==='roof')rgb=((sky&0xfefefe)+(mist&0xfefefe))>>1
      for(const face of faces){
        const light=support?Math.min(255,tone+(face[4]-201)*.12):face[4]
        for(let j=0;j<4;j++){
          const k=face[j]
          const dx=(k&1?w:-w)/2
          const dy=(k&2?h:-h)/2
          point(x+dx+lean*dy,y+dy,z+(k&4?d:-d)/2+slope*dx,rgb,light)
        }
      }
    }
    const boxes=scene(g)
    for(const item of boxes)if(!item.camo)box(item)
    flush()
    for(const item of boxes)if(item.camo)box(item)
    if(!count)return
    // 其余九关保留原有减色流程。
    gl.uniform1i(camouflage,1)
    gl.colorMask(false,false,false,false)
    const indexCount=count/4*6
    flush()
    gl.colorMask(true,true,true,true)
    gl.depthFunc(gl.EQUAL)
    gl.enable(gl.BLEND)
    gl.blendEquationSeparate(gl.FUNC_REVERSE_SUBTRACT,gl.FUNC_ADD)
    gl.blendFuncSeparate(gl.ONE,gl.ONE,gl.ZERO,gl.ONE)
    gl.drawElements(gl.TRIANGLES,indexCount,gl.UNSIGNED_SHORT,0)
    gl.disable(gl.BLEND)
    gl.depthFunc(gl.LEQUAL)
    gl.uniform1i(camouflage,0)
  }
  function destroy(){
    gl.deleteBuffer(indexBuffer)
    gl.deleteBuffer(buffer)
    gl.deleteProgram(program)
  }
  return {draw,destroy}
}
