"""在本机 Chrome 比较实际街景与移除该动物的相同街景。"""
from pathlib import Path
import shutil
from playwright.sync_api import sync_playwright

out = Path(__file__).resolve().parents[2] / 'output/playwright'
out.mkdir(parents=True, exist_ok=True)
with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=shutil.which('chrome.exe'), args=['--disable-background-networking'])
    page = browser.new_page(viewport={'width':400,'height':800})
    page.goto('http://127.0.0.1:8080/')
    result = page.evaluate("""async()=>{
      const {brushes}=await import('/game/art.js')
      const {start,levels,species,depth,aimY}=await import('/game/model.js')
      const canvas=document.createElement('canvas')
      canvas.width=360
      canvas.height=180
      const ctx=canvas.getContext('2d',{willReadFrequently:true})
      const {world}=brushes(ctx)
      const results=[]
      for(let i=0;i<levels.length;i++){
        const g=start(i,0)
        for(const t of g.targets){
          g.x=t.x
          g.y=aimY(t)
          for(const z of [1,2.6]){
            function render(down){
              t.down=down
              g.zoom=z
              ctx.setTransform(z,0,0,z,180-g.x*z,90-g.y*z)
              world(g)
              return ctx.getImageData(0,0,360,180).data
            }
            const bg=render(true),animal=render(false)
            const k=z*depth(t.y)*species[t.type].scale*t.size
            const regions=[[],[],[]]
            for(let p=0;p<bg.length;p+=4){
              const x=((p/4)%360-180)*t.dir/k
              const d=(Math.abs(animal[p]-bg[p])+Math.abs(animal[p+1]-bg[p+1])+Math.abs(animal[p+2]-bg[p+2]))/3
              if(d>1)regions[x < -19?0:x>7?2:1].push(d)
            }
            results.push([t.id,z,regions.map(a=>[a.length,Math.round(a.reduce((s,d)=>s+d,0)/a.length),Math.round(Math.max(...a))])])
          }
        }
      }
      return results
    }""")
    for name,z,regions in result:
        if name in ['L1','P1','D1'] or name.startswith('T2-'):
            print(name,z,'tail/body/head [pixels, mean, peak]:',regions)
        for count,mean,peak in regions:
            assert count>=3 and 2<=mean<=15 and peak<=36,(name,z,regions)
    print('Animal views checked:',len(result))
    for kind,x,y in [('lion',-115,-65),('leopard',95,135),('dog',263,15)]:
        page.reload()
        page.mouse.move(200+x/2,400+y/2)
        page.mouse.down()
        page.mouse.move(200-x/2,400-y/2)
        page.mouse.up()
        for view in ['far','scope']:
            if view=='scope':
                page.mouse.click(200,736)
                page.wait_for_timeout(330)
            page.screenshot(path=out/(kind+'-'+view+'.png'))
    browser.close()
