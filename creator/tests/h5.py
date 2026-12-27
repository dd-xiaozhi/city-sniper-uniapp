"""Replay reference.mjs through a browser. A build run serves only the supplied Cocos web-mobile files."""
import argparse
import hashlib
import json
import os
import shutil
from pathlib import Path
from playwright.sync_api import sync_playwright
from PIL import Image, ImageChops, ImageStat
from legacy import ROOT, OLD, OUT as S03, serve

assert __debug__, 'Assertions required'
parser = argparse.ArgumentParser()
target = parser.add_mutually_exclusive_group(required=True)
target.add_argument('--legacy', action='store_true')
target.add_argument('--build', type=Path)
args = parser.parse_args()
OUT = ROOT/'output/r04/checks'
OUT.mkdir(parents=True, exist_ok=True)
for var in ('TMP', 'TEMP', 'TMPDIR'):
    os.environ[var] = str(OUT)
root = OLD if args.legacy else args.build.resolve(strict=True)
if not args.legacy:
    assert root != OLD and OLD not in root.parents
    assert (root/'index.html').is_file() and any(root.glob('application*.js')) and (root/'src').is_dir(), 'Expected Cocos web-mobile export'
    assert root.name == 'web-mobile', 'Use the real web-mobile build, not import-check'
source = OUT/'candidate.json'
if args.legacy:
    source = S03/'reference.json'
    if not source.is_file():
        source = OUT/'reference.json'
ref = json.loads(source.read_text(encoding='utf8'))
folder = OUT / ('replay' if args.legacy else 'web-mobile')
folder.mkdir(exist_ok=True)
old_keys = ['city-sniper.v1', 'webgl.city-sniper.v1']
denied = '未配置激励广告，无法补充'
# Two valid pre-existing saves in a disposable context.
sentinels = {key: json.dumps(ref['canvas']['rounds'][i+2]['progress']) for i, key in enumerate(old_keys)}
init = """
window.qaLabels=[];
for(const proto of [window.CanvasRenderingContext2D?.prototype,window.OffscreenCanvasRenderingContext2D?.prototype]){
  if(!proto)continue;
  const fill=proto.fillText;
  proto.fillText=function(s,...a){
    qaLabels.push(String(s));if(qaLabels.length>400)qaLabels.splice(0,200);
    return fill.call(this,s,...a)
  }
}
window.qaSeed=variant=>{
  let n=20261223;
  const next=()=>((n=(Math.imul(n,1664525)+1013904223)>>>0)/2**32);
  Math.random=variant==null?next:()=>{Math.random=next;return (variant+.5)/3};
};
window.qaFreeze=()=>{window.qaTime=Date.now();Date.now=()=>qaTime};
"""
if not args.legacy:
    init += """
    window.qaAudio=[];
    const start=AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start=function(...args){
      const result=start.apply(this,args);
      if(this.buffer)qaAudio.push({seconds:this.buffer.duration,state:this.context.state,
        loop:this.loop,offset:args[1]||0});
      return result
    }
    document.addEventListener('playing',e=>qaAudio.push({
      seconds:e.target.duration,state:'playing',loop:e.target.loop}),true)
    """
report = {'source': '928ad0d' if args.legacy else 'web-mobile', 'layoutHash': ref['layoutHash'],
          'modes': {}, 'visual': {}, 'errors': []}
if not args.legacy:
    report['files'] = {str(p.relative_to(root)): hashlib.sha256(p.read_bytes()).hexdigest()
                       for p in sorted(root.rglob('*')) if p.is_file() and not p.is_symlink()}


def output():
    (folder/'report.json').write_text(json.dumps(report, ensure_ascii=False, indent=2), encoding='utf8')


def reset():
    page.evaluate('qaLabels=[]')


def wait(*texts):
    try:
        page.wait_for_function('xs=>xs.every(x=>qaLabels.includes(x))', arg=list(texts), timeout=5000)
    except Exception:
        print(mode, texts, page.evaluate('qaLabels.slice(-30)'), flush=True)
        raise


def tap(x, y, *labels):
    reset()
    if args.legacy:
        page.mouse.click(x, y)
    else:
        page.touchscreen.tap(x, y)
    if labels:
        wait(*labels)


def new_round(i, x, y, *labels):
    if args.legacy:
        page.evaluate('qaSeed()')
    else:
        variant = ref[mode]['rounds'][i]['variant']
        assert variant in (0, 1, 2)
        # Reset on release so a render frame before the gesture cannot consume the layout draw.
        page.evaluate("""v=>window.addEventListener('touchend',()=>qaSeed(v),
                      {capture:true,once:true})""", variant)
    tap(x, y, *labels)


def step(ms):
    page.evaluate('ms=>{qaLabels=[]; window.qaTime+=ms}', ms)
    page.wait_for_timeout(65)


def shot(name):
    page.wait_for_timeout(75)
    filename = f'{mode}-{name}.png'
    path = folder / filename
    page.screenshot(path=path)
    with Image.open(path) as image:
        rgb = image.convert('RGB')
    assert rgb.size == (400, 800)
    assert max(ImageStat.Stat(rgb.crop((40, 180, 360, 560))).stddev) > 5, filename+' blank'
    if name.endswith('-start'):
        assert min(ImageStat.Stat(rgb.crop((0, 120, 400, 620))).stddev) > 5, filename+' missing city'
    old_path = S03/'replay'/filename
    if not old_path.is_file():
        old_path = OUT/'replay'/filename
    if not args.legacy and old_path.is_file():
        with Image.open(old_path) as old:
            reference = old.convert('RGB')
        delta = ImageChops.difference(reference, rgb)
        report['visual'][filename] = {'meanAbsRGB': ImageStat.Stat(delta).mean}
        delta.save(folder/('diff-'+filename))
    return rgb


def drag(moves):
    for dx, dy in moves:
        if not args.legacy:
            for event, sign in [('touchStart', -1), ('touchMove', 1), ('touchEnd', 0)]:
                points = [{'x':200+sign*dx/2, 'y':400+sign*dy/2}] if sign else []
                touch.send('Input.dispatchTouchEvent', {'type':event, 'touchPoints':points})
            continue
        page.mouse.move(200-dx/2, 400-dy/2)
        page.mouse.down()
        page.mouse.move(200+dx/2, 400+dy/2)
        page.mouse.up()


def stores():
    return page.evaluate('ks=>Object.fromEntries(ks.map(k=>[k,localStorage.getItem(k)]))',
                         old_keys + list(keys.values()))


def check_saved(expected):
    state = stores()
    if not args.legacy:
        assert all(state.get(k) == v for k, v in sentinels.items()), 'Legacy save changed'
    assert json.loads(state[keys[mode]]) == expected, mode
    if mode == 'webgl':
        assert json.loads(state[keys['canvas']]) == ref['canvas']['rounds'][-1]['progress']


def enter(level, reload=False):
    global touch
    if reload:
        page.reload()
    else:
        page.goto(base+route)
    if not args.legacy:
        touch = page.context.new_cdp_session(page)
        page.wait_for_function("qaLabels.includes('开始游戏')", timeout=30000)
        wait('原版', '三维', '荣誉', '武器库')
        assert not page.evaluate("qaLabels.includes('开镜')")
        if not reload and page.context == context:
            tap(48, 680, '暂未开放', '开始游戏')
            tap(154, 602, '原版', '三维')
            reset()
            wait('开始游戏')
            assert not page.evaluate("qaLabels.includes('暂未开放')")
            tap(352, 680, '暂未开放', '开始游戏')
        tap(246 if mode == 'webgl' else 154, 602, '原版', '三维', '开始游戏')
        if not reload and page.context == context:
            shot('home')
        new_round(level, 200, 680, '开镜', '射击', '05:00')
    else:
        wait('开镜', '射击')
    page.evaluate('qaFreeze()')
    if not args.legacy:
        tap(40, 27, '任务暂停', '切换原版' if mode == 'webgl' else '切换三维')
        if mode == 'canvas' and not reload and page.context == context:
            new_round(0, 278, 566, '开镜')
            tap(40, 27, '任务暂停', '切换原版')
            new_round(0, 278, 566, '开镜')
            tap(40, 27, '任务暂停', '切换三维')
        tap(200, 454, '开镜')
    wait(ref['catalog'][level]['name'], '剩余 '+str(ref['catalog'][level]['count']), '开镜')
    rect = page.locator('canvas:visible').first.bounding_box()
    assert all(abs(rect[k]-v) < 1 for k, v in dict(x=0, y=0, width=400, height=800).items()), rect
    assert len(page.frames) == 1, 'Unexpected embedded page'


def retry(i=0):
    new_round(i, 200, 510, '05:00', '开镜')


def exercises():
    tap(334, 736, '请先开镜')
    if args.legacy:
        tap(66, 662, '情报 ×0')
        tap(66, 662, '本关情报已用完')
        tap(66, 736, '视频补充')
        step(6100)
        tap(66, 736, denied)
        assert not page.evaluate("qaLabels.includes('探测 ×1')")
    step(300000)
    wait('时间耗尽')
    tap(200, 454, denied, '时间耗尽')
    log['adDenied'] = True
    shot('no-revive')
    retry()
    tap(40, 27, '任务暂停')
    tap(138, 566, '选择关卡', '未解锁', '金币  0')
    tap(200, 366)
    tap(200, 557, '任务暂停')
    retry()


def check_tools():
    tools = [('情报 ×2', 66, 662), ('探测 ×2', 66, 736), ('凝时 ×1', 334, 610)]
    if mode == 'webgl':
        tools.extend([('热成像 ×1', 75, 610), ('诱饵 ×1', 78, 557)])
    log['deniedTools'] = []
    for label, x, y in tools:
        wait(label)
        if label == '诱饵 ×1':
            tap(199, 610, '肉块', '看视频使用')
        tap(x, y, denied)
        # Let the previous notice expire before testing another button with identical text.
        step(1800)
        wait(label, '剩余 7', '开镜')
        assert not page.evaluate('text=>qaLabels.includes(text)', denied), label
        log['deniedTools'].append(label)


def traffic():
    if args.legacy:
        tap(334, 610, '凝时 4.0s')
    else:
        check_tools()
    tap(40, 27, '任务暂停')
    retry(1)
    flow = ref[mode]['flow']
    drag(flow['moves'])
    tap(200, 736, '退镜')
    step(7250)
    shot('vehicle')
    tap(334, 736, '被车辆挡住', '剩余 7', '上弹中')
    step(100)
    tap(40, 27, '任务暂停', '04:53', '上弹中')
    paused = shot('pause')
    step(5000)
    delta = ImageChops.difference(paused, shot('pause-after'))
    log['pausePeakRGB'] = max(high for low, high in delta.getextrema())
    assert log['pausePeakRGB'] <= 1, 'Scene moved during pause'
    tap(200, 454, '04:53', '上弹中', '剩余 7')
    reset()
    page.evaluate("""()=>{Object.defineProperty(document,'hidden',{configurable:true,value:true});
      document.dispatchEvent(new Event('visibilitychange'))}""")
    wait('任务暂停')
    hidden = shot('hidden')
    step(5000)
    delta = ImageChops.difference(hidden, shot('hidden-after'))
    log['hiddenPeakRGB'] = max(high for low, high in delta.getextrema())
    assert log['hiddenPeakRGB'] <= 1, 'Scene moved while hidden'
    page.evaluate("""()=>{delete document.hidden;document.dispatchEvent(new Event('visibilitychange'))}""")
    tap(200, 454, '04:53', '上弹中', '剩余 7')
    step(1099)
    wait('上弹中', '剩余 7')
    tap(334, 736)
    step(1)
    wait('射击', '剩余 7')
    tap(334, 736, '剩余 6', '命中  豹子' if args.legacy else flow['clearNotice'], '上弹中')
    log['vehicleAndReload'] = {'blockedAtMs':7250, 'lockedAtMs':1199, 'hitAtMs':1200}
    shot('clear')
    tap(40, 27, '任务暂停')
    retry(1)


def complete(i):
    row = ref[mode]['rounds'][i]
    level = ref['catalog'][min(i, 9)]
    if not args.legacy:
        log.setdefault('variants', []).append(row['variant'])
    assert len(row['shots']) == level['count']
    wait(level['name'], '剩余 '+str(level['count']), '05:00')
    shot(f'{i+1:02}-start')
    for j, target in enumerate(row['shots']):
        drag(target['moves'])
        tap(200, 736, '退镜')
        step(300)
        if i == 1:
            shot(target['id'])
        try:
            tap(334, 736, target['notice'], '剩余 '+str(target['left']), '上弹中')
        except Exception:
            print('Shot failed', mode, row.get('variant'), target['id'], target['type'], target['moves'], flush=True)
            raise
        log['hits'].append(target['id'])
        if target['left']:
            tap(200, 736, '开镜')
        step(950)
    wait('任务完成', '★★★   金币 +'+str(row['result']['coins']), '100%')
    check_saved(row['progress'])
    shot(f'{i+1:02}-win')
    log['coins'].append(row['progress']['coins'])
    print(mode, level['name'], log['coins'][-1], flush=True)
    output()


def run():
    enter(0)
    exercises()
    for i in range(10):
        if i:
            new_round(i, 200, 454, ref['catalog'][i]['name'])
        if i == 1:
            traffic()
        complete(i)
    if not args.legacy:
        log['audio'] = page.evaluate('qaAudio')
        output()
    enter(9, reload=True)
    check_saved(ref[mode]['rounds'][9]['progress'])
    tap(40, 27, '任务暂停')
    tap(138, 566, '选择关卡', '3 / 3', '金币  2315')
    new_round(10, 200, 366, '终夜守望')
    complete(10)
    if not args.legacy and mode == 'webgl':
        new_round(10, 200, 510, '终夜守望')
        tap(40, 27, '切换原版')
        new_round(9, 278, 566, '终夜守望', '开镜')
        tap(40, 27, '切换三维')
        check_saved(ref[mode]['rounds'][10]['progress'])
        log['switchedBack'] = True
    assert len(log['hits']) == 117
    assert not report['errors'], report['errors']


def broken_storage(at_boot):
    page.add_init_script("""for (const method of ['getItem','setItem']){
      const original=Storage.prototype[method]
      Storage.prototype[method]=function(key,...args){
        if(%s || key.includes('city-sniper.v1'))throw new DOMException('QA','SecurityError')
        return original.call(this,key,...args)
      }
    }""" % json.dumps(at_boot))
    enter(0)
    tap(40, 27, '任务暂停')
    retry()
    case = 'boot' if at_boot else 'save'
    warning = page.evaluate("qaLabels.includes('本地进度未保存')")
    log[case+'Warning'] = warning
    if not warning:
        report.setdefault('differences',[]).append(mode+' '+case+' missing save warning')
    if not args.legacy:
        page.screenshot(path=folder/(mode+'-'+case+'-warning.png'))
    drag(ref[mode]['rounds'][0]['shots'][0]['moves'])
    page.touchscreen.tap(200, 736)
    wait('退镜')
    step(300)
    page.touchscreen.tap(334, 736)
    wait('剩余 2', '上弹中')
    if at_boot:
        shot('storage-denied')
    log[case+'DeniedHit'] = True
    assert not report['errors'], report['errors']


with serve(root) as base, sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=shutil.which('chrome.exe'), args=['--disable-background-networking'])
    report['browser'] = browser.version
    settings = dict(viewport={'width':400,'height':800}, service_workers='block', has_touch=True)
    context = browser.new_context(**settings)
    context.add_init_script(init)
    keys = dict(zip(('canvas','webgl'), old_keys)) if args.legacy else {
        mode:'creator.'+mode+'.city-sniper.v1' for mode in ('canvas','webgl')}
    if not args.legacy:
        context.add_init_script("""if (!sessionStorage.qaSeeded) {
          for(const [key,value] of Object.entries(%s))localStorage.setItem(key,value);
          sessionStorage.qaSeeded='1'
        }""" % json.dumps(sentinels))

    def local_only(r):
        if r.request.url.startswith(base):
            r.continue_()
        else:
            report['errors'].append('Non-local request blocked')
            r.abort()

    def listen(p):
        p.on('pageerror', lambda e: report['errors'].append(str(e)[:300]))
        p.on('console', lambda m: report.setdefault('consoleErrors', []).append(m.text[:600])
             if m.type == 'error' else None)

    context.route('**/*', local_only)
    try:
        for mode in ('canvas', 'webgl'):
            log = report['modes'][mode] = {'hits':[], 'coins':[], 'passed':False}
            route = '3d.html' if args.legacy and mode == 'webgl' else ''
            if mode == 'canvas':
                page = context.new_page()
                listen(page)
            run()
            for at_boot in (True, False):
                fault = browser.new_context(**settings)
                fault.add_init_script(init)
                fault.route('**/*', local_only)
                main, page = page, fault.new_page()
                listen(page)
                broken_storage(at_boot)
                fault.close()
                page = main
            log['passed'] = log['bootWarning'] and log['saveWarning']
    except Exception:
        if not page.is_closed():
            page.screenshot(path=folder/(mode+'-failure.png'))
        raise
    finally:
        output()
        browser.close()
assert not report.get('differences'), report.get('differences')
print('PASS', report['source'], 'two campaigns, replay and isolated saves')
