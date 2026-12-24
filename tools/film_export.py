"""Turns the code film into an MP4 to attach to an application. No credits, no AI, about 20 seconds of work for the PC.
  python tools/film_export.py --to "Acme" --shape 9:16 --out acme.mp4
Shapes: 9:16, 1:1, 16:9, 4:5. Leave out --to for the general version. Change the words or scenes in film.js.
"""
import argparse, base64, subprocess, os, threading, http.server, functools
from playwright.sync_api import sync_playwright
ap = argparse.ArgumentParser(); ap.add_argument('--to', default=''); ap.add_argument('--shape', default='9:16'); ap.add_argument('--out', default='film.mp4'); ap.add_argument('--fps', type=int, default=30)
a = ap.parse_args(); x, y = map(int, a.shape.split(':')); k = 1080 / min(x, y); W, H = round(x * k / 2) * 2, round(y * k / 2) * 2
root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
class Q(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, '.js': 'text/javascript'}
    def log_message(self, *_): pass
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Q, directory=root)); threading.Thread(target=srv.serve_forever, daemon=True).start()
ff = subprocess.Popen(['ffmpeg','-v','error','-y','-f','image2pipe','-c:v','mjpeg','-r',str(a.fps),'-i','-','-c:v','libx264','-crf','18','-pix_fmt','yuv420p','-movflags','+faststart',a.out], stdin=subprocess.PIPE)
with sync_playwright() as p:
    b = p.chromium.launch(channel='chrome'); pg = b.new_page(); pg.goto(f'http://127.0.0.1:{srv.server_port}/404.html')
    n = pg.evaluate('''async ([w,h,to,fps]) => { const l=document.createElement('link'); l.rel='stylesheet'; l.href='https://fonts.googleapis.com/css2?family=Anybody:wdth,wght@50..150,100..900&family=Instrument+Sans:wdth,wght@75..100,400..700'; await new Promise((r,j)=>{l.onload=r;l.onerror=j;document.head.append(l)});
      await Promise.all([document.fonts.load('800 100px Anybody'),document.fonts.load('600 30px "Instrument Sans"')]); const m=await import('/film.js'), c=document.createElement('canvas'); c.width=w; c.height=h; const x=c.getContext('2d');
      window.shot=(i,n)=>Array.from({length:n},(_,j)=>{m.draw(x,w,h,(i+j)/fps,{name:m.cleanName(to),kb:6});return c.toDataURL('image/jpeg',.96).split(',')[1]}); return Math.round(m.LENGTH*fps) }''', [W, H, a.to, a.fps])
    for i in range(0, n, 15):
        for f in pg.evaluate('([i,n])=>shot(i,n)', [i, min(15, n - i)]): ff.stdin.write(base64.b64decode(f))
    b.close()
ff.stdin.close(); ff.wait(); print(a.out, f'{W}x{H}', n / a.fps, 's', round(os.path.getsize(a.out) / 1e6, 2), 'MB')
