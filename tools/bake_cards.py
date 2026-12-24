"""Card pictures and edit strips for the home page.
usage: python tools/bake_cards.py            makes whatever is missing
       python tools/bake_cards.py <slug>     redo one
Each strip is the whole video in one line: one thin slice per moment, start on the left. Hard edges are cuts.
The list is tools/films.json. For a long video whose full version sits on Drive, set "master" to the path of the full file on this PC, so the strip shows the whole edit.
"""
import sys, subprocess, json, os
from concurrent.futures import ThreadPoolExecutor
import numpy as np
from PIL import Image
FILMS = {f['slug']: (f.get('master') or f['src'], f['poster']) for f in json.load(open('tools/films.json', encoding='utf8'))}
OUT = 'assets/cards/'; W = 1000

def one(slug):
    src, poster = FILMS[slug]
    im = Image.open(poster).convert('RGB'); tall = im.height > im.width
    im.thumbnail((600, 1100) if tall else (1000, 1000), Image.LANCZOS); im.save(f'{OUT}{slug}.webp', quality=76, method=6)
    if not src.endswith('.mp4'): return slug
    d = float(subprocess.run(['ffprobe','-v','0','-show_entries','format=duration','-of','csv=p=0',src],capture_output=True,text=True).stdout)
    skip = ['-skip_frame','nokey'] if d > 400 else []          # long videos: key frames are enough and far quicker
    w, h = 90, 90
    raw = subprocess.run(['ffmpeg','-v','error',*skip,'-i',src,'-an','-vf',f'fps={min(30,W/d):.4f},scale={w}:{h}:flags=area','-pix_fmt','rgb24','-f','rawvideo','-'],capture_output=True).stdout
    a = np.frombuffer(raw,np.uint8).reshape(-1,h,w,3).astype(float)
    best = max(range(12,78,6), key=lambda r: a[:,r].std() + .7*(a[:,r].max(2)-a[:,r].min(2)).mean())
    s = a[:, best, 15:75].transpose(1,0,2).astype(np.uint8)
    Image.fromarray(s).resize((W,32),Image.LANCZOS).save(f'{OUT}{slug}-strip.webp', quality=70, method=6)
    return slug

if __name__ == '__main__':
    todo = sys.argv[1:] or [s for s in FILMS if not os.path.exists(f'{OUT}{s}.webp')]
    with ThreadPoolExecutor(4) as ex:
        for s in ex.map(one, todo): print(s, flush=True)
