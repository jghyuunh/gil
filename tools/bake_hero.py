"""Opening reel: 2.75 s (66 frames) of each hero film, from its cut point, joined in order -> assets/cut/hero-cuts.mp4
usage: python tools/bake_hero.py   (keep HERO in step with cut.js)"""
import json, subprocess
from bake_blocks import page_films
films={f['id']:f for f in page_films()}; b=json.load(open('assets/cut/blocks.json'))
HERO=[('film-19',.155),('film-11',.60),('film-9',.475),('film-26',.37),('film-10',.63),('film-0',.42),('film-16',.675),('film-23',.02),('film-1',.25),('film-12',.355)]
DUR=2.75; FR=66; args=[]; fc=''
for i,(k,t) in enumerate(HERO):
    f=films[k]; x,y,w,h=b[k]['crop']; args+=['-ss',f"{f['d']*t:.2f}",'-t',str(DUR+.5),'-i',f['src']]
    fc+=f"[{i}:v]crop=iw*{w}:ih*{h}:iw*{x}:ih*{y},scale=960:540,setsar=1,fps=24,setpts=PTS-STARTPTS,tpad=stop_mode=clone:stop_duration=1,trim=end_frame={FR},setpts=PTS-STARTPTS[v{i}];"
fc+=''.join(f'[v{i}]' for i in range(len(HERO)))+f'concat=n={len(HERO)}:v=1:a=0[o]'
subprocess.run(['ffmpeg','-y','-v','error',*args,'-filter_complex',fc,'-map','[o]','-c:v','libx264','-crf','27','-preset','slow','-g','12','-pix_fmt','yuv420p','-movflags','+faststart','assets/cut/hero-cuts.mp4'],check=True)
