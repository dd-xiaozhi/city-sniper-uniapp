"""Probe a completed export without changing game time, storage or drawing APIs."""
from legacy import ROOT, serve
from PIL import Image, ImageChops
from playwright.sync_api import sync_playwright
from pathlib import Path
import os, sys, shutil, json

OUT = ROOT/'output/r01/qa'
OUT.mkdir(parents=True, exist_ok=True)
for var in ('TMP', 'TEMP', 'TMPDIR'):
    os.environ[var] = str(OUT)


def probe(url, pw):
    browser = pw.chromium.launch(executable_path=shutil.which('chrome.exe'), args=['--disable-background-networking'])
    page = browser.new_page(viewport={'width':400,'height':800},has_touch=True)
    page.route('**/*',lambda r:r.continue_() if r.request.url.startswith(url) else r.abort())
    page.on('pageerror',lambda e:print('pageerror',e.stack[:1600]))
    page.on('console',lambda m:print(m.type,m.text[:1200], m.location.get('lineNumber')))
    page.on('response',lambda r:print(r.status,r.url[len(url):].split('?')[0]) if r.url.startswith(url) else None)
    print(browser.version)
    page.goto(url)
    page.wait_for_timeout(4200)
    page.screenshot(path=OUT/'home.png')
    print(page.locator('canvas').first.bounding_box())
    page.touchscreen.tap(154,602)
    page.touchscreen.tap(200,680)
    page.wait_for_timeout(600)
    page.screenshot(path=OUT/'boot.png')
    page.touchscreen.tap(40,27)
    page.wait_for_timeout(600)
    page.screenshot(path=OUT/'boot-tap.png')
    browser.close()
    with Image.open(OUT/'home.png') as home, Image.open(OUT/'boot.png') as before, Image.open(OUT/'boot-tap.png') as after:
        assert all(any(a!=b for a,b in im.getextrema()) for im in (home,before,after)), 'Blank screen'
        assert ImageChops.difference(home,before).getbbox(), 'No start response'
        assert ImageChops.difference(before,after).getbbox(), 'No pause response'


if __name__ == '__main__':
    root = Path(sys.argv[1]).resolve(strict=True)
    assert json.loads((root/'src/settings.json').read_text('utf8'))['engine']['platform']=='web-mobile'
    with serve(root) as url, sync_playwright() as pw:
        probe(url, pw)
