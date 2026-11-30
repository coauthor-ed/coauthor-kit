# listen-server.py: hear a narrated lesson on the LAN dev setup.
# Serves the coauthor root plus one course bundle at /_course/ on the SAME origin
# (the app CSP blocks cross-origin plain-http courses), with HTTP Range for audio seeking.
# Usage: python3 tools/narration/listen-server.py <port> <bundleDir>
# Then open http://<LAN-IP>:<port>/index.html?remoteManifestUrl=http%3A%2F%2F<LAN-IP>%3A<port>%2F_course%2Fmanifest.json
# Dev/listening only; not used by the engine or by publishing.
import http.server, os, sys, json, re, urllib.parse
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
BUNDLE = os.path.abspath(sys.argv[2])
class H(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *a, **k): super().__init__(*a, directory=ROOT, **k)
    def log_message(self, fmt, *args):
        if '.mp3' in self.path: sys.stderr.write('%s %s\n' % (self.headers.get('Range'), fmt % args))
    def end_headers(self):
        self.send_header('Cache-Control', 'no-store')
        super().end_headers()
    def translate_path(self, path):
        p = urllib.parse.urlparse(path).path
        if p.startswith('/_course/'):
            return os.path.join(BUNDLE, urllib.parse.unquote(p[len('/_course/'):]))
        return super().translate_path(path)
    def do_GET(self):
        u = urllib.parse.urlparse(self.path)
        fp = self.translate_path(self.path)
        rng = self.headers.get('Range')
        if rng and os.path.isfile(fp):
            data = open(fp, 'rb').read(); n = len(data)
            m = re.match(r'bytes=(\d*)-(\d*)', rng)
            s = int(m.group(1)) if m.group(1) else n - int(m.group(2))
            e = int(m.group(2)) if m.group(1) and m.group(2) else n - 1
            e = min(e, n - 1)
            self.send_response(206)
            self.send_header('Content-Type', self.guess_type(fp))
            self.send_header('Content-Range', 'bytes %d-%d/%d' % (s, e, n))
            self.send_header('Content-Length', str(e - s + 1))
            self.send_header('Accept-Ranges', 'bytes')
            self.end_headers(); self.wfile.write(data[s:e + 1]); return
        return super().do_GET()
    def _send(self, code, body, ct):
        self.send_response(code); self.send_header('Content-Type', ct); self.send_header('Content-Length', str(len(body))); self.end_headers(); self.wfile.write(body)
H.extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, '.js': 'text/javascript', '.mjs': 'text/javascript', '.mp3': 'audio/mpeg', '.json': 'application/json', '.webmanifest': 'application/manifest+json'}
http.server.ThreadingHTTPServer(('0.0.0.0', int(sys.argv[1])), H).serve_forever()
