import test from 'node:test'
import assert from 'node:assert/strict'
import {drawActor} from '../assets/scripts/game/actor.js'
import {levels,start,paintCoat,rig} from '../assets/scripts/game/model.js'

const types=['lion','leopard','dog','bird','cat','squirrel']

function frame(type,beat,move,down=false,coat='#5289af',stance='stand',alert=0){
  const calls=[],colors=new Set(),face=[],limbs=[],stack=[]
  let path
  const c={
    globalAlpha:1,head:false,side:0,
    save(){stack.push({...this})},
    restore(){Object.assign(this,stack.pop())},
    translate(x,y){
      calls.push(['translate',x,y])
      if(this.side&&!this.head)limbs.push([this.side*x,y])
      if(x===0&&y===-rig({stance}).head)this.head=true
    },
    scale(x,y){this.side=x;calls.push(['scale',x,y])},
    rotate(a){calls.push(['rotate',a])},
    transform(...m){calls.push(['transform',...m])},
    beginPath(){path=[]},
    moveTo(x,y){path.push(x,y)},
    bezierCurveTo(...p){assert.equal(p.length,6);assert(p.every(Number.isFinite));path.push(...p)},
    closePath(){},clip(){},
    fill(){
      if(this.head&&this.fillStyle===this.strokeStyle)face.push(JSON.stringify(path))
      paint('fill',this.fillStyle)
    },
    stroke(){paint('stroke',this.strokeStyle)}
  }
  function paint(kind,color){
    assert.equal(c.globalAlpha,1)
    colors.add(color)
    calls.push([kind,color,path])
  }
  drawActor(c,type,beat,move,paintCoat({heat:0},{down,coat}),stance,alert)
  assert.equal(stack.length,0)
  return {calls,colors,face,limbs}
}

function rgb(color){
  if(/^#[\da-f]{6}$/i.test(color))return color.slice(1).match(/../g).map(v=>parseInt(v,16))
  assert.match(color,/^rgb\(\d+,\d+,\d+\)$/)
  return color.match(/\d+/g).map(Number)
}

function sameTone(color,base){
  const a=rgb(color),b=rgb(base),k=Math.max(...a)/Math.max(...b)
  return a.every((v,i)=>Math.abs(v-k*b[i])<=1)
}

test('六种活体只画不透明环境色及同色明暗，击倒恢复多色',()=>{
  for(const type of types){
    for(const [coat,alert] of [['#5289af',0],['#ed9142',1]]){
      const {colors}=frame(type,1,0,false,coat,type==='bird'?'fly':'stand',alert)
      assert(colors.has(coat)&&colors.size>=3,type)
      for(const color of colors)assert(sameTone(color,coat),type+' '+color)
    }
    const palette=[...frame(type,1,0,true).colors]
    assert(palette.length>=3&&palette.some(c=>!sameTone(c,palette[0])),type)
  }
})

test('豹子活体隐藏脸部斑点，击倒恢复斑点并保留眼鼻',()=>{
  const live=frame('leopard',0,0).face,down=frame('leopard',0,0,true).face
  assert.equal(live.length,3)
  assert(live.every(p=>down.includes(p)))
  assert.equal(down.filter(p=>!live.includes(p)).length,6)
})

test('对齐拍点后 15 种手势不同，包含单手和双手高举',()=>{
  // 镜像局部坐标中先落两只鞋、后画两只手，抬脚时高度可能超过手腕。
  const poses=Array.from({length:15},(_,move)=>{
    const {limbs}=frame('dog',16-move*.375,move)
    assert.equal(limbs.length,4)
    return limbs.slice(2)
  })
  assert.equal(new Set(poses.map(h=>JSON.stringify(h))).size,15)
  const raised=poses.map(h=>h.filter(([,y])=>y< -140).length)
  for(const n of [0,1,2])assert(raised.includes(n))
  assert(frame('dog',1.5,0).limbs.slice(2).every(([,y])=>y> -140))
})

test('六物种 16 拍回环，乐句末拍定格且随后继续动作',()=>{
  for(const type of types){
    const draw=beat=>frame(type,beat,0,false,'#5289af',type==='bird'?'perch':'stand').calls
    assert.deepEqual(draw(.5),draw(16.5),type)
    assert.notDeepEqual(draw(.5),draw(8.5),type)
    for(const end of [4,8,12,16]){
      assert.deepEqual(draw(end-.875),draw(end-.125),type)
      assert.notDeepEqual(draw(end-.125),draw(end+.5),type)
    }
  }
})

test('十关三变体每局动作编号在 0–14 内且不重复',()=>{
  for(const i of levels.keys())for(const v of [0,1,2]){
    const moves=start(i,0,v).targets.map(t=>t.move)
    const label=levels[i].name+' v'+v
    assert(moves.every(m=>Number.isInteger(m)&&m>=0&&m<15),label)
    assert.equal(new Set(moves).size,levels[i].targets.length,label)
  }
})
