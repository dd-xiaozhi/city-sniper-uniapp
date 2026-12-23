from pathlib import Path
from playwright.sync_api import sync_playwright
import math
import shutil
import sys
compiled='--h5' in sys.argv
url='http://127.0.0.1:8081/#/pages/index/index' if compiled else 'http://127.0.0.1:8080/'
root=Path(__file__).resolve().parents[2]
out=root/'output/playwright'
if compiled:out=out/'h5'
out.mkdir(parents=True,exist_ok=True)
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=shutil.which('chrome.exe'),args=['--disable-background-networking'])
    for w,h in [(400,800),(320,568),(1440,900)]:
        page=browser.new_page(viewport={'width':w,'height':h},has_touch=w==320)
        errors=[]
        page.on('pageerror',lambda e:errors.append(e))
        page.add_init_script("""window.offset=0; const now=Date.now;Date.now=()=>now()+offset;
        const f=CanvasRenderingContext2D.prototype.fillText;
        window.labels=[];
        CanvasRenderingContext2D.prototype.fillText=function(...a){labels.push(a[0]);return f.apply(this,a)}""")
        page.goto(url)
        page.wait_for_function("labels.includes('晴湾街区')")
        box=page.locator('canvas').bounding_box()
        assert box['y']>=0 and box['y']+box['height']<=h,box
        print(box)
        def shot(n):
            page.wait_for_timeout(260)
            page.locator('canvas').screenshot(path=out/(n+'.png'))
        shot(str(w))
        if w==320:
            page.touchscreen.tap(160,517)
            shot('touch')
        if w==400:
            click=page.mouse.click
            def drag(x,y,dx,dy):
                page.mouse.move(x,y)
                page.mouse.down()
                page.mouse.move(x+dx,y+dy)
                page.mouse.up()
            drag(160,300,115,65)
            click(200,736)
            shot('aim')
            click(334,736)
            shot('hit')
            click(200,736)
            page.wait_for_timeout(750)
            drag(300,460,-210,-200)
            click(200,736)
            page.wait_for_timeout(300)
            click(334,736)
            click(200,736)
            page.wait_for_timeout(930)
            drag(300,320,-168,120)
            click(200,736)
            page.wait_for_timeout(300)
            click(334,736)
            page.wait_for_timeout(930)
            shot('win')
            assert page.evaluate("labels.includes('任务完成') && labels.includes('命中  狮子')")
            click(200,454)
            shot('level2')
            page.reload()
            page.wait_for_timeout(200)
            assert page.evaluate("labels.includes('灯下踪影')")
            click(40,32)
            click(200,566)
            shot('map')
            assert page.evaluate("labels.includes('金币  125')")
            click(318,557)
            assert page.evaluate("labels.includes('2 / 3')")
            page.evaluate("labels=[]")
            click(200,306)
            click(82,557)
            assert page.evaluate("labels.includes('1 / 3')"), '锁定关卡不应进入'
            click(200,557)
            shot('pause')
            click(200,510)
            shot('retry')
            assert page.evaluate("labels.includes('灯下踪影') && labels.includes('任务暂停')")
            click(66,662)
            shot('intel')
            assert page.evaluate("labels.some(s=>s.includes('黄色灯箱'))")
            drag(40,360,164,21)
            drag(90,360,164,21)
            click(200,736)
            shot('lamp')
            click(334,736)
            shot('reveal')
            assert page.evaluate("labels.includes('命中  豹子')")
            page.evaluate('labels=[];offset+=301000')
            shot('lose')
            assert page.evaluate("labels.includes('时间耗尽')")
            click(200,510)
            page.evaluate('labels=[]')
            click(334,610)
            shot('focus')
            assert page.evaluate("labels.some(s=>s.startsWith('凝时 3.'))")
            click(66,736)
            page.evaluate('offset+=7000')
            page.wait_for_timeout(150)
            page.evaluate('labels=[]')
            click(66,736)
            shot('ads')
            assert page.evaluate("labels.includes('未配置激励广告，无法补充')")
            assert page.evaluate("!labels.includes('凝时 ×1')")
            # 固定每次瞄准时的游戏时间，按巡逻配置计算落点。仅用鼠标操作游戏。
            page.evaluate("window.testMs=Date.now();Date.now=()=>testMs")
            def step(ms):
                page.evaluate('ms=>{testMs+=ms}',ms)
                page.wait_for_timeout(55)
            click(40,32)
            click(200,510)
            # 读取关卡坐标作为预期值，不使用预览页操控编译产物。
            reference=browser.new_page()
            reference.goto('http://127.0.0.1:8080/')
            levels=reference.evaluate('async ()=>(await import("/game/model.js")).levels')
            market_y=reference.evaluate('''async()=>{
              const {start,aimY}=await import('/game/model.js')
              return start(1).targets.map(aimY)
            }''')
            reference.close()
            assert len(levels)==10
            def progress():
                return page.evaluate("JSON.parse(localStorage.getItem('city-sniper.v1'))")
            def complete(index):
                targets=levels[index]['targets']
                x=y=elapsed=0
                for n,target in enumerate(targets):
                    tx,ty=target[2:4]
                    if index==1:
                        ty=market_y[n]
                    if len(target)>5 and 'radius' in target[5]:
                        tx+=target[5]['radius']*math.sin(2*math.pi*(elapsed+300)/(1000*target[5]['period']))
                    steps=math.ceil(max(abs(tx-x),abs(ty-y))/180)
                    for _ in range(steps):
                        drag(200,400,(x-tx)/steps,(y-ty)/steps)
                    x,y=tx,ty
                    click(200,736)
                    step(300)
                    page.evaluate("labels=[]")
                    click(334,736)
                    assert page.evaluate("n=>labels.includes('剩余 '+n)",len(targets)-n-1), (
                        index+1,target,page.evaluate('labels.slice(-15)'))
                    click(200,736)
                    step(950)
                    elapsed+=1250
                assert page.evaluate("labels.includes('任务完成')"), index
                assert progress()['best'][index]==3
            for index in range(1,10):
                if index>1:
                    click(200,454)
                    shot('level'+str(index+1))
                complete(index)
                shot('win'+str(index+1))
                print('Cleared',index+1,flush=True)
            saved=progress()
            assert saved['unlocked']==9 and saved['best']==[3]*10
            assert saved['coins']==sum(l['reward']+75 for l in levels)
            page.reload()
            page.wait_for_function("labels.includes('终夜守望')")
            assert progress()==saved
            assert page.evaluate("name=>labels.includes(name)&&labels.includes('10')",levels[9]['name'])
            page.evaluate("window.testMs=Date.now();Date.now=()=>testMs")
            click(40,32)
            click(200,566)
            shot('map3')
            assert page.evaluate("labels.includes('3 / 3')&&!labels.includes('010')")
            for x,num in [(82,2),(82,1),(318,2),(318,3)]:
                page.evaluate("labels=[]")
                click(x,557)
                assert page.evaluate("n=>labels.includes(n+' / 3')",num)
            page.evaluate("labels=[]")
            click(200,366)
            assert page.evaluate("name=>labels.includes(name)&&!labels.includes('选择关卡')",levels[9]['name'])
            assert progress()==saved
            complete(9)
            replay=progress()
            assert replay['coins']==saved['coins']+levels[9]['reward']+75
            assert replay['best']==saved['best'] and replay['unlocked']==9
            print('Save, pagination and final replay passed',flush=True)
        if w==1440:
            page.set_viewport_size({'width':390,'height':844})
            page.mouse.click(195,782)
            page.wait_for_timeout(300)
            assert page.evaluate("labels.includes('退镜')")
        if w==320:
            session=page.context.new_cdp_session(page)
            def touch(kind,x,y):
                session.send('Input.dispatchTouchEvent',{'type':kind,'touchPoints':[] if kind=='touchEnd' else [{'x':x,'y':y}]})
            touch('touchStart',50,180)
            touch('touchMove',289,315)
            touch('touchEnd',256,309)
            page.touchscreen.tap(267,517)
            page.wait_for_timeout(250)
            assert page.evaluate("labels.includes('剩余 2')")
        assert not errors,errors
        page.close()
    browser.close()
