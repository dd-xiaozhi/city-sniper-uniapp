"""Independent browser decode of packaged audio. This does not prove in-game playback."""
from pathlib import Path
import hashlib, json, os, sys, shutil

project = Path(__file__).resolve().parents[1]
out = project.parent/'output/r04/audio-qa'
sha = lambda f: hashlib.sha256(f.read_bytes()).hexdigest()


def audio_files(root):
    music = {f'bgm{i:02}.mp3' for i in range(1, 11)}
    clips = {f.name:sha(f) for f in (project/'assets/resources/sfx').glob('*.mp3')}
    # S03 CE21C2A9 sorted filename + space + SHA-256, LF-separated.
    old = '\n'.join(f'{name} {clips[name]}' for name in sorted(clips.keys()-music))
    assert hashlib.sha256(old.encode()).hexdigest() == '1884d8c79952b0dfae8f047a34269d7aecfef18e18715375f20cc7ca2dbf38f6', 'Original 11 MP3 changed'
    assert not music-clips.keys(), sorted(music-clips.keys())
    names = {digest:Path(name).stem for name,digest in clips.items()}
    assert len(clips) == len(names) == 21, 'Duplicate MP3 content'
    files = sorted((root/'assets/resources').rglob('*.mp3'))
    packaged = {f:sha(f) for f in files}
    missing = set(names)-set(packaged.values())
    assert not missing, 'Missing or changed MP3: '+', '.join(sorted(names[h] for h in missing))
    assert len(files) == 21, 'Expected exactly 21 MP3 files'
    return [(f,names[h],h) for f,h in packaged.items()]


def decode(root):
    files = audio_files(root)
    from legacy import serve
    from playwright.sync_api import sync_playwright
    out.mkdir(parents=True, exist_ok=True)
    for key in ('TMP','TEMP','TMPDIR'):
        os.environ[key] = str(out)
    report = {'bundle':sha(root/'assets/main/index.js'), 'sounds':{}}
    with serve(root) as base, sync_playwright() as pw:
        probe(root, base, pw, files, report)
    assert len(report['sounds']) == 21
    (out/'audio-decode.json').write_text(json.dumps(report,indent=2),encoding='utf8')


def probe(root, base, pw, files, report):
    browser = pw.chromium.launch(executable_path=shutil.which('chrome.exe'),args=['--disable-background-networking'])
    page = browser.new_page()
    page.route('**/*',lambda r:r.continue_() if r.request.url.startswith(base) else r.abort())
    page.goto(base+'src/settings.json')
    report['browser'] = browser.version
    for f,name,digest in files:
        result = page.evaluate("""async url=>{
          const ctx=new OfflineAudioContext(1,1,48000)
          const r=await fetch(url)
          const buffer=await ctx.decodeAudioData(await r.arrayBuffer())
          let peak=0
          for(let i=0;i<buffer.numberOfChannels;i++){
            const samples=buffer.getChannelData(i)
            for(let j=0;j<samples.length;j++)peak=Math.max(peak,Math.abs(samples[j]))
          }
          return {status:r.status, seconds:buffer.duration, channels:buffer.numberOfChannels, peak}
        }""", base+f.relative_to(root).as_posix())
        assert result['status']==200 and result['seconds']>0 and result['peak']>0, name
        assert sha(f)==digest, name+' changed during decode'
        report['sounds'][name] = dict(result,sha256=digest)
        print(name,result)
    browser.close()


if __name__ == '__main__':
    if not __debug__:
        raise RuntimeError('Assertions required')
    decode(Path(sys.argv[1]).resolve(strict=True))
