// 健身者左手平托，掌面中心同时是小狮子的支撑点。
const trainer={x:71,y:214,action:'balance',shirt:'#dc4942',pants:'#244462',palm:36}
const market={
  bounds:[-490,490,-285,238],
  covers:[[-446,132,64,23],[145,152,64,23],[-257,193,64,23]],
  road:[[-900,61],[-494,61],[-396,27],[-263,27],[-170,61],[-90,54],[90,7],[170,0],[900,0]],
  branch:-62,
  front:-106,
  lamps:[{x:-328,y:-16,copy:'花开了'},{x:355,y:-65,copy:'刚出炉'}],
  people:[
    {x:-242,y:-40,action:'shop',shirt:'#73558f',pants:'#313957'},
    {x:-213,y:-46,action:'carry',shirt:'#ffbe4c',pants:'#196568'},
    {x:222,y:-67,action:'sip',shirt:'#258c87',pants:'#283b56'},
    {x:251,y:-66,action:'shop',shirt:'#e56c47',pants:'#593650'},
    {x:-46,y:198,action:'reach',shirt:'#119490',pants:'#2e4158'},
    {x:4,y:210,action:'lift',shirt:'#f5aa31',pants:'#523c68'},
    trainer
  ],
  trees:[[-475,-70],[-272,-53],[-146,-62],[187,-72],[482,-70],[-263,132],[392,114],[-109,204],[188,240]],
  // 中心、宽、高、外墙、招牌、店名。10 单位对应 WebGL 世界中的 1 米。
  shops:[
    [-622,170,162,'#7899aa','#24596b','NORTH'],
    [-442,184,212,'#cf795b','#922f43','RUBY'],
    [-230,224,192,'#f0bd78','#17696b','花市  /  FLORA'],
    [83,178,244,'#75b7ae','#b13d36','灯   市   ·   02'],
    [234,118,136,'#e98e6d','#294468','CAFE'],
    [382,174,183,'#f7c37b','#247267','金  禾'],
    [572,196,219,'#7795ad','#84384e','ATELIER']
  ],
  targets:[
    ['T2-1','leopard',-328,-16,1,{support:'lamp',stance:'rest',lamp:true,blend:.9765,glintScale:2.3,elevation:14,place:'西街黄色灯箱'}],
    ['T2-2','dog',250,108,1,{support:'street',stance:'walk',blend:.969,radius:48,period:12.5,elevation:0,place:'东街步道'}],
    ['T2-3','lion',-201,-104,1,{support:'mural',stance:'curl',blend:.9784,shadeRed:32,elevation:97,place:'花市墙绘'}],
    ['T2-4','leopard',96,-96,-1,{support:'awning',stance:'rest',blend:.969,elevation:65,place:'钟楼遮阳篷'}],
    ['T2-5','dog',-414,146,1,{support:'planter',stance:'sit',blend:.969,elevation:0,place:'西侧花箱后'}],
    ['T2-6','lion',trainer.x-23,trainer.y,-1,{support:'plaza',carrier:'palm',stance:'stand',size:.32,blend:.968,elevation:trainer.palm,place:'广场健身者掌心'}],
    ['T2-7','leopard',382,-117,-1,{support:'roof',stance:'rest',blend:.976,elevation:183,place:'金禾屋顶'}]
  ]
}
const spots=[
  [-247,12],[202,-69],[-36,133],[93,-67],[-117,17],[220,133],[5,-68],
  [253,12],[-259,132],[112,18],[-248,-67],[52,133],[-112,-67],[0,14],[288,-65]
]
const districts=[
  ['晴湾街区',0,32,50],['灯下踪影',1,-128,80],['港湾巡猎',2,141,100],
  ['暮色追踪',3,-48,125],['犬群穿行',0,-60,150],['港口迷踪',2,-106,170],
  ['午夜巡逻',3,114,190],['斑影街巷',1,-75,210],['码头警报',2,20,230],['终夜守望',3,68,260]
]
export const levels=districts.map(([name,scene,avenue,reward],i)=>{
  const targets=i===1?market.targets:i===0?[
    ['L1','lion',-115,-65,1],['P1','leopard',95,135,-1],['D1','dog',263,15,-1]
  ]:spots.slice(0,6+i).map(([x,y],j)=>{
    const type=i===4?'dog':i===6?'leopard':['lion','leopard','dog'][(i+j)%3]
    const options={blend:.96+i*.0004}
    if(j===0||j===6&&i>=4||j===11&&i>=7)options.lamp=true
    if(j===1||j===4&&i>=3||j===7&&i>=6||j===8&&i>=8){
      options.radius=18+i
      options.period=13-i*.5
    }
    return ['T'+(i+1)+'-'+(j+1),type,x,y,j%2?-1:1,options]
  })
  return {name,seconds:300,par:i?95+i*12:90,accuracy:.65+i*.02,reward,scene,avenue,targets,layout:i===1?market:null}
})
