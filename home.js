import { draw, cleanName, LENGTH } from './film.js';
const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const url = new URL(location.href), root = document.documentElement, still = matchMedia('(prefers-reduced-motion:reduce)').matches;
const MAIL = 'gil.aistudio@gmail.com', KB = 6;
const mailto = (subject, body) => `mailto:${MAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
const setUrl = (k, v, push) => { const u = new URL(location.href); v ? u.searchParams.set(k, v) : u.searchParams.delete(k); history[push ? 'pushState' : 'replaceState'](push ? { player: true } : history.state, '', u); };

/* ---- pick a job type ----  a link like ?for=long-form opens on that type */
const cards = $$('.card'), grid = $('#grid');
const PICK = { start: ['', 'that show the range'], ugc: ['UGC and AI presenter ads', 'in UGC style'], ads: ['product ads', 'in product ads'], 'talking-head': ['talking heads and podcasts', 'cut from people talking'], 'long-form': ['long-form YouTube', 'of longer storytelling'],
  explainers: ['explainers and courses', 'that explain something'], ai: ['AI video and drama', 'made with AI or 3D'], thumbnails: ['thumbnails', 'of stills and brand rules'], essays: ['video essay thumbnails', 'for video essays'], all: ['', 'in total'] };
const headline = k => $('#hero-for').replaceChildren(...(PICK[k][0] || 'ads, reels and YouTube').split(/(long-form)/).map(s => s === 'long-form' ? Object.assign(document.createElement('span'), { className: 'whole', textContent: s }) : s));
function pick(k, first) {
  const run = () => {
    const row = $('.picks'), y = row.getBoundingClientRect().top; headline(k);
    if (!first) scrollBy({ top: row.getBoundingClientRect().top - y, behavior: 'instant' });
    root.dataset.pick = k; let n = 0;
    cards.forEach(c => { c.hidden = 'unlisted' in c.dataset || (k !== 'all' && !c.dataset.for.split(' ').includes(k)); n += !c.hidden; });
    // the closest match leads: videos made for this job type come before ones that only touch it
    pair([...cards].sort((a, b) => a.hidden - b.hidden || rank(a, k) - rank(b, k))).forEach(c => grid.append(c));
    $$('[data-pick]').forEach(b => b.tagName === 'BUTTON' && b.setAttribute('aria-pressed', b.dataset.pick === k));
    $('#count').textContent = `${n} piece${n === 1 ? '' : 's'} ${PICK[k][1]}`;
  };
  !first && !still && document.startViewTransition ? document.startViewTransition(run) : run();
  if (!first) setUrl('for', k === 'start' ? '' : k);
  const job = PICK[k][0]; $$('[data-mail]').forEach(a => a.href = mailto(job ? `Video job: ${job}` : 'Video job', "Hi Gil,\n\nWhat the video is for: \nLength: \nWhen I need it: \nA video I like: "));
  $$('[data-sample-mail]').forEach(a => a.href = mailto(job ? `Free 20-second sample: ${job}` : 'Free 20-second sample', "Hi Gil,\n\nI'd like a free 20-second sample cut.\n\nWhat the video is for: \nLink to raw footage, product photos or script: \nA reference video I like: "));
}
// a wide video is followed by two tall ones while there are any: on a phone no tall one sits beside an empty space, on a computer no wide one does
function pair(list) {
  const wide = c => +c.style.getPropertyValue('--ar') > 1, out = []; let talls = 0;
  while (list.length) {
    let i = 0; if (out.length && (talls < 2 || talls % 2) && wide(list[0])) { const j = list.findIndex(c => !c.hidden && !wide(c)); if (j > 0) i = j; }
    const [c] = list.splice(i, 1); talls = wide(c) ? 0 : talls + 1; out.push(c);
  }
  // wide ones left without tall ones share a row in twos
  let run = []; const flush = () => { run.forEach((c, i) => c.classList.toggle('duo', i < run.length - run.length % 2)); run = []; };
  out.forEach(c => { c.classList.remove('duo'); !c.hidden && wide(c) ? run.push(c) : flush(); }); flush();
  return out;
}
function rank(c, k) { const f = c.dataset.for.split(' ').filter(x => x !== 'start'); return cards.indexOf(c) + (k === 'start' || k === 'all' || f[0] === k ? 0 : 100); }
$('.picks').addEventListener('click', e => { const b = e.target.closest('button'); if (b) pick(b.dataset.pick); });
const asked = Object.hasOwn(PICK, url.searchParams.get('for')) ? url.searchParams.get('for') : 'start';
pick(asked, true);

/* ---- the film made of code ----  a link like ?to=Acme makes it greet that company */
const cv = $('#film'), cx = cv.getContext('2d'), box = $('.film-box'), playBtn = $('#film-play'), data = { name: cleanName(url.searchParams.get('to')), kb: KB };
if (data.name) cv.setAttribute('aria-label', cv.getAttribute('aria-label').replace("Hi, I'm Gil.", `Hi ${data.name}. I'm Gil.`));
let shape = 1, t = still ? LENGTH : 0, playing = !still, seen = true, last = 0, W = 0, H = 0;
function size() {
  const bw = box.clientWidth, bh = box.clientHeight, r = Math.min(2, devicePixelRatio || 1);
  W = Math.min(bw, bh * shape); H = W / shape; cv.style.width = W + 'px'; cv.style.height = H + 'px'; cv.width = W * r; cv.height = H * r; cx.setTransform(r, 0, 0, r, 0, 0); draw(cx, W, H, t, data);
}
function tick(now) {
  if (!playing || !seen) { last = 0; return; }
  if (last && !root.classList.contains('intro-active')) { t += Math.min(.1, (now - last) / 1000); if (t > LENGTH + 2.5) t = 0; draw(cx, W, H, t, data); }
  last = now; requestAnimationFrame(tick);
}
const label = () => { playBtn.textContent = playing ? 'Pause' : 'Play'; };
playBtn.removeAttribute('aria-pressed'); label();
playBtn.addEventListener('click', () => { playing = !playing; if (playing && t >= LENGTH) t = 0; label(); last = 0; if (playing) requestAnimationFrame(tick); });
$('.shapes').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; shape = +b.dataset.shape; $$('.shapes button').forEach(x => x.setAttribute('aria-pressed', x === b)); size(); });
new IntersectionObserver(([e]) => { const was = seen; seen = e.isIntersecting; if (seen && !was && playing) { last = 0; requestAnimationFrame(tick); } }).observe(cv);
new ResizeObserver(size).observe(box);
Promise.all([document.fonts.load('800 100px Anybody'), document.fonts.load('600 30px "Instrument Sans"')]).catch(() => {}).then(() => { size(); requestAnimationFrame(tick); });

/* ---- player ----  a link like ?watch=valorant opens straight on that video */
const dlg = $('#player'), vid = $('#p-video'), img = $('#p-image'), full = $('#p-full'); let now, arriving = false;
function open(c) {
  now = c; const a = c.querySelector('a'), out = 'link' in a.dataset, src = out ? c.querySelector('.pic img').getAttribute('src') : a.dataset.preview || a.getAttribute('href'), title = c.querySelector('strong').textContent, isVideo = src.endsWith('.mp4');
  $('#p-title').textContent = title; $('#p-kind').textContent = c.querySelector('.kind').textContent; $('#p-note').textContent = c.querySelector('.note').textContent;
  vid.hidden = !isVideo; img.hidden = isVideo; vid.pause();
  if (isVideo) { vid.style.setProperty('--ar', c.style.getPropertyValue('--ar')); vid.poster = c.querySelector('img').src; vid.src = src; vid.setAttribute('aria-label', title); } else { vid.removeAttribute('src'); img.src = src; img.alt = title; }
  const len = c.querySelector('.dur').textContent.split(' ')[0], link = c.dataset.full;
  full.hidden = $('#p-part').hidden = !link; if (link) { full.href = link; full.textContent = `Watch all ${len} on ${link.includes('youtu') ? 'YouTube' : 'Google Drive'}`; $('#p-part').textContent = out ? '' : 'You are watching the opening.'; }
  $('#p-ask').href = mailto(`Something like ${title}`, `Hi Gil,\n\nI watched ${title} and need something similar.\n\nWhat the video is for: \nWhen I need it: `);
  const fresh = !dlg.open; if (fresh) dlg.showModal(); setUrl('watch', c.dataset.slug, fresh && !arriving); if (isVideo) vid.play().catch(() => {});
}
const step = n => { const l = cards.filter(c => c === now || !c.hidden && !c.querySelector('[data-link]')).sort((a, b) => a.compareDocumentPosition(b) & 4 ? -1 : 1); open(l[(l.indexOf(now) + n + l.length) % l.length] || l[0]); };
grid.addEventListener('click', e => { const a = e.target.closest('a'); if (!a || 'link' in a.dataset || !dlg.showModal || e.metaKey || e.ctrlKey || e.shiftKey) return; e.preventDefault(); open(a.closest('.card')); });
document.addEventListener('click', e => { const a = e.target.closest('[data-watch]'); if (!a || !dlg.showModal || e.metaKey || e.ctrlKey || e.shiftKey) return; const c = cards.find(x => x.dataset.slug === a.dataset.watch); if (!c) return; e.preventDefault(); open(c); });
$('#p-prev').onclick = () => step(-1); $('#p-next').onclick = () => step(1); $('#p-close').onclick = () => dlg.close();
full.addEventListener('click', () => vid.pause());
dlg.addEventListener('close', () => { vid.pause(); vid.removeAttribute('src'); vid.load(); if (history.state?.player) history.back(); else setUrl('watch', ''); });
addEventListener('popstate', () => { const c = cards.find(x => x.dataset.slug === new URL(location.href).searchParams.get('watch')); if (c) { arriving = true; open(c); arriving = false; } else if (dlg.open) dlg.close(); });
const MOVED = { 'ozzi-gear': 'ozzi-musical', tumbler: 'still-ice', 'skin-collagen': 'one-drop' }, watch = url.searchParams.get('watch'), wanted = cards.find(c => c.dataset.slug === (MOVED[watch] || watch)); if (wanted && dlg.showModal) { arriving = true; open(wanted); arriving = false; }

/* ---- small things ---- */
$('#copy').addEventListener('click', async e => { const b = e.currentTarget; try { await navigator.clipboard.writeText(MAIL); b.textContent = 'Copied'; } catch { b.textContent = 'Could not copy'; } setTimeout(() => b.textContent = 'Copy address', 2000); });
const diff = (480 + new Date().getTimezoneOffset()) / 60, hrs = `${Math.abs(diff)} hour${Math.abs(diff) === 1 ? '' : 's'}`;
const clock = () => { $('#clock').textContent = `It's ${new Date().toLocaleTimeString('en-US', { timeZone: 'Asia/Manila', hour: 'numeric', minute: '2-digit' })} in Manila` + (diff ? `, ${hrs} ${diff > 0 ? 'ahead of' : 'behind'} you.` : ', the same time as you.'); };
clock(); setInterval(clock, 30000);
