// A 14-second film with no video file. draw() paints any moment at any size, so the same code
// plays live on the page and exports to MP4 (python tools/film_export.py --to "Acme" --shape 9:16).
export const LENGTH = 14;
const INK = '#0f1214', PEACH = '#f1c48f', BLUE = '#b9d3e6', GREEN = '#a9d5ad', PINK = '#f0b3ae', PAPER = '#fbf6ee';
const FACE = 'Anybody, "Arial Black", Impact, sans-serif', TEXT = '"Instrument Sans", Arial, sans-serif';
const clamp = x => Math.min(1, Math.max(0, x)), out = x => 1 - (1 - clamp(x)) ** 4, mix = (a, b, k) => a + (b - a) * k;
const at = (t, start, len) => out((t - start) / len);

function fit(c, lines, w, h, lead = .98) {
  c.font = `800 100px ${FACE}`;
  return Math.min(w / Math.max(...lines.map(l => c.measureText(l).width)) * 100, h / (lines.length * lead));
}
// Big type that arrives in slices and locks together.
function headline(c, lines, x, y, size, p, W) {
  c.font = `800 ${size}px ${FACE}`; c.textBaseline = 'alphabetic'; c.textAlign = 'left';
  const step = size * .98, cuts = 4;
  lines.forEach((l, i) => {
    for (let k = 0; k < cuts; k++) {
      const top = y + i * step + k * step / cuts, q = out(p * 1.5 - k * .12 - i * .1);
      c.save(); c.beginPath(); c.rect(-9e4, top - .5, 18e4, k < cuts - 1 ? step / cuts + 1 : size * .6); c.clip();
      c.fillText(l, x + (1 - q) * W * (k % 2 ? 1 : -1), y + i * step + size * .8); c.restore();
    }
  });
}
function small(c, s, x, y, size, a = 1, w = 1e9) {
  c.globalAlpha = clamp(a); c.font = `600 ${size}px ${TEXT}`; c.textBaseline = 'alphabetic'; c.textAlign = 'left';
  let line = '';
  for (const word of s.split(' ')) { const n = line ? line + ' ' + word : word; if (c.measureText(n).width > w && line) { c.fillText(line, x, y); y += size * 1.3; line = word; } else line = n; }
  c.fillText(line, x, y); c.globalAlpha = 1;
}

// Kept and dropped seconds of one real job: a 61-second take that became a 44-second reel.
const TAKE = [7, -3, 9, -5, 6, -2, 8, -4, 6, -3, 8], KEEP = [PEACH, BLUE, PINK, GREEN, PEACH, BLUE];

const SCENES = [
  { from: 0, bg: PEACH, draw(c, w, h, t, d, u, m) {
    const lines = d.name ? ['Hi', d.name + '.'] : ['Hi,', "I'm Gil."], s = Math.min(fit(c, lines, w - 2 * m, h * .56), u * .34);
    headline(c, lines, m, m, s, clamp(t / .9), w);
    small(c, d.name ? "I'm Gil. I edit ads, reels and YouTube videos." : 'I edit ads, reels and YouTube videos.', m, h - m - u * .08, u * .06, (t - .9) / .3, w - 2 * m);
  } },
  { from: 2.6, bg: INK, draw(c, w, h, t, d, u, m) {
    const late = t > 1.75, lines = late ? ['44 seconds', 'worth keeping.'] : ['61 seconds', 'of raw take.'];
    const s = Math.min(fit(c, ['61 seconds', 'worth keeping.'], w - 2 * m, h * .36), u * .16);
    c.fillStyle = PAPER; headline(c, lines, m, m, s, clamp((late ? t - 1.75 : t) / .6), w);
    const W = w - 2 * m, bh = Math.min(h * .2, u * .24), y = h * .56, px = W / 61, close = at(t, 1.65, .7), grow = at(t, .1, .7);
    let raw = 0, cut = 0, n = 0;
    for (const v of TAKE) {
      const len = Math.abs(v);
      if (v < 0) {
        const f = Math.max(0, t - 1 - raw * .006);
        c.save(); c.translate(m + (raw + len / 2) * px, y + bh / 2 + f * f * h * 1.5); c.rotate(f * (raw % 2 ? 1.1 : -1.1));
        c.fillStyle = '#4a5157'; c.fillRect(-len * px / 2 * grow, -bh / 2, len * px * grow, bh); c.restore();
      } else {
        c.fillStyle = KEEP[n++]; c.fillRect(m + mix(raw, cut, close) * px * grow, y, len * px * grow - Math.max(1, u * .003), bh); cut += len;
      }
      raw += len;
    }
    c.fillStyle = PAPER; small(c, 'Real numbers from my E2A Flipping edit.', m, h - m, Math.min(u * .046, W * .046), (t - .5) / .3);
  } },
  { from: 6.4, bg: BLUE, draw(c, w, h, t, d, u, m) {
    const S = [[9 / 16, 'Reels', 'TikTok'], [1, 'Feed', 'ads'], [16 / 9, 'YouTube', 'videos']], i = Math.min(2, Math.floor(t / .95)), k = at(t, i * .95, .4);
    const box = r => { const H = Math.min(h - 2.2 * m, (w - 2 * m) / r); return [H * r, H]; };
    const a = box(S[Math.max(0, i - 1)][0]), b = box(S[i][0]), q = i ? k : 1, bw = mix(a[0], b[0], q), bh = mix(a[1], b[1], q) * (i ? 1 : k);
    const x = (w - bw) / 2, y = (h - bh) / 2;
    c.fillStyle = INK; c.fillRect(x, y, bw, bh);
    c.save(); c.beginPath(); c.rect(x, y, bw, bh); c.clip(); c.fillStyle = BLUE;
    const l = S[i].slice(1), s = Math.min(fit(c, l, b[0] * .84, b[1] * .5), u * .2); headline(c, l, x + b[0] * .08, y + b[0] * .08, s, clamp((t - i * .95) / .5), bw); c.restore();
  } },
  { from: 9.3, bg: GREEN, draw(c, w, h, t, d, u, m) {
    const wide = w > h * 1.2, R = wide ? h * .5 - m : Math.min(w * .3, h * .24), cx = w - m - R, cy = h - m - R, k = at(t, .3, 1.5);
    c.beginPath(); c.arc(cx, cy, R, 0, 7); c.lineWidth = u * .012; c.stroke();
    c.beginPath(); c.moveTo(cx, cy); c.arc(cx, cy, R, -Math.PI / 2, -Math.PI / 2 + k * Math.PI * 2 * .9999); c.fill();
    const lines = ['First draft', 'in 24 to 48', 'hours.'], W = wide ? w - 3 * m - 2 * R : w - 2 * m;
    headline(c, lines, m, m, Math.min(fit(c, lines, W, h - 2 * m - (wide ? 0 : 2 * R)), u * .2), clamp(t / .8), w);
  } },
  { from: 11.4, bg: PEACH, draw(c, w, h, t, d, u, m) {
    const lines = ['Send me', 'the footage.'];
    headline(c, lines, m, m, Math.min(fit(c, lines, w - 2 * m, h * .44), u * .22), clamp(t / .8), w);
    small(c, 'gil.aistudio@gmail.com', m, h - m - u * .16, Math.min(u * .07, (w - 2 * m) * .082), (t - .5) / .3);
    small(c, `This film is ${d.kb} KB of code. There is no video file.`, m, h - m - u * .055, u * .046, (t - .8) / .3, w - 2 * m);
  } }
];

export function draw(c, w, h, time, data) {
  const t = Math.min(LENGTH - .001, Math.max(0, time)), u = Math.min(w, h), m = u * .085;
  let i = SCENES.length - 1; while (SCENES[i].from > t) i--;
  const paint = (s, local) => { c.fillStyle = s.bg; c.fillRect(0, 0, w, h); c.fillStyle = INK; c.strokeStyle = INK; s.draw(c, w, h, local, data, u, m); };
  const s = SCENES[i], local = t - s.from, open = i ? at(local, 0, .38) : 1;
  if (open < 1) paint(SCENES[i - 1], s.from - SCENES[i - 1].from);        // the next shot splits the last one open, like the slate
  c.save(); if (open < 1) { c.beginPath(); c.rect(0, h / 2 * (1 - open), w, h * open); c.clip(); } paint(s, local); c.restore();
}
export const cleanName = s => (s || '').replace(/[^\p{L}\p{N} .&'’+-]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 24);
