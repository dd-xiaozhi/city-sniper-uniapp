"""改编版 D：实际页面的三种动物、HUD、声音播放及资源降级。"""
from pathlib import Path
import math
import shutil
import sys
from playwright.sync_api import sync_playwright

built = '--h5' in sys.argv
base = 'http://127.0.0.1:8081/' if built else 'http://127.0.0.1:8080/'
out = Path(__file__).resolve().parents[2] / 'output/playwright' / ('h5' if built else '') / 'acceptance'
out.mkdir(parents=True, exist_ok=True)
with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=shutil.which('chrome.exe'), args=['--disable-background-networking'])
    errors = []
    for lab in [False, True]:
        route = 'lab' if lab else 'index'
        url = base + (f'#/pages/{route}/index' if built else '3d.html' if lab else '')
        page = browser.new_page()
        page.on('pageerror', lambda error: errors.append(str(error)))
        page.add_init_script("""window.texts=new Set();window.played=[];
          const fill=CanvasRenderingContext2D.prototype.fillText
          CanvasRenderingContext2D.prototype.fillText=function(s,x,y,...a){
            texts.add(String(s))
            return fill.call(this,s,x,y,...a)
          }
          const play=HTMLMediaElement.prototype.play
          HTMLMediaElement.prototype.play=function(){
            this.onplaying=()=>played.push(this.src.split('/').pop())
            return play.call(this)
          }""")
        for w,h in [(320,568),(390,844)]:
            page.set_viewport_size({'width':w,'height':h})
            scale=w/400
            def tap(x,y):
                page.mouse.click(x*scale,h+y*scale)
            for kind,x,y in [('lion',-115,-65),('leopard',95,135),('dog',263,15)]:
                page.goto(url)
                page.wait_for_function("texts.has('剩余 3')&&texts.has('×1')&&texts.has('开镜')&&texts.has('射击')")
                for rect in page.locator('canvas').all():
                    assert rect.bounding_box()==dict(x=0,y=0,width=w,height=h)
                if lab:
                    f=200/math.tan(math.radians(27.5))
                    pitch=math.atan2(110,350)
                    dx=-math.atan2(x,350-y)*f*math.cos(pitch)
                    dy=(pitch-math.atan2(110,math.hypot(x,350-y)))*f
                else:
                    dx,dy=-x,-y
                page.mouse.move((200-dx/2)*scale,h/2-dy*scale/2)
                page.mouse.down()
                page.mouse.move((200+dx/2)*scale,h/2+dy*scale/2)
                page.mouse.up()
                for view in ['far','scope']:
                    if view=='scope':
                        tap(200,-64)
                        page.wait_for_function("texts.has('退镜')")
                        page.wait_for_timeout(330)
                    page.screenshot(path=out/f'{route}-{w}-{kind}-{view}.png')
                tap(334,-64)
                page.wait_for_function("texts.has('剩余 2')")
                page.wait_for_function("k=>played.includes('street.mp3')&&played.includes('rifle.mp3')&&played.includes(k+'-hit.mp3')&&played.includes(k+'-down.mp3')",arg=kind,timeout=4000)
                page.goto('about:blank')
            print(route,w,h,'three species, both views, hits and audio OK',flush=True)
        page.goto(url)
        page.wait_for_function("texts.has('剩余 3')")
        tap(66,-138)
        page.wait_for_function("played.includes('lion-idle.mp3')",timeout=4000)
        missing=[]
        def fail_audio(request):
            missing.append(request.request.url)
            request.abort()
        page.route('**/static/sfx/*.mp3',fail_audio)
        page.reload()
        page.wait_for_function("texts.has('剩余 3')")
        tap(66,-138)
        page.wait_for_function("texts.has('情报 ×0')")
        page.wait_for_timeout(300)
        assert missing and not page.evaluate('played')
        tap(200,-64)
        page.wait_for_function("texts.has('退镜')")
        page.add_init_script("""const get=HTMLCanvasElement.prototype.getContext
          HTMLCanvasElement.prototype.getContext=function(t,...a){return t==='2d'?null:get.call(this,t,...a)}""")
        page.reload()
        page.get_by_text('无法创建 Canvas 2D 画布').wait_for(timeout=5000)
        assert not errors,errors
        print(route,'missing audio and 2D context handled',flush=True)
        page.close()
    browser.close()
