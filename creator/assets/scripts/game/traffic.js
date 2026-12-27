const colors=['#e44d3c','#17a49a','#ffbd37','#427ec8','#ab5a94']

// 局部坐标为横向中心、离地底边、宽、高、厚、颜色。绘制和遮挡共用实心部件。
function body(kind,color,dir){
  const bus=kind==='bus',van=kind==='van'
  const w=bus?68:van?51:42,h=bus?45:29
  const glass='#233d55',trim='#fff0ce'
  const parts=[]
  function add(x,y,width,height,d,paint,round=false){
    parts.push([x*dir,y,width,height,d,paint,round])
  }
  add(0,4,w,7,17,color)
  if(bus||van){
    add(0,11,w,h-11,17,color)
    add(0,h-2,w,2,18,trim)
    for(let i=0;i<(bus?2:1);i++){
      add(w/2,14+i*16,1,10,15,glass)
      for(let x=w/2-8;x>-w/2+4;x-=13)add(x,14+i*16,10,10,17.5,glass)
    }
    add(0,11,w,2,17.6,trim)
  }else{
    add(-2,11,25,5,16,glass)
    add(-2,16,25,2,16,color)
    add(-3,11,2,5,17,color)
  }
  add(0,4,w,1.5,17.4,'#354056')
  add(w/2-2,6,4,3,18,'#fff8a5')
  add(2-w/2,6,4,3,18,'#992936')
  for(const side of [-1,1]){
    add(side*w*.31,0,9,9,18,'#192937',true)
    add(side*w*.31,2,5,5,18.5,'#abbeca',true)
  }
  return {parts,width:w}
}

export function createTraffic({road,branch}){
  let length=0,junction
  const segments=[]
  for(let i=1;i<road.length;i++){
    const [x,y]=road[i-1],[u,v]=road[i]
    const size=Math.hypot(u-x,v-y)
    if(x<=branch&&branch<=u)junction=length+size*(branch-x)/(u-x)
    segments.push({x,y,dx:(u-x)/size,dy:(v-y)/size,start:length,end:length+size})
    length+=size
  }
  // 开局时首批车已在两端街道，灯箱和路口仍然通畅。
  const flow={segments,length,junction,ms:0,next:-6000,cars:[],pending:[]}
  drive(flow,0)
  return flow
}

export function drive(flow,dt){
  const {length,junction,segments,pending}=flow
  flow.ms+=dt
  // 先排丁字口到达时刻，再按车速倒推出发时间。两车相隔至少 1.85 秒，同向至少 3.6 秒。
  while(flow.next<=flow.ms){
    const first=Math.random()<.5?1:-1
    let at=flow.next+10600+Math.random()*300
    for(const dir of [first,-first]){
      const kind=['car','van','bus'][Math.floor(Math.random()*3)]
      const color=colors[Math.floor(Math.random()*colors.length)]
      const speed=95+Math.random()*13
      const enter=at-1000*(dir>0?junction:length-junction)/speed
      pending.push({dir,kind,color,speed,enter,lane:dir>0?21:-26,...body(kind,color,dir)})
      if(dir===first)at+=1850+Math.random()*250
    }
    flow.next+=8000+Math.random()*1000
  }
  for(let i=pending.length-1;i>=0;i--){
    if(pending[i].enter<=flow.ms)flow.cars.push(...pending.splice(i,1))
  }
  flow.cars=flow.cars.filter(car=>{
    const distance=(flow.ms-car.enter)*car.speed/1000
    if(distance>length)return false
    const s=car.dir>0?distance:length-distance
    const seg=segments.find(p=>p.end>=s)
    car.x=seg.x+(s-seg.start)*seg.dx
    car.y=seg.y+(s-seg.start)*seg.dy+car.lane
    // 取车头到车尾的弦，跨道路节点时逐渐转向。
    const half=car.width/2
    const at=d=>{
      const p=segments.find(a=>a.end>=d)||segments[segments.length-1]
      return p.y+(d-p.start)*p.dy
    }
    const dy=at(s+half)-at(s-half)
    car.slope=dy/Math.sqrt(4*half*half-dy*dy)
    return true
  })
}

export function blocks(car,x,y,scale){
  const u=x-car.x,h=(car.y-y)/scale+u*car.slope
  return car.parts.some(([a,b,w,t,,,round])=>round
    ?(u-a)**2+(h-b-t/2)**2<=(w/2)**2
    :Math.abs(u-a)<=w/2&&h>=b&&h<=b+t)
}
