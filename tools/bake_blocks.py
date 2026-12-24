"""Turn each film into a space-time block for the site.
usage: python tools/bake_blocks.py            bakes every film in blocks.html that has no block yet
       python tools/bake_blocks.py film-29    re-bakes one
To add a film: copy an <li class="film"> in blocks.html, set data-room (OKLCH: lightness chroma hue) and data-cut (0-1), then run this.
writes assets/cut/<id>-skin.webp  2048 x 768 : 4 stacked strips (front, back, top, bottom), time runs left to right
       assets/cut/<id>-core.webp  48 frames in a grid (6 x 8 wide, 8 x 6 vertical)
       assets/cut/blocks.json     per-film crop, length, orientation
"""
import sys, json, subprocess, os, re
from concurrent.futures import ThreadPoolExecutor
import numpy as np
from PIL import Image
T, S, N = 2048, 192, 48
def page_films():
    out = []
    for li in re.findall(r'<li class="film".*?</li>', open('blocks.html', encoding='utf8').read(), re.S):
        src, fid = re.search(r'<a href="(.*?)" id="(.*?)"', li).groups()
        f = dict(id=fid, src=src, title=re.search(r'<h3>(.*?)</h3>', li)[1])
        if src.endswith('.mp4'):
            j = json.loads(subprocess.run(['ffprobe','-v','0','-select_streams','v:0','-show_entries','stream=width,height:format=duration','-of','json',src],capture_output=True,text=True).stdout)
            f.update(w=j['streams'][0]['width'], h=j['streams'][0]['height'], d=round(float(j['format']['duration']), 2))
        out.append(f)
    return out
only = sys.argv[1:]
OUT = 'assets/cut'; db = f'{OUT}/blocks.json'
res = json.load(open(db)) if os.path.exists(db) else {}

def read(src, vf, w, h, pre=()):
    p = subprocess.run(['ffmpeg','-v','error',*pre,'-i',src,'-an','-vf',vf,'-pix_fmt','rgb24','-f','rawvideo','-'],capture_output=True)
    if p.stderr: print(p.stderr.decode()[:300])
    return np.frombuffer(p.stdout,np.uint8).reshape(-1,h,w,3)

def content_box(a):
    m = a.astype(float).max(3)
    rows = np.percentile(m.mean(2),90,axis=0); cols = np.percentile(m.mean(1),90,axis=0)
    def span(v):
        k = np.where(v>12)[0]; return (k[0]/len(v),(k[-1]+1)/len(v)) if len(k) else (0,1)
    y0,y1 = span(rows); x0,x1 = span(cols)
    if y0+1-y1 < .02: y0,y1 = 0,1
    if x0+1-x1 < .02: x0,x1 = 0,1
    # letterbox only counts if symmetric
    if abs(y0-(1-y1))>.03: y0,y1=0,1
    if abs(x0-(1-x1))>.03: x0,x1=0,1
    return x0,y0,x1,y1

def bake(f):
    src = f['src']
    if not src.endswith('.mp4'): return
    d, W, H = f['d'], f['w'], f['h']; tall = H>W
    sw,sh = (180,320) if tall else (320,180)
    probe = read(src,f'fps={40/d},scale={sw}:{sh}',sw,sh)
    x0,y0,x1,y1 = content_box(probe)
    cw,ch = (x1-x0)*W,(y1-y0)*H; ar = 9/16 if tall else 16/9
    nw,nh = (ch*ar,ch) if cw/ch>ar else (cw,cw/ar)
    cx,cy = (x0+x1)/2*W,(y0+y1)/2*H
    X,Y,CW,CH = int(cx-nw/2),int(cy-nh/2),int(nw)//2*2,int(nh)//2*2
    crop = f'crop={CW}:{CH}:{max(0,X)}:{max(0,Y)}'
    a = read(src,f'fps={min(30,T/d):.5f},{crop},scale={sw}:{sh}:flags=area',sw,sh)
    n = len(a)
    def pick(get, cands):
        best=None
        for i,c in enumerate(cands):
            s = get(c).astype(float); score = (s.std()+ .7*(s.max(2)-s.min(2)).mean())*(1-.05*i)
            if best is None or score>best[0]: best=(score,c,s)
        return best[1],best[2]
    strips=[]
    for get,c in ((lambda u:a[:,:,int(u*(sw-1))],(.97,.88,.78,.68)),(lambda u:a[:,:,int(u*(sw-1))],(.03,.12,.22,.32)),
                  (lambda v:a[:,int(v*(sh-1)),:],(.04,.14,.26,.38)),(lambda v:a[:,int(v*(sh-1)),:],(.96,.86,.74,.62))):
        u,s = pick(get,c)
        strips.append(Image.fromarray(s.astype(np.uint8).transpose(1,0,2)).resize((T,S),Image.LANCZOS))
    sk = Image.new('RGB',(T,S*4))
    for i,s in enumerate(strips): sk.paste(s,(0,i*S))
    sk.save(f"{OUT}/{f['id']}-skin.webp",quality=74,method=5)
    idx = np.clip(((np.arange(N)+.5)/N*n).astype(int),0,n-1)
    cols = 8 if tall else 6; g = a[idx].reshape(N//cols,cols,sh,sw,3).transpose(0,2,1,3,4).reshape(-1,cols*sw,3)
    Image.fromarray(g).save(f"{OUT}/{f['id']}-core.webp",quality=68,method=5)
    res[f['id']] = dict(crop=[round(max(0,X)/W,4),round(max(0,Y)/H,4),round(CW/W,4),round(CH/H,4)],d=d,tall=tall)
    print(f['id'],f['title'].encode('ascii','ignore').decode(),n,res[f['id']],flush=True)

if __name__ == '__main__':
    todo = [f for f in page_films() if ((f['id'] in only) if only else (f['id'] not in res))]
    with ThreadPoolExecutor(3) as ex: list(ex.map(bake, todo))
    json.dump(res, open(db, 'w'), separators=(',', ':'))
