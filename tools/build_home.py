"""Builds index.html from tools/home.template.html and tools/films.json.
To add a video: 1) add an entry to tools/films.json  2) python tools/bake_cards.py  3) python tools/build_home.py
"for" says which job types it answers (first in the list = shown first). "full" is the Drive link when src is only a preview.
"""
import json, html, subprocess, os
from PIL import Image
PICKS = [('start','Start here'),('ugc','UGC ads'),('ads','Product ads'),('talking-head','Talking head and podcasts'),('long-form','Long-form YouTube'),
         ('explainers','Explainers and courses'),('ai','AI video and drama'),('thumbnails','Thumbnails'),('all','Everything')]
films = json.load(open('tools/films.json', encoding='utf8')); esc = lambda s: html.escape(s, quote=True)
clock = lambda s: f'{int(s+.5)//60}:{int(s+.5)%60:02d}'
def card(f):
    s = f['slug']; im = Image.open(f'assets/cards/{s}.webp'); link = bool(f.get('link')); video = link or f['src'].endswith('.mp4')      # "link": true = no video on the site, the card opens Drive or YouTube
    ar = 9/16 if im.height > im.width else 16/9
    if video:
        d = f.get('length') or float(subprocess.run(['ffprobe','-v','0','-show_entries','format=duration','-of','csv=p=0',f['src']],capture_output=True,text=True).stdout)
    dur = clock(d) + ((' on YouTube' if 'youtu' in f['full'] else ' on Drive') if link else '') if video else 'Image'
    off = '' if 'start' in f['for'].split() else ' hidden'
    extra = f' data-full="{esc(f["full"])}"' if f.get('full') else ''
    prev = f' data-preview="{f["src"]}"' if f.get('full') and not link else ' data-link target="_blank" rel="noopener"' if link else ''
    strip = f'<img class="strip" src="assets/cards/{s}-strip.webp" alt="" loading="lazy" width="1000" height="32">' if video else ''
    return (f'    <li class="card" style="--ar:{ar:.4f}" data-slug="{s}" data-for="{f["for"]}"{" data-unlisted" if f.get("hidden") else ""}{extra}{off}>\n'
            f'      <a href="{esc(f.get("full") or f["src"])}"{prev}><span class="pic"><img src="assets/cards/{s}.webp" alt="" loading="lazy" width="{im.width}" height="{im.height}"><span class="dur">{dur}</span></span>{strip}<strong>{esc(f["title"])}</strong></a>\n'
            f'      <p class="kind">{esc(f["kind"])}</p><p class="note">{esc(f["note"])}</p>\n    </li>')
n = sum('start' in f['for'].split() for f in films)
page = open('tools/home.template.html', encoding='utf8').read()
page = page.replace('%PICKS%', '\n'.join(f'    <button type="button" data-pick="{k}" aria-pressed="{str(k=="start").lower()}">{v}</button>' for k, v in PICKS))
page = page.replace('%COUNT%', f'{n} pieces that show the range').replace('%FILMS%', '\n'.join(map(card, films)))
open('index.html', 'w', encoding='utf8', newline='\n').write(page)
print('index.html', len(films), 'videos')
