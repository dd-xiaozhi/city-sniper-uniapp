// 坐标同时用于平面和透视街区。远街、车道、河岸错开，给巡逻和长尾留出空间。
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
  const targets=i===0?[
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
  return {name,seconds:300,par:i?95+i*12:90,accuracy:.65+i*.02,reward,scene,avenue,targets}
})
