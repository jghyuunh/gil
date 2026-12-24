/* Gil Studio: films as solid blocks. Raw WebGL2, no libraries.
   A block is x = time, y = image height, z = image width. */
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const root = document.documentElement;
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const coarse = matchMedia('(hover: none)').matches;
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const mix = (a, b, t) => a + (b - a) * t;
const ease = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
const clock = s => { s = Math.max(0, Math.round(s)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };

// Safari ignores a seek before the metadata is in
function cueAt(v, s) { const set = () => { v.currentTime = s; }; if (v.readyState >= 1) set(); else v.addEventListener('loadedmetadata', set, { once: true }); }

/* ---------- films ---------- */
const blocks = await fetch('assets/cut/blocks.json').then(r => r.json()).catch(() => ({}));
const films = $$('.film').map((el, i) => {
  const a = $('a', el), id = a.id, b = blocks[id];
  return {
    i, el, a, id, src: a.getAttribute('href'), title: $('h3', el).textContent, meta: $('.kind', el).textContent,
    text: $('.about', el).textContent, note: el.dataset.note, refs: el.dataset.refs, cat: el.dataset.category,
    room: el.dataset.room.split(' ').map(Number), d: b ? b.d : 0, tall: b ? b.tall : false, crop: b ? b.crop : [0, 0, 1, 1],
    sheet: !b, t: +el.dataset.cut || .35, tt: +el.dataset.cut || .35, grow: 0, open: 0, y: 0, shown: true, vis: 1
  };
});
const byId = Object.fromEntries(films.map(f => [f.id, f]));

/* ---------- room colour (OKLCH -> sRGB) ---------- */
function oklch(L, C, H) {
  const a = C * Math.cos(H * Math.PI / 180), b = C * Math.sin(H * Math.PI / 180);
  const l = (L + .3963377774 * a + .2158037573 * b) ** 3, m = (L - .1055613458 * a - .0638541728 * b) ** 3, s = (L - .0894841775 * a - 1.291485548 * b) ** 3;
  return [4.0767416621 * l - 3.3077115913 * m + .2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - .3413193965 * s, -.0041960863 * l - .7034186147 * m + 1.707614701 * s]
    .map(v => clamp(v <= .0031308 ? 12.92 * v : 1.055 * Math.pow(v, 1 / 2.4) - .055));
}
let room = oklch(.85, .05, 225), roomTo = room;
const setRoom = f => { roomTo = oklch(...(f ? f.room : [.87, .02, 230])); };

/* ---------- matrices (column major) ---------- */
const mul = (a, b) => { const o = new Float32Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) o[c * 4 + r] = a[r] * b[c * 4] + a[r + 4] * b[c * 4 + 1] + a[r + 8] * b[c * 4 + 2] + a[r + 12] * b[c * 4 + 3]; return o; };
const tr = (x, y, z) => new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, y, z, 1]);
const rx = a => { const c = Math.cos(a), s = Math.sin(a); return new Float32Array([1, 0, 0, 0, 0, c, s, 0, 0, -s, c, 0, 0, 0, 0, 1]); };
const ry = a => { const c = Math.cos(a), s = Math.sin(a); return new Float32Array([c, 0, -s, 0, 0, 1, 0, 0, s, 0, c, 0, 0, 0, 0, 1]); };
const chain = (...m) => m.reduce(mul);
const DEG = Math.PI / 180;

/* ---------- WebGL ---------- */
const canvas = $('#stage');
const gl = canvas.getContext('webgl2', { antialias: true, alpha: true, premultipliedAlpha: true, powerPreference: 'high-performance' });
let ready = !!gl && Object.keys(blocks).length > 0;
root.classList.add(ready ? 'has-gl' : 'no-gl');
let P = {}, vw = 0, vh = 0, cam = 1000, VP, wake = 3;

function program(vs, fs) {
  const p = gl.createProgram();
  for (const [t, s] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
    const o = gl.createShader(t); gl.shaderSource(o, '#version 300 es\nprecision highp float;precision highp sampler2DArray;\n' + s); gl.compileShader(o);
    if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o));
    gl.attachShader(p, o);
  }
  gl.bindAttribLocation(p, 0, 'p'); gl.bindAttribLocation(p, 1, 'n'); gl.linkProgram(p);
  const u = {}; for (let i = 0, c = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i < c; i++) { const n = gl.getActiveUniform(p, i).name; u[n] = gl.getUniformLocation(p, n); }
  return { p, u };
}

if (ready) {
  P.block = program(`
    in vec3 p; in vec3 n; uniform mat4 vp, m; uniform vec3 size; uniform vec2 span;
    out vec3 q; flat out vec3 nn; out vec3 wn; out float depth;
    void main(){ float t=mix(span.x,span.y,p.x); q=vec3(t,p.yz); nn=n; wn=mat3(m)*n;
      vec4 w=m*vec4(t*size.x,p.y*size.y,p.z*size.z,1.); depth=-w.z; gl_Position=vp*w; }`, `
    in vec3 q; flat in vec3 nn; in vec3 wn; in float depth; out vec4 o;
    uniform sampler2DArray skin, core; uniform sampler2D clip; uniform vec4 crop; uniform vec3 size, fog; uniform vec2 span;
    uniform float hasSkin, hasCore, hasClip, fogLen, fogFrom, lit, alpha, blank; uniform vec3 tint; uniform vec2 wipe;
    void main(){ float side=wipe.y>0.?smoothstep(wipe.x-wipe.y,wipe.x,gl_FragCoord.x):1.; if(side<.004) discard;
      vec2 uv; vec3 c=tint; vec2 e; float shade=mix(.62,1.12,clamp(dot(normalize(wn),normalize(vec3(-.35,.8,.75)))*.5+.5,0.,1.));
      if(abs(nn.x)>.5){ uv=vec2(q.z+.5,.5-q.y);
        if(hasCore>.5) c=texture(core,vec3(uv,clamp(floor(q.x*48.+(nn.x>0.?-.01:.01)),0.,47.))).rgb;
        if(nn.x<0.&&hasClip>0.) c=mix(c,texture(clip,crop.xy+uv*crop.zw).rgb,hasClip);
        if(nn.x<0.) shade=mix(shade,1.,lit); e=vec2(uv.x*size.z,uv.y*size.y); e=min(e,size.zy-e);
      } else {
        float layer; if(nn.z>.5){layer=0.;uv=vec2(q.x,.5-q.y);} else if(nn.z<-.5){layer=1.;uv=vec2(q.x,.5-q.y);}
        else if(nn.y>.5){layer=2.;uv=vec2(q.x,q.z+.5);} else {layer=3.;uv=vec2(q.x,q.z+.5);}
        if(hasSkin>.5) c=texture(skin,vec3(uv,layer)).rgb;
        float across=abs(nn.y)>.5?size.z:size.y; e=vec2((q.x-span.x)*size.x,uv.y*across); e=min(e,vec2((span.y-span.x)*size.x,across)-e);
        if(blank>.5){ float g=abs(fract(q.x*size.x/blank+.5)-.5)*blank; c*=1.-.16*(1.-smoothstep(.4,1.4,g)); }
      }
      c*=shade;
      float edge=1.-smoothstep(0.,1.6,min(e.x,e.y)); c=mix(c,c+vec3(.16),edge*.75);
      float f=fogLen>0.?smoothstep(fogFrom,fogFrom+fogLen,depth):0.;
      o=vec4(c,1.)*(1.-f)*alpha*side; }`);
  P.shadow = program(`
    in vec3 p; in vec3 n; uniform mat4 vp, m; uniform vec3 size; uniform vec2 span; uniform float blur, drop; out vec2 q; out float depth;
    void main(){ vec2 a=vec2(span.x*size.x,-.5*size.z)-blur, b=vec2(span.y*size.x,.5*size.z)+blur; q=mix(a,b,vec2(p.x,p.y+.5));
      vec4 w=m*vec4(q.x,-.5*size.y-drop,q.y,1.); depth=-w.z; gl_Position=vp*w; }`, `
    in vec2 q; in float depth; out vec4 o; uniform vec3 size, ink; uniform vec2 span; uniform float blur, strength, fogLen, fogFrom; uniform vec2 wipe;
    float s(float x,float a,float b){ return smoothstep(a-blur,a+blur,x)*(1.-smoothstep(b-blur,b+blur,x)); }
    void main(){ float a=s(q.x,span.x*size.x,span.y*size.x)*s(q.y,-.5*size.z,.5*size.z)*strength;
      if(fogLen>0.) a*=1.-smoothstep(fogFrom,fogFrom+fogLen,depth); if(wipe.y>0.) a*=smoothstep(wipe.x-wipe.y,wipe.x,gl_FragCoord.x); o=vec4(ink*a,a); }`);
  const F = [], face = (n, a, b, c, d) => [a, b, c, a, c, d].forEach(v => F.push(...v, ...n)), h = .5;
  face([0, 0, 1], [0, -h, h], [1, -h, h], [1, h, h], [0, h, h]); face([0, 0, -1], [1, -h, -h], [0, -h, -h], [0, h, -h], [1, h, -h]);
  face([0, 1, 0], [0, h, h], [1, h, h], [1, h, -h], [0, h, -h]); face([0, -1, 0], [0, -h, -h], [1, -h, -h], [1, -h, h], [0, -h, h]);
  face([-1, 0, 0], [0, -h, -h], [0, -h, h], [0, h, h], [0, h, -h]); face([1, 0, 0], [1, -h, h], [1, -h, -h], [1, h, -h], [1, h, h]);
  gl.bindVertexArray(gl.createVertexArray()); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(F), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 24, 0); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 24, 12);
  gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.enable(gl.DEPTH_TEST);
  canvas.addEventListener('webglcontextlost', () => { ready = false; stopLive(); root.classList.replace('has-gl', 'no-gl'); shelf.style.height = ''; films.forEach(f => { f.el.style.transform = f.el.style.visibility = ''; f.el.hidden = !f.shown; f.el.classList.remove('is-active'); }); });
}
const aniso = ready && gl.getExtension('EXT_texture_filter_anisotropic');

/* ---------- textures: loaded when near, frames evicted when far ---------- */
const cache = new Map(); let loading = 0;
function tex(id, kind) {
  const key = id + kind, hit = cache.get(key);
  if (hit) { hit.used = performance.now(); return hit.tex; }
  if (loading > 3 || !blocks[id]) return null;
  const rec = { tex: null, used: performance.now(), kind }; cache.set(key, rec); loading++;
  let bmp, t; (async () => {
    bmp = await createImageBitmap(await (await fetch(`assets/cut/${id}-${kind}.webp`)).blob(), { premultiplyAlpha: 'none', colorSpaceConversion: 'none' });
    // sides are 4 stacked strips; frames sit in a grid, left to right then down
    const skin = kind === 'skin', layers = skin ? 4 : 48, w = skin ? bmp.width : blocks[id].tall ? 180 : 320, cols = bmp.width / w, h = bmp.height / (layers / cols); if (!ready) return; t = gl.createTexture();
    gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D_ARRAY, t);
    gl.texStorage3D(gl.TEXTURE_2D_ARRAY, kind === 'skin' ? 7 : 5, gl.RGBA8, w, h, layers);
    // cut the stacked image into layers a few at a time so scrolling never stalls
    const step = kind === 'skin' ? 4 : 12;
    for (let i = 0; i < layers; i += step) {
      const parts = await Promise.all(Array.from({ length: Math.min(step, layers - i) }, (_, k) => createImageBitmap(bmp, (i + k) % cols * w, Math.floor((i + k) / cols) * h, w, h)));
      if (!ready) return; gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D_ARRAY, t);
      parts.forEach((b, k) => { gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, i + k, w, h, 1, gl.RGBA, gl.UNSIGNED_BYTE, b); b.close(); });
      await new Promise(r => setTimeout(r));
    }
    gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D_ARRAY, t); gl.generateMipmap(gl.TEXTURE_2D_ARRAY);
    gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    if (aniso) gl.texParameterf(gl.TEXTURE_2D_ARRAY, aniso.TEXTURE_MAX_ANISOTROPY_EXT, 8);
    rec.tex = t; wake = 3;
    const cores = [...cache.entries()].filter(([, r]) => r.kind === 'core' && r.tex);
    if (cores.length > (coarse ? 6 : 14)) { const [k, r] = cores.sort((a, b) => a[1].used - b[1].used)[0]; gl.deleteTexture(r.tex); cache.delete(k); }
  })().catch(() => { if (t && ready) gl.deleteTexture(t); setTimeout(() => cache.delete(key), 4000); }).finally(() => { bmp?.close(); loading--; wake = 3; });
  return null;
}
function clipTexture() {
  const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, t);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
  for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
  return t;
}
const feed = (t, v) => { gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, v); };

function resize() {
  vw = root.clientWidth; vh = innerHeight; const dpr = Math.min(devicePixelRatio || 1, coarse ? 1.75 : 2);
  canvas.width = Math.round(vw * dpr); canvas.height = Math.round(vh * dpr);
  const fov = 26 * DEG, f = 1 / Math.tan(fov / 2); cam = vh * f / 2; const near = cam * .12, far = cam * 9;
  VP = mul(new Float32Array([f * vh / vw, 0, 0, 0, 0, f, 0, 0, 0, 0, (far + near) / (near - far), -1, 0, 0, 2 * far * near / (near - far), 0]), tr(0, 0, -cam));
  wake = 3; measure();
}
const at = (x, y, z = 0) => tr(x - vw / 2, vh / 2 - y, z);
const project = (m, x, y, z) => { const v = mul(VP, m), w = v[3] * x + v[7] * y + v[11] * z + v[15]; return [(1 + (v[0] * x + v[4] * y + v[8] * z + v[12]) / w) * vw / 2, (1 - (v[1] * x + v[5] * y + v[9] * z + v[13]) / w) * vh / 2]; };

/* one piece of a block, between two times */
function piece(film, m, L, h, w, a, b, o = {}) {
  if (b - a < 1e-4) return;
  const skin = film && !film.sheet && tex(film.id, 'skin'), core = film && !film.sheet && (o.core || o.clip) ? tex(film.id, 'core') : null;
  gl.useProgram(P.block.p); const u = P.block.u;
  gl.uniformMatrix4fv(u.vp, false, VP); gl.uniformMatrix4fv(u.m, false, m); gl.uniform3f(u.size, L, h, w); gl.uniform2f(u.span, a, b);
  gl.uniform3fv(u.tint, o.tint || room.map(v => v * .8)); gl.uniform1f(u.alpha, o.alpha ?? 1); gl.uniform1f(u.lit, o.lit || 0); gl.uniform1f(u.blank, o.blank || 0);
  gl.uniform1f(u.fogFrom, o.fogFrom ?? cam); gl.uniform1f(u.fogLen, o.fog || 0);
  gl.uniform2f(u.wipe, ...(o.wipe || [0, 0])); gl.uniform1i(u.skin, 0); gl.uniform1i(u.core, 1); gl.uniform1i(u.clip, 2);
  gl.uniform1f(u.hasSkin, skin ? 1 : 0); gl.uniform1f(u.hasCore, core ? 1 : 0); gl.uniform1f(u.hasClip, o.clip ? (o.clipMix ?? 1) : 0);
  if (skin) { gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D_ARRAY, skin); }
  if (core) { gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D_ARRAY, core); }
  if (o.clip) { gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, o.clip); gl.uniform4fv(u.crop, o.crop || [0, 0, 1, 1]); }
  gl.drawArrays(gl.TRIANGLES, 0, 36);
}
function shadow(m, L, h, w, a, b, strength, blur, o = {}) {
  gl.useProgram(P.shadow.p); const u = P.shadow.u;
  gl.uniformMatrix4fv(u.vp, false, VP); gl.uniformMatrix4fv(u.m, false, m); gl.uniform3f(u.size, L, h, w); gl.uniform2f(u.span, a, b);
  gl.uniform1f(u.blur, blur); gl.uniform1f(u.drop, o.drop ?? h * .1); gl.uniform1f(u.strength, strength); gl.uniform1f(u.fogFrom, o.fogFrom ?? cam); gl.uniform1f(u.fogLen, o.fog || 0);
  gl.uniform2f(u.wipe, ...(o.wipe || [0, 0])); gl.uniform3f(u.ink, room[0] * .16, room[1] * .16, room[2] * .2);
  gl.depthMask(false); gl.drawArrays(gl.TRIANGLES, 18, 6); gl.drawArrays(gl.TRIANGLES, 0, 6); gl.depthMask(true);
}
/* the cut: right-hand part swings back on its rear edge, like the clapper */
function opened(g, c, w, open) {
  return chain(g, tr(c + w * .2 * open, 0, -w / 2), ry(open * 70 * DEG), tr(-c, 0, w / 2));
}

/* ---------- springs ---------- */
let dt = .016;
function go(o, k, to, speed) { const d = to - o[k]; if (Math.abs(d) < 5e-4 * Math.max(1, Math.abs(to))) { o[k] = to; return; } o[k] = reduced ? to : o[k] + d * (1 - Math.exp(-dt * speed)); wake = Math.max(wake, 2); }

/* ---------- opening block: ten films joined end to end ---------- */
const HERO = [['film-19', .155], ['film-11', .6], ['film-9', .475], ['film-26', .37], ['film-10', .63], ['film-0', .42], ['film-16', .675], ['film-23', .02], ['film-1', .25], ['film-12', .355]].filter(([id]) => byId[id]);
const HOLD = 2.75, heroEl = $('.hero'), heroMark = $('.hero-mark'), openWord = $('.word-open'), heroBeam = $('.hero-beam');
const heroClip = $('#hero-clip'); let heroTex, heroRect = null;
const H = { i: 0, s: null, open: 0, phase: 'wait', at: 0, scrub: null, word: 0 };
function drawHero(now) {
  const box = heroBeam.getBoundingClientRect(); if (box.bottom < -200 || box.top > vh + 200) { if (heroClip && !heroClip.paused) heroClip.pause(); return; }
  const narrow = vw < 760, h = box.height, w = h * 16 / 9, pps = narrow ? 9 : 15, yaw = 9 * DEG, pitch = 13 * DEG;
  let x = 0; const seg = HERO.map(([id, t]) => { const f = byId[id], L = f.d * pps, r = { f, t, x, L }; x += L; return r; }), total = x;
  const waiting = root.classList.contains('intro-active') && !root.classList.contains('intro-revealed');
  if (H.phase === 'wait' && !waiting) { H.phase = 'hold'; H.at = now; }
  if (waiting) wake = 2;
  if (H.phase === 'shut' && H.open < .06) { H.i = (H.i + 1) % HERO.length; H.phase = 'slide'; }
  let target = seg[H.i].x + seg[H.i].t * seg[H.i].L;
  if (H.phase === 'slide' && Math.abs(H.s - target) < 14) { H.phase = 'hold'; H.at = now; }
  if (H.phase === 'hold' && !reduced && !H.scrub && now - H.at > HOLD * 1000 + 250) H.phase = 'shut';
  if (H.scrub !== null) target = H.scrub * total;
  if (H.s === null) H.s = target; if (H.phase !== 'shut' || H.scrub !== null) go(H, 's', target, H.scrub !== null ? 9 : 7);
  go(H, 'open', H.phase === 'hold' || H.scrub !== null ? 1 : 0, H.phase === 'shut' ? 20 : 7);
  if (!reduced && H.phase === 'hold' && H.scrub === null) wake = 2;
  const k = Math.max(0, seg.findIndex(s => H.s < s.x + s.L)), cur = seg[k], lt = clamp((H.s - cur.x) / cur.L);
  if (H.scrub !== null) H.i = k;
  setRoomFrom = cur.f;
  const px = box.left + box.width * (narrow ? .12 : .44), py = box.top + box.height / 2;
  const back = 1 - H.open; // closed: the camera pulls back so the whole joint is visible
  const g = chain(at(px, py - h * .16 * back, -w * .4 - cam * .42 * back), rx(pitch), ry(yaw), tr(-H.s, 0, 0)), gb = opened(g, H.s, w, H.open);
  const back0 = (1 - H.open) * .42, fog = { fog: cam * 1.1, fogFrom: cam * (1.2 + back0) };
  // live frame
  let clip = null;
  if (heroClip && H.scrub === null && !reduced && heroClip.readyState >= 2) {
    const want = H.i * HOLD; heroTex ||= clipTexture();
    if (H.phase === 'slide' && !H.cued) { heroClip.currentTime = want + .02; heroClip.pause(); H.cued = true; }
    if (H.phase === 'hold') { H.cued = false; if (heroClip.paused && heroClip.currentTime < want + HOLD - .3) heroClip.play().catch(() => {}); if (heroClip.currentTime > want + HOLD - .2) heroClip.pause();
      if (!heroClip.seeking && heroClip.currentTime >= want && heroClip.currentTime < want + HOLD) { feed(heroTex, heroClip); clip = heroTex; } }
    if (H.phase === 'shut') { heroClip.pause(); clip = H.fed ? heroTex : null; }
    H.fed = !!clip;
  } else if (heroClip && !heroClip.paused) heroClip.pause();
  shadow(g, total, h, w, 0, H.s / total, .5, h * .28, fog); shadow(gb, total, h, w, H.s / total, 1, .5, h * .28, fog);
  seg.forEach((s, i) => {
    const gx = (m) => mul(m, tr(s.x, 0, 0));
    if (Math.abs(s.x + s.L / 2 - H.s) - s.L / 2 > vw * 3) return;
    if (i < k) piece(s.f, gx(g), s.L, h, w, 0, 1, fog);
    else if (i > k) piece(s.f, gx(gb), s.L, h, w, 0, 1, fog);
    else { piece(s.f, gx(g), s.L, h, w, 0, lt, { ...fog, core: true }); piece(s.f, gx(gb), s.L, h, w, lt, 1, { ...fog, core: true, clip, lit: H.open }); }
  });
  const next = seg[(H.i + 1) % seg.length]; tex(next.f.id, 'core'); tex(next.f.id, 'skin');
  const a = project(gb, H.s, h / 2, -w / 2), b = project(gb, H.s, -h / 2, w / 2);
  heroRect = { left: a[0], top: a[1], width: b[0] - a[0], height: b[1] - a[1], film: cur.f, t: lt };
  heroMark.style.transform = `translate(${a[0].toFixed(1)}px,${(b[1] - box.top + 14).toFixed(1)}px)`; heroMark.style.opacity = clamp(H.open * 2 - 1);
  const label = `${cur.f.title}`, tc = `${clock(lt * cur.f.d)} / ${clock(cur.f.d)}`;
  if (H.label !== label + tc) { H.label = label + tc; $('b', heroMark).textContent = label; $('span', heroMark).textContent = tc; }
  if (Math.abs(H.word - H.open) > .004) { H.word = H.open; openWord.style.fontVariationSettings = `"wdth" ${mix(62, 128, H.open).toFixed(1)}`; }
}
let setRoomFrom = null;

/* ---------- the stack: every film, to the same time scale ---------- */
const stack = $('.stack'), shelf = $('.stack-rows'); let G = {}, active = null, hovered = null, focused = null, lastY = 0;
const liveVid = Object.assign(document.createElement('video'), { muted: true, playsInline: true, loop: true, preload: 'auto' });
liveVid.setAttribute('muted', ''); let liveTex, liveFilm = null, liveSince = 0, liveMix = 0, rowRect = null;
function measure() {
  const narrow = vw < 760, rowH = narrow ? 92 : 56, pad = parseFloat(getComputedStyle(shelf).paddingLeft) || 0;
  G = { narrow, rowH, pps: narrow ? Math.max(3.6, vw / 78) : Math.max(9, vw / 125), left: narrow ? 22 : Math.max(330, vw * .31), thin: narrow ? 20 : 30,
    wide: narrow ? Math.min(150, vw * .4) : clamp(vh * .3, 190, 290), tall: narrow ? 250 : clamp(vh * .46, 280, 430) };
  G.gapTop = narrow ? 134 : 44; G.gapBot = narrow ? 176 : 84;
  layout();
}
const full = f => f.sheet ? G.wide : f.tall ? G.tall : G.wide;
function layout() {
  const list = films.filter(f => f.shown); list.forEach((f, k) => { f.k = k; }); films.forEach(f => f.el.style.setProperty('--half', full(f) / 2 + 'px'));
  G.edge = Math.max(G.tall, G.wide) / 2 + G.gapTop; G.list = list;
  shelf.style.height = list.length * G.rowH + G.edge * 2 + 'px'; wake = 3;
}
const baseY = f => G.edge + (f.k + .5) * G.rowH;
const span = f => [full(f) / 2 + G.gapTop, full(f) / 2 + G.gapBot];
function pickAt(y) { // which film sits under the pointer, given how the stack has parted
  if (active && active.shown) { const [u, d] = span(active), c = baseY(active); if (y > c - u && y < c + d) return active;
    y += y < c ? u - G.rowH / 2 : -(d - G.rowH / 2); }
  return G.list[clamp(Math.floor((y - G.edge) / G.rowH), 0, G.list.length - 1)];
}
const widthOf = (f, h) => f.sheet ? h * 16 / 9 : f.tall ? h * 9 / 16 : h * 16 / 9;
const lengthOf = f => f.sheet ? 5 : f.d * G.pps;
const roomFor = f => Math.min(lengthOf(f), Math.max(40, vw - G.left - widthOf(f, full(f)) * 1.24 - (G.narrow ? 14 : 40)));
let scrubbing = false;
function drawStack(now) {
  const box = shelf.getBoundingClientRect(), seen = box.bottom > -100 && box.top < vh + 100;
  if (!seen) { if (liveFilm) stopLive(); return; }
  const mid = G.narrow ? vh * .46 : vh * .5;
  let want = hovered || focused; if (!want || !want.shown) want = pickAt(clamp(mid - box.top, G.edge, box.height - G.edge));
  if (want !== active) { active = want; films.forEach(f => f.el.classList.toggle('is-active', f === active)); liveSince = now; stopLive(); wake = 3; }
  if (box.top < vh * .6 && box.bottom > vh * .4) setRoomFrom = active;
  const [u, d] = active ? span(active) : [0, 0];
  let live = null;
  if (active && !active.sheet && !reduced && !dialog.open && !navigator.connection?.saveData) {
    if (now - liveSince > 480 && liveFilm !== active) startLive(active);
    if (liveFilm === active && liveVid.readyState >= 2 && !liveVid.seeking && !liveVid.paused) { liveTex ||= clipTexture(); feed(liveTex, liveVid); live = liveTex; liveMix = Math.min(1, liveMix + dt * 5); wake = 2; }
    else if (now - liveSince < 900) wake = 2;
  }
  for (const f of films) {
    const on = f === active;
    go(f, 'vis', f.shown ? 1 : 0, 9); if (!f.shown && f.vis < .01) { f.el.style.visibility = 'hidden'; continue; }
    f.el.style.visibility = '';
    const shift = !active || on ? 0 : f.k < active.k ? -(u - G.rowH / 2) : d - G.rowH / 2, ty = baseY(f) + shift;
    if (!f.placed) { f.y = ty; f.placed = true; } go(f, 'y', ty, 11); go(f, 'grow', on ? 1 : 0, 10); go(f, 'open', on ? 1 : 0, on ? 6.5 : 16); go(f, 't', f.tt, 12);
    const sy = box.top + f.y;
    f.el.style.transform = `translate3d(0,${f.y.toFixed(1)}px,0)`;
    if (sy < -500 || sy > vh + 500) continue;
    const h = mix(G.thin, full(f), f.grow), w = widthOf(f, h), L = lengthOf(f), c = f.t * L, use = roomFor(f);
    const px = G.left + mix(0, f.t * use, f.grow) , yaw = mix(G.narrow ? 2 : 5, 9, f.grow) * DEG, pitch = mix(24, 13, f.grow) * DEG;
    const lift = -w * .42 * f.grow, g = chain(at(px, sy, lift), rx(pitch), ry(yaw), tr(-c * f.grow, 0, 0)), gb = opened(g, c, w, f.open);
    const px1 = canvas.width / vw, o = { alpha: f.vis, fogFrom: cam * 1.2, fog: cam * .9, wipe: G.narrow || f.grow < .01 ? [0, 0] : [(G.left - 4) * px1, 30 * px1] };
    if (f.sheet) { // a single frame: stands facing you
      const m = chain(at(G.left + 6, sy, lift), rx(mix(24, 8, f.grow) * DEG), ry(mix(12, 78, f.grow) * DEG), tr(0, 0, w / 2 * f.grow));
      f.tex ||= sheetTex(f); shadow(m, L, h, w, 0, 1, .4 * f.vis, h * .2); piece(f, m, L, h, w, 0, 1, { ...o, clip: f.tex, lit: 1 }); if (on) rowRect = corners(m, 0, h, w, f); continue;
    }
    const s = .42 * f.vis, blur = mix(9, h * .24, f.grow);
    if (f.open < .004) { shadow(g, L, h, w, 0, 1, s, blur, o); piece(f, g, L, h, w, 0, 1, { ...o, core: f.grow > .02 }); }
    else {
      shadow(g, L, h, w, 0, f.t, s, blur, o); shadow(gb, L, h, w, f.t, 1, s, blur, o);
      piece(f, g, L, h, w, 0, f.t, { ...o, core: true }); piece(f, gb, L, h, w, f.t, 1, { ...o, core: true, lit: f.open, clip: on ? live : null, clipMix: liveMix, crop: f.crop });
    }
    if (on) {
      rowRect = corners(gb, c, h, w, f);
      const sec = liveFilm === f && live ? liveVid.currentTime : f.t * f.d, label = clock(sec) + ' / ' + clock(f.d); if (f.label !== label) { f.label = label; $('.at', f.el).textContent = label; }
      const cue = $('.cue'); cue.style.transform = `translate(${rowRect.left.toFixed(1)}px,${(rowRect.top + rowRect.height - box.top + 10).toFixed(1)}px)`; cue.style.opacity = clamp(f.open * 3 - 2); const say = `Play from ${clock(f.t * f.d)}`; if (cue.textContent !== say) cue.textContent = say;
    } 
  }
  if (active?.sheet) $('.cue').style.opacity = 0;
  if (active) { const n = G.list[active.k + 1], p = G.list[active.k - 1]; [n, p].forEach(f => f && !f.sheet && tex(f.id, 'core')); }
}
const corners = (m, c, h, w, f) => { const a = project(m, c, h / 2, -w / 2), b = project(m, c, -h / 2, w / 2); return { left: a[0], top: a[1], width: b[0] - a[0], height: b[1] - a[1], film: f }; };
function sheetTex(f) { const t = clipTexture(), im = new Image(); im.onload = () => { gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, im); wake = 3; }; im.src = f.el.dataset.poster; return t; }
function startLive(f) { liveFilm = f; liveMix = 0; liveVid.src = f.src; cueAt(liveVid, f.tt * f.d); liveVid.play().catch(() => {}); }
function stopLive() { if (!liveFilm) return; liveFilm = null; liveMix = 0; liveVid.pause(); liveVid.removeAttribute('src'); liveVid.load(); }
function scrubTo(f, x) { if (f.sheet) return; const w = widthOf(f, full(f)); f.tt = clamp((x - G.left) / Math.max(roomFor(f), 60), .005, .985); if (Math.abs(f.tt - f.t) * f.d > .15) { liveSince = performance.now() - 200; if (liveFilm) stopLive(); } wake = 3; }

shelf.addEventListener('pointermove', e => {
  if (!ready) return;
  if (e.pointerType === 'touch') { if (!scrubbing) return; const dx = Math.abs(e.clientX - scrubbing.x), dy = Math.abs(e.clientY - scrubbing.y); if (!scrubbing.on) { if (dx < 9 || dx < dy * 1.4) return; scrubbing.on = true; } if (active) { active.tt = clamp(scrubbing.t + (e.clientX - scrubbing.x) / (vw * .7), .005, .985); active.touched = true; stopLive(); liveSince = performance.now() - 200; wake = 3; } return; }
  const y = e.clientY - shelf.getBoundingClientRect().top, f = pickAt(y); if (!f) return;
  if (f !== hovered) hovered = f; if (e.clientX > G.left - 30 && !(f.lockX && Math.abs(e.clientX - f.lockX) < 4)) scrubTo(f, e.clientX); wake = 3;
});
shelf.addEventListener('pointerdown', e => { if (e.pointerType === 'touch' && active) scrubbing = { x: e.clientX, y: e.clientY, t: active.t }; });
['pointerup', 'pointercancel'].forEach(n => addEventListener(n, () => setTimeout(() => { scrubbing = false; })));
shelf.addEventListener('pointerleave', () => { hovered = null; wake = 3; });
shelf.addEventListener('click', e => {
  if (e.metaKey || e.ctrlKey || e.shiftKey || !ready) return; e.preventDefault();
  const y = e.clientY - shelf.getBoundingClientRect().top, link = e.target.closest('.film a'), f = e.detail === 0 && link ? byId[link.id] : pickAt(y); if (!f) return;
  if (f !== active && e.detail !== 0) { const r = f; scrollBy({ top: shelf.getBoundingClientRect().top + baseY(f) - vh * .46, behavior: reduced ? 'auto' : 'smooth' }); hovered = coarse ? null : r; return; }
  screenFilm(f, f.t, f === active ? rowRect : null);
});
films.forEach(f => {
  f.a.addEventListener('focus', () => { if (f.a.matches(':focus-visible')) { focused = f; hovered = null; wake = 3; requestAnimationFrame(() => { const y = shelf.getBoundingClientRect().top + baseY(f); if (y < 160 || y > vh - 200) scrollBy({ top: y - vh / 2 }); }); } });
  f.a.addEventListener('blur', () => { if (focused === f) focused = null; });
  f.a.addEventListener('keydown', e => { const s = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (s && !f.sheet) { e.preventDefault(); f.tt = clamp(f.tt + s * Math.max(1 / f.d, .02), .005, .985); stopLive(); liveSince = performance.now(); wake = 3; } });
  f.a.addEventListener('click', e => { if (ready || e.metaKey || e.ctrlKey || e.shiftKey) return; e.preventDefault(); screenFilm(f, 0, null); });
});

/* filters */
const pills = $('.pills'), count = $('#count');
pills.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  $$('button', pills).forEach(x => x.setAttribute('aria-pressed', x === b));
  films.forEach(f => { f.shown = b.dataset.filter === 'all' || f.cat === b.dataset.filter; f.el.toggleAttribute('data-off', !f.shown); f.a.tabIndex = f.shown ? 0 : -1; if (!ready) f.el.hidden = !f.shown; });
  hovered = focused = null; tally(); if (ready) layout();
});
function tally() { const l = films.filter(f => f.shown), s = l.reduce((a, f) => a + f.d, 0); count.textContent = `${l.length} pieces, ${Math.floor(s / 60)} min ${Math.round(s % 60)} s of finished film`; }

/* ---------- taken apart: block -> spiral -> contact sheet ---------- */
const apart = $('.apart'), APART = byId['film-19'], sheetNote = $('.apart-note');
function drawApart() {
  const box = apart.getBoundingClientRect(); if (box.bottom < 0 || box.top > vh) return;
  if (!APART) return; const p = clamp(-box.top / (box.height - vh)); setRoomFrom = APART;
  const core = tex(APART.id, 'core'); tex(APART.id, 'skin'); const off = clamp(box.top, -vh, vh) > 0 ? box.top : box.bottom < vh ? box.bottom - vh : 0;
  const narrow = vw < 760, a = clamp(p / .52), b = clamp((p - .56) / .34), cols = narrow ? 4 : 8, rows = 48 / cols;
  const cw = Math.min((vw - (narrow ? 32 : 96)) / cols, (vh - (narrow ? 210 : 230)) / rows * 16 / 9), ch = cw * 9 / 16, H0 = Math.min(vh * .4, vw * .42), W0 = H0 * 16 / 9, len = Math.min(vw * .55, 760);
  if (p < .001 && box.top >= 0) wake = Math.max(wake, 1);
  const spin = p * 5.2;
  const items = [];
  for (let i = 0; i < 48; i++) {
    const q = i / 47, s1 = ease(clamp(a * 1.7 - q * .7)), s2 = ease(clamp(b * 1.8 - q * .8));
    // 1. in the block
    const y0 = 9 * DEG, bx = vw / 2 + (q - .5) * len * Math.cos(y0), bz = -(q - .5) * len * Math.sin(y0);
    // 2. on the spiral
    const th = q * Math.PI * 4.4 - spin - .6, R = Math.min(vw * .36, 620) * (narrow ? 1.05 : 1), sx = vw / 2 + Math.sin(th) * R, sz = Math.cos(th) * R - R * .55, syy = vh / 2 + (narrow ? 64 : 78) + (q - .5) * vh * (narrow ? .8 : .72), sh = H0 * (narrow ? .5 : .46);
    // 3. on the contact sheet
    const gx = vw / 2 + (i % cols - (cols - 1) / 2) * cw, gy = vh / 2 + (narrow ? 34 : 42) + (Math.floor(i / cols) - (rows - 1) / 2) * ch;
    const x = mix(mix(bx, sx, s1), gx, s2), y = mix(mix(vh / 2 + 30, syy, s1), gy, s2), z = mix(mix(bz, sz, s1), 0, s2), h = mix(mix(H0 * .82, sh, s1), ch * .93, s2);
    const yaw = mix(mix(y0, Math.PI / 2 - (narrow ? .1 : 0) + Math.atan2(Math.sin(th), Math.cos(th)) * .75, s1), Math.PI / 2, s2), pit = mix(mix(13, 5, s1), 0, s2) * DEG;
    items.push([z, i, chain(at(x, y + off, z), rx(pit), ry(yaw)), h, mix(mix(len / 47, 3, clamp(s1 * 5)), 1.5, s2)]);
  }
  const whole = a < .002 && b === 0;
  if (whole) { const m = chain(at(vw / 2, vh / 2 + 30 + off), rx(13 * DEG), ry(9 * DEG), tr(-len / 2, 0, 0)); shadow(m, len, H0 * .82, W0 * .82, 0, 1, .5, H0 * .2); piece(APART, m, len, H0 * .82, W0 * .82, 0, 1, { core: true }); }
  else if (core) for (const [, i, m, h, th] of items) piece(APART, mul(m, tr(-(i + .5) / 48 * th * 48, 0, 0)), th * 48, h, h * 16 / 9, i / 48, (i + 1) / 48, { core: true, lit: Math.max(b, .7) });
  const step = p < .06 ? 0 : p < .58 ? 1 : 2; if (apart.dataset.step !== String(step)) apart.dataset.step = step;
}

/* ---------- the blank block: a brief you can hold ---------- */
const brief = $('.brief'), lenIn = $('#len'), lenOut = $('#len-out'), send = $('#send'), blankBox = $('.blank'), B = { L: 0, w: 0, h: 0, open: 0 };
const STEPS = [6, 10, 15, 20, 30, 45, 60, 75, 90, 120, 180, 240, 300, 480, 600];
function brieflet() {
  const s = STEPS[+lenIn.value], shape = $('input[name=shape]:checked').value;
  lenOut.textContent = clock(s); lenIn.setAttribute('aria-valuetext', s < 60 ? s + ' seconds' : clock(s) + ' minutes');
  send.href = 'mailto:gil.aistudio@gmail.com?subject=' + encodeURIComponent(`Project: a ${clock(s)} ${shape} film`) + '&body=' + encodeURIComponent(`Hi Gil,\n\nLength: about ${clock(s)}\nShape: ${shape}\nWhat we're making: \nWho it's for and where it plays: \nTarget date: \nFootage or references: \n`);
  B.s = s; B.shape = shape; wake = 3;
}
brief.addEventListener('input', brieflet); brieflet();
function drawBlank() {
  const box = blankBox.getBoundingClientRect(); if (box.bottom < -200 || box.top > vh + 200) return;
  if (box.top < vh * .7) setRoomFrom = null;
  const tall = B.shape === 'vertical', sq = B.shape === 'square', h = box.height * (tall ? .8 : sq ? .62 : .54), w = tall ? h * 9 / 16 : sq ? h : h * 16 / 9;
  go(B, 'w', w, 9); go(B, 'h', h, 9); go(B, 'L', mix(.07, .8, Math.log(B.s / 6) / Math.log(100)) * box.width, 9);
  const g = chain(at(box.left + box.width * .08, box.top + box.height * .56), rx(15 * DEG), ry(16 * DEG));
  shadow(g, B.L, B.h, B.w, 0, 1, .42, B.h * .24); piece(null, g, B.L, B.h, B.w, 0, 1, { tint: [.985, .985, .97], blank: Math.max(5, B.L / Math.min(60, B.s)) });
}

/* ---------- loop ---------- */
let prev = 0;
function frame(now) {
  if (!ready) return; requestAnimationFrame(frame); dt = Math.min(.05, (now - prev) / 1000); prev = now;
  if (document.hidden || wake <= 0 || dialog.open && !dialog.classList.contains('is-moving')) return; wake--;
  gl.viewport(0, 0, canvas.width, canvas.height); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
  setRoomFrom = undefined; drawHero(now); drawStack(now); drawApart(); drawBlank();
  if (setRoomFrom !== undefined) setRoom(setRoomFrom);
  let moved = 0; room = room.map((v, i) => { const n = v + (roomTo[i] - v) * (reduced ? 1 : 1 - Math.exp(-dt * 3.2)); moved += Math.abs(roomTo[i] - n); return n; });
  if (moved > .003) wake = Math.max(wake, 2); root.style.setProperty('--room', `rgb(${room.map(v => Math.round(v * 255)).join(' ')})`);
}

/* ---------- screening ---------- */
const dialog = $('#screen'), vid = $('#film'), still = $('#still'), bar = $('#bar'), head = $('.bar-head'), barTime = $('#bar-time'), playBtn = $('#play'), muteBtn = $('#mute'); let now = null, from = null, raf = 0;
function screenFilm(f, t = 0, rect = null) {
  stopLive(); now = f; from = document.activeElement === document.body ? f.a : document.activeElement;
  $('#s-title').textContent = f.title; $('#s-kind').textContent = f.meta; $('#s-note').textContent = f.note || f.text;
  const full = $('#s-full'); full.hidden = !f.el.dataset.full; if (f.el.dataset.full) { full.href = f.el.dataset.full; full.textContent = `Watch all ${f.el.dataset.length} on Google Drive`; }
  $('#s-ask').href = 'mailto:gil.aistudio@gmail.com?subject=' + encodeURIComponent('Something like ' + f.title) + '&body=' + encodeURIComponent(`Hi Gil,\n\nI watched ${f.title} and have a similar project in mind.\n\nWhat we're making: \nTarget date: `);
  const refs = $('#s-refs'); refs.hidden = !f.refs; refs.open = false; $('div', refs).replaceChildren(...(f.refs ? f.refs.split('|') : []).map((src, i) => Object.assign(new Image(), { src, loading: 'lazy', alt: `${f.title}, production still ${i + 1}` })));
  dialog.classList.toggle('is-sheet', f.sheet); dialog.classList.toggle('is-tall', f.tall); still.hidden = !f.sheet; vid.hidden = f.sheet;
  if (f.sheet) { still.src = f.src; still.alt = f.title; vid.removeAttribute('src'); vid.load(); }
  else {
    vid.poster = ''; vid.src = f.src; cueAt(vid, t * f.d); vid.setAttribute('aria-label', f.title);
    bar.style.setProperty('--strip', `url("assets/cut/${f.id}-skin.webp")`); bar.setAttribute('aria-valuemax', Math.round(f.d)); vid.play().catch(() => { vid.muted = true; vid.play().catch(() => {}); });
  }
  if (!dialog.open) dialog.showModal(); tick();
  const shell = $('.shell'), to = shell.getBoundingClientRect();
  if (rect && !reduced && to.width) shell.animate([{ transform: `translate(${rect.left - to.left}px,${rect.top - to.top}px) scale(${rect.width / to.width},${rect.height / to.height})` }, { transform: 'none' }], { duration: 620, easing: 'cubic-bezier(.2,.9,.2,1)' });
  dialog.focus({ preventScroll: true }); dialog.scrollTop = 0;
}
function tick() {
  cancelAnimationFrame(raf); if (!dialog.open || !now) return; const d = vid.duration || now.d || 1, x = vid.currentTime / d;
  head.style.left = x * 100 + '%'; const s = `${clock(vid.currentTime)} / ${clock(d)}`; if (barTime.textContent !== s) { barTime.textContent = s; bar.setAttribute('aria-valuenow', Math.round(vid.currentTime)); bar.setAttribute('aria-valuetext', s); }
  raf = requestAnimationFrame(tick);
}
const seek = x => { const r = bar.getBoundingClientRect(); vid.currentTime = clamp((x - r.left) / r.width) * (vid.duration || now.d); };
bar.addEventListener('pointerdown', e => { bar.setPointerCapture(e.pointerId); seek(e.clientX); }); bar.addEventListener('pointermove', e => { if (bar.hasPointerCapture(e.pointerId)) seek(e.clientX); });
const toggle = () => vid.paused ? vid.play() : vid.pause();
playBtn.addEventListener('click', toggle); vid.addEventListener('click', toggle); ['play', 'pause'].forEach(n => vid.addEventListener(n, () => { playBtn.textContent = vid.paused ? 'Play' : 'Pause'; }));
const sound = () => { muteBtn.textContent = vid.muted ? 'Sound on' : 'Sound off'; }; muteBtn.addEventListener('click', () => { vid.muted = !vid.muted; }); vid.addEventListener('volumechange', sound); sound();
$('#full').addEventListener('click', () => (vid.requestFullscreen || vid.webkitEnterFullscreen)?.call(vid));
const hop = n => { const l = films.filter(f => f.shown); screenFilm(l[(l.indexOf(now) + n + l.length) % l.length], 0); };
$('#prev').addEventListener('click', () => hop(-1)); $('#next').addEventListener('click', () => hop(1)); $('#close').addEventListener('click', () => dialog.close());
dialog.addEventListener('click', e => { if (e.target === dialog) dialog.close(); });
dialog.addEventListener('keydown', e => {
  if (now?.sheet) return; if (e.key === ' ' && !e.target.closest('button,a,summary')) { e.preventDefault(); toggle(); }
  if ((e.key === 'ArrowRight' || e.key === 'ArrowLeft')) { e.preventDefault(); vid.currentTime += (e.key === 'ArrowRight' ? 5 : -5); }
});
dialog.addEventListener('close', () => { const f = now; cancelAnimationFrame(raf); if (f && !f.sheet && f.d) { f.tt = clamp(vid.currentTime / f.d, .005, .97); f.lockX = null; } vid.pause(); vid.removeAttribute('src'); vid.load(); now = null; (from || f?.a)?.focus({ preventScroll: true }); wake = 3; });

/* hero pointer */
heroBeam.addEventListener('pointermove', e => { if (e.pointerType === 'touch') return; const r = heroBeam.getBoundingClientRect(); H.scrub = clamp((e.clientX - r.left) / r.width, .003, .997); H.phase = 'hold'; H.at = performance.now(); wake = 3; });
heroBeam.addEventListener('pointerleave', () => { H.scrub = null; H.phase = 'shut'; wake = 3; });
heroBeam.addEventListener('click', () => heroRect && screenFilm(heroRect.film, heroRect.t, heroRect));
heroBeam.addEventListener('keydown', e => {
  if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); if (heroRect) screenFilm(heroRect.film, heroRect.t, heroRect); }
  const n = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (n) { e.preventDefault(); H.i = (H.i + n - 1 + HERO.length * 2) % HERO.length; H.phase = 'shut'; if (reduced) { H.i = (H.i + 1) % HERO.length; H.phase = 'hold'; } wake = 3; }
});

/* start */
tally(); 
if (ready) {
  resize(); addEventListener('resize', resize); addEventListener('scroll', () => { wake = 3; if (!coarse) { /* pointer stays, page moves */ } }, { passive: true });
  addEventListener('wheel', () => { hovered = focused = null; }, { passive: true }); document.addEventListener('visibilitychange', () => { wake = 3; });
  document.fonts?.ready.then(resize); if (heroClip && !reduced) heroClip.load(); requestAnimationFrame(frame);
}
