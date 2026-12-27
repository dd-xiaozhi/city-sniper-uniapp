"""Run the four original source tests with isolated screenshots and a private loopback port."""
from contextlib import contextmanager, redirect_stdout, redirect_stderr
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
import os
import sys
import traceback

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / 'output/s03/qa'
OLD = ROOT / 'frontend'
OUT.mkdir(parents=True, exist_ok=True)
for var in ('TMP', 'TEMP', 'TMPDIR'):
    os.environ[var] = str(OUT)


@contextmanager
def serve(directory):
    directory = directory.resolve(strict=True)
    assert (directory / ('preview.html' if directory == OLD else 'index.html')).is_file(), directory

    class Handler(SimpleHTTPRequestHandler):
        extensions_map = {**SimpleHTTPRequestHandler.extensions_map, '.js': 'text/javascript',
                          '.mjs': 'text/javascript', '.wasm': 'application/wasm', '.mp3': 'audio/mpeg'}

        def __init__(self, *args):
            super().__init__(*args, directory=str(directory))

        def do_GET(self):
            if directory == OLD and self.path.split('?')[0] == '/':
                self.path = '/preview.html'
            path = Path(self.translate_path(self.path)).resolve()
            if not path.is_relative_to(directory) or (directory == OLD and
                path.name not in ('preview.html', '3d.html') and path.suffix not in ('.js', '.mp3')):
                self.send_error(404)
                return
            super().do_GET()

        def list_directory(self, path):
            self.send_error(404)

        def log_message(self, *args):
            pass

    with ThreadingHTTPServer(('127.0.0.1', 0), Handler) as server:
        thread = Thread(target=server.serve_forever, daemon=True)
        thread.start()
        try:
            yield f'http://127.0.0.1:{server.server_port}/'
        finally:
            server.shutdown()
            thread.join()


if __name__ == '__main__':
    assert __debug__ and '--h5' not in sys.argv
    failures = []
    with serve(OLD) as url:
        for name in ('browser', 'webgl', 'camouflage', 'acceptance'):
            path = OLD / 'tests' / (name + '.py')
            text = path.read_text(encoding='utf8')
            assert text.count('output/playwright') == 1 and 'http://127.0.0.1:8080/' in text
            text = text.replace('output/playwright', 'output/s03/qa/legacy/' + name)
            text = text.replace('http://127.0.0.1:8080/', url)
            with (OUT / f'old-{name}.log').open('w', encoding='utf8') as log:
                with redirect_stdout(log), redirect_stderr(log):
                    try:
                        exec(compile(text, str(path), 'exec'), {'__file__': str(path), '__name__': '__main__'})
                        print('PASS', name)
                    except Exception:
                        traceback.print_exc()
                        failures.append(name)
            print(name, 'FAIL' if name in failures else 'PASS', flush=True)
    sys.exit(bool(failures))
