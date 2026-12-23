"""Run with the project preview on localhost:8080. Uses only installed Chrome and Playwright."""
import math
import shutil
import sys
from pathlib import Path
from playwright.sync_api import sync_playwright

out=Path(__file__).resolve().parents[2] / 'output/playwright'
compiled='--h5' in sys.argv
url='http://127.0.0.1:8081/#/pages/lab/index' if compiled else 'http://127.0.0.1:8080/3d.html'
if compiled:out=out/'h5'
out.mkdir(parents=True,exist_ok=True)
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=shutil.which('chrome.exe'),args=['--disable-background-networking'])
    page=browser.new_page(viewport={'width':400,'height':800})
    errors=[]
    page.on('pageerror',lambda error:errors.append(str(error)))
    page.add_init_script("""window.ms=0;Date.now=()=>ms;
        const fill=CanvasRenderingContext2D.prototype.fillText;
        window.labels=[];
        CanvasRenderingContext2D.prototype.fillText=function(...a){labels.push(a[0]);return fill.apply(this,a)}""")
    page.goto(url)
    page.wait_for_function("labels.includes('晴湾街区')")
    assert page.locator('canvas').count()==2
    for canvas in page.locator('canvas').all():
        assert canvas.bounding_box()==dict(x=0,y=0,width=400,height=800)
    print(page.evaluate("document.querySelector('canvas').getContext('webgl').getParameter(7938)"),flush=True)
    def shot(name):
        page.screenshot(path=out/('gl-'+name+'.png'))
    shot('city')
    def step(ms):
        page.evaluate('n=>window.ms+=n',ms)
        page.wait_for_timeout(65)
    click=page.mouse.click
    click(40,32)
    step(3000)
    click(200,454)
    click(66,736)
    shot('scan')
    assert page.evaluate("labels.some(l=>String(l).includes('目标在'))")
    step(6100)  # 远景和瞄镜对照图不带探测标记。
    reference=browser.new_page()
    reference.goto('http://127.0.0.1:8080/')
    levels=reference.evaluate("async()=>(await import('/game/model.js')).levels")
    market_height=reference.evaluate("""async()=>{
      const {start}=await import('/game/model.js')
      const {targetPoint}=await import('/game3d/camera.js')
      return start(1).targets.map(t=>targetPoint(t)[1]*10)
    }""")
    for i,level in enumerate(levels):
        if i:
            click(200,454)
            if i==3:shot('dusk')
        yaw,pitch=0,math.atan2(11,35)
        f=200/math.tan(math.radians(27.5))
        for j,target in enumerate(level['targets']):
            x,y=target[2:4]
            if len(target)>5 and 'radius' in target[5]:
                x+=target[5]['radius']*math.sin(2*math.pi*(j*1.25+.3)/target[5]['period'])
            a=math.atan2(x,350-y)
            b=math.atan2(120-market_height[j] if i==1 else 110,math.hypot(x,350-y))
            # 单次手势使用同一初始俯角，以免把相机旋转当作平面位移。
            dx=(yaw-a)*f*math.cos(pitch)
            dy=(pitch-b)*f
            page.mouse.move(200,400)
            page.mouse.down()
            page.mouse.move(200+dx,400+dy)
            page.mouse.up()
            yaw,pitch=a,b
            if i==0:shot(target[1]+'-far')
            click(200,736)
            step(300)
            if i==0:shot(target[1])
            page.evaluate('labels=[]')
            click(334,736)
            assert page.evaluate("n=>labels.includes('剩余 '+n)",len(level['targets'])-j-1),(target,page.evaluate('labels.slice(-15)'))
            if i==0 and j==0:shot('hit')
            click(200,736)
            step(950)
        assert page.evaluate("labels.includes('任务完成')"),i
        print('Cleared',i+1,flush=True)
    shot('win')
    assert page.evaluate("JSON.parse(localStorage.getItem('webgl.city-sniper.v1')).best.every(n=>n===3)")
    assert page.evaluate("localStorage.getItem('city-sniper.v1')===null")
    page.reload()
    page.wait_for_function("labels.includes('终夜守望')")
    # 像素差分直接调用源码渲染器，和上方实际页面的鼠标通关分开验证。
    samples=reference.evaluate("""async()=>{
      const {start,levels,species}=await import('/game/model.js')
      const {createRenderer}=await import('/game3d/renderer.js')
      const {project,targetPoint}=await import('/game3d/camera.js')
      const canvas=document.createElement('canvas')
      canvas.width=400;canvas.height=800
      const renderer=createRenderer(canvas),gl=canvas.getContext('webgl')
      const list=[]
      for(const i of levels.keys()){
        const g=start(i,0)
        for(const t of g.targets){
          g.x=t.x;g.y=t.y
          const [x,y,z]=targetPoint(t)
          g.yaw=Math.atan2(x,-z)
          g.pitch=Math.atan2(12-y,Math.hypot(x,z))
          for(g.zoom of [1,2.6]){
            function pixels(down){
              t.down=down
              renderer.draw(g)
              const p=new Uint8Array(240*180*4)
              gl.readPixels(80,310,240,180,gl.RGBA,gl.UNSIGNED_BYTE,p)
              return p
            }
            const bg=pixels(true),fg=pixels(false)
            // 把各部位边界投影到取样窗，检查两端的轮廓是否随倍率消失或显色。
            const size=species[t.type].meshScale*t.size
            const edge=u=>200*t.dir*project(g,t.support==='planter'?[x,y,z-t.dir*u*size]:[x+t.dir*u*size,y,z],.5)[0]
            const tail=edge(-1.33),head=edge(.88)
            const regions=[[],[],[]]
            const palette=new Map()
            for(let p=0;p<bg.length;p+=4){
              const d=Math.max(...[0,1,2].map(k=>Math.abs(fg[p+k]-bg[p+k])))
              if(d<=1)continue
              const u=(p/4%240+.5-120)*t.dir
              regions[u<tail?0:u>head?2:1].push(d)
              if(i===1){
                const key=bg.slice(p,p+3).join(',')
                palette.set(key,(palette.get(key)||0)+1)
              }
            }
            if(i===1){
              const base=[...palette].sort((a,b)=>b[1]-a[1])[0][0].split(',').map(Number)
              const center=(90*240+120)*4
              // 在实体背后插入黑白窄条。无动物时必须可见，躯干内部不应有任何改变。
              const cars=g.traffic.cars
              const gap=t.lamp||t.support==='mural'?0.15:t.support==='awning'?5:16
              function stripe(color,down){
                g.traffic.cars=[{x:t.x*(1+gap/(350-t.y)),y:t.y-gap,slope:0,parts:[[0,-20,8,280,.1,color]]}]
                return pixels(down)
              }
              const dark=stripe('#000000',true),bright=stripe('#ffffff',true)
              const black=stripe('#000000',false),white=stripe('#ffffff',false)
              g.traffic.cars=cars
              if(bright[center]-dark[center]<40)throw Error(t.id+' 测试窄条未覆盖瞄点')
              for(let row=-1;row<=1;row++){
                const p=center+row*960-4
                for(let j=p;j<p+12;j++){
                  if(black[j]!==white[j]||black[j]!==fg[j])throw Error(t.id+' 躯干透底')
                }
              }
              if(base.some((v,k)=>Math.abs(fg[center+k]-v)>34))throw Error(t.id+' 偏离背景主色 '+base)
              // 至少三档不同的实体明暗，排除单色剪影和抗锯齿边缘。
              const shades=new Set()
              for(let j=0;j<fg.length;j+=4){
                if(bright[j]-dark[j]>150&&white[j]===black[j]&&fg[j]===black[j])shades.add(fg[j])
              }
              if(shades.size<3)throw Error(t.id+' 缺少轮廓细节')
            }
            list.push([t.id,g.zoom,regions.map(a=>[a.length,Math.max(...a),
              Math.round(a.reduce((s,v)=>s+v,0)/a.length)])])
          }
        }
      }
      renderer.destroy()
      if(gl.getError()!==gl.NO_ERROR)throw Error('WebGL error')
      return list
    }""")
    reference.close()
    print('Source WebGL animal pixel checks',len(samples),samples[:20])
    assert len(samples)==2*sum(len(l['targets']) for l in levels)
    for name,zoom,regions in samples:
        for part,(n,peak,mean) in zip(['tail','body','head'],regions):
            if name.startswith('T2-'):
                assert n>=3 and peak>=4,(name,zoom,part,n,peak,mean)
            else:
                assert n>=3 and 3<=mean<=16 and peak<=34,(name,zoom,part,n,peak,mean)
    assert not errors,errors
    # 使用单独浏览器上下文，真实计时下通过触控事件找首关狮子。
    page=browser.new_page(viewport={'width':320,'height':568},has_touch=True)
    page.on('pageerror',lambda e:errors.append(str(e)))
    page.add_init_script("""const fill=CanvasRenderingContext2D.prototype.fillText;
        window.labels=[];
        CanvasRenderingContext2D.prototype.fillText=function(...a){labels.push(a[0]);return fill.apply(this,a)}""")
    page.goto(url)
    page.wait_for_function("labels.includes('晴湾街区')")
    session=page.context.new_cdp_session(page)
    for kind,x,y in [('touchStart',112,254),('touchMove',191,270),('touchEnd',0,0)]:
        session.send('Input.dispatchTouchEvent',{'type':kind,'touchPoints':[] if kind=='touchEnd' else [{'x':x,'y':y}]})
    page.touchscreen.tap(160,517)
    page.wait_for_timeout(350)
    shot('touch')
    page.touchscreen.tap(267,517)
    assert page.evaluate("labels.includes('剩余 2')")
    assert not errors,errors
    page.add_init_script("""const get=HTMLCanvasElement.prototype.getContext;
        HTMLCanvasElement.prototype.getContext=function(t,...a){return t==='webgl'?null:get.call(this,t,...a)}""")
    page.reload()
    page.get_by_text('打开原版').click()
    page.wait_for_function("labels.includes('剩余 3')")
    assert page.locator('canvas').count()==1 and page.evaluate("labels.includes('剩余 3')")
    print('Touch and WebGL fallback passed')
    browser.close()
