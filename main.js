(function () {
  var reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var finePointer = window.matchMedia && window.matchMedia('(hover: hover) and (pointer: fine)').matches;

  /* ========================================================================
     0. WEB AUDIO HARDWARE SFX ENGINE (TACTILE CLICKS & 35MM SLATE CLACK)
     ======================================================================== */
  var sfxEnabled = false;
  var sfxCtx = null;
  var sfxBtn = document.getElementById('sfx-toggle');

  function getSfxCtx() {
    if (sfxCtx) return sfxCtx;
    try {
      var AC = window.AudioContext || window.webkitAudioContext;
      if (AC) sfxCtx = new AC();
    } catch (e) {}
    return sfxCtx;
  }

  function sfxClick(pitch) {
    if (!sfxEnabled) return;
    var ctx = getSfxCtx();
    if (!ctx) return;
    try {
      if (ctx.state === 'suspended') ctx.resume().catch(function () {});
      var t = ctx.currentTime;
      var osc = ctx.createOscillator();
      var g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(pitch || 920, t);
      osc.frequency.exponentialRampToValueAtTime(240, t + 0.028);
      g.gain.setValueAtTime(0.08, t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.032);
      osc.connect(g); g.connect(ctx.destination);
      osc.start(t); osc.stop(t + 0.035);
    } catch (e) {}
  }

  function sfxClap() {
    if (!sfxEnabled) return;
    var ctx = getSfxCtx();
    if (!ctx) return;
    try {
      if (ctx.state === 'suspended') ctx.resume().catch(function () {});
      var t = ctx.currentTime;
      // Short filtered white-noise transient (wooden clapperboard snap)
      var len = Math.floor(ctx.sampleRate * 0.07);
      var buf = ctx.createBuffer(1, len, ctx.sampleRate);
      var ch = buf.getChannelData(0);
      for (var i = 0; i < len; i++) {
        ch[i] = (Math.random() * 2 - 1) * Math.exp(-i / (ctx.sampleRate * 0.014));
      }
      var noise = ctx.createBufferSource();
      noise.buffer = buf;
      var bp = ctx.createBiquadFilter();
      bp.type = 'bandpass'; bp.frequency.value = 1650; bp.Q.value = 1.4;
      var g = ctx.createGain();
      g.gain.setValueAtTime(0.32, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.068);
      noise.connect(bp); bp.connect(g); g.connect(ctx.destination);
      noise.start(t);
    } catch (e) {}
  }

  if (sfxBtn) {
    sfxBtn.addEventListener('click', function () {
      sfxEnabled = !sfxEnabled;
      sfxBtn.classList.toggle('on', sfxEnabled);
      sfxBtn.setAttribute('aria-pressed', sfxEnabled ? 'true' : 'false');
      if (sfxEnabled) sfxClick(1180);
    });
  }

  /* ========================================================================
     1. LIVE MANILA (GMT+8) 24FPS TIMECODE HUD + SLATE INTRO
     ======================================================================== */
  var tcEl = document.getElementById('live-tc');
  var slateTc = document.getElementById('slate-tc');
  function formatManilaTC() {
    var now = new Date();
    var utcMs = now.getTime() + now.getTimezoneOffset() * 60000;
    var mnl = new Date(utcMs + 8 * 3600000);
    var hh = String(mnl.getHours()).padStart(2, '0');
    var mm = String(mnl.getMinutes()).padStart(2, '0');
    var ss = String(mnl.getSeconds()).padStart(2, '0');
    var ff = String(Math.floor((mnl.getMilliseconds() / 1000) * 24)).padStart(2, '0');
    return hh + ':' + mm + ':' + ss + ':' + ff;
  }
  function updateTC() {
    var val = formatManilaTC();
    if (tcEl) tcEl.textContent = val;
    if (slateTc) slateTc.textContent = val;
  }
  updateTC();
  if (!reduced) setInterval(updateTC, 84);

  var slate = document.getElementById('slate-intro');
  function runSlate(force) {
    if (!slate) return;
    if (reduced) {
      slate.classList.add('is-hidden');
      return;
    }
    var seen = false;
    try { seen = sessionStorage.getItem('gil_slate_seen') === '1'; } catch (e) {}
    if (seen && !force) {
      slate.classList.add('is-hidden');
      return;
    }
    slate.classList.remove('is-hidden', 'is-done', 'is-clapped');
    setTimeout(function () { slate.classList.add('is-clapped'); if (force) sfxClap(); }, 220);
    setTimeout(function () { slate.classList.add('is-done'); }, 740);
    setTimeout(function () { slate.classList.add('is-hidden'); }, 1180);
    try { sessionStorage.setItem('gil_slate_seen', '1'); } catch (e) {}
  }
  runSlate(false);
  var replayBtn = document.getElementById('replay-slate');
  if (replayBtn) replayBtn.addEventListener('click', function () { runSlate(true); });

  /* ========================================================================
     2. 3-LUT LIVE COLOR GRADE SWITCHER (VISION3 / S-LOG3 CYAN / REC.709 DAYLIGHT)
     ======================================================================== */
  var LUT_META = {
    vision3: { label: 'LUT: KODAK_2383', theme: '#070709', rgb: '255, 107, 44' },
    cyan: { label: 'LUT: SONY_S-LOG3', theme: '#05080f', rgb: '56, 189, 248' },
    daylight: { label: 'LUT: REC_709_DAY', theme: '#f5f1e8', rgb: '217, 79, 28' }
  };
  var currentLut = 'vision3';
  var lutBtns = document.querySelectorAll('[data-lut-pick]');
  var eyebrowLut = document.getElementById('eyebrow-lut');
  var metaTheme = document.querySelector('meta[name="theme-color"]');

  function applyLut(name) {
    if (!LUT_META[name]) name = 'vision3';
    currentLut = name;
    document.documentElement.setAttribute('data-lut', name);
    lutBtns.forEach(function (b) {
      b.classList.toggle('on', b.getAttribute('data-lut-pick') === name);
    });
    if (eyebrowLut) eyebrowLut.textContent = LUT_META[name].label;
    if (metaTheme) metaTheme.setAttribute('content', LUT_META[name].theme);
    try { localStorage.setItem('gil_studio_lut', name); } catch (e) {}
  }
  try {
    var savedLut = localStorage.getItem('gil_studio_lut');
    if (savedLut && LUT_META[savedLut]) applyLut(savedLut);
  } catch (e) {}
  lutBtns.forEach(function (btn) {
    btn.addEventListener('click', function () { sfxClick(980); applyLut(btn.getAttribute('data-lut-pick')); });
  });

  /* ========================================================================
     3. AMBIENT 60FPS CINEMA BOKEH CANVAS
     ======================================================================== */
  var bokehCanvas = document.getElementById('bokeh-canvas');
  if (bokehCanvas && !reduced) {
    var bCtx = bokehCanvas.getContext('2d');
    var orbs = [];
    var bw = 0, bh = 0;
    function resizeBokeh() {
      bw = bokehCanvas.width = window.innerWidth;
      bh = bokehCanvas.height = window.innerHeight;
    }
    resizeBokeh();
    window.addEventListener('resize', resizeBokeh, { passive: true });
    for (var i = 0; i < 16; i++) {
      orbs.push({
        x: Math.random() * bw,
        y: Math.random() * bh,
        r: 40 + Math.random() * 110,
        vx: (Math.random() - 0.5) * 0.22,
        vy: -0.08 - Math.random() * 0.16,
        a: 0.03 + Math.random() * 0.055,
        alt: i % 4 === 0
      });
    }
    function drawBokeh() {
      if (!document.hidden && bCtx) {
        bCtx.clearRect(0, 0, bw, bh);
        var rgb = LUT_META[currentLut].rgb;
        for (var j = 0; j < orbs.length; j++) {
          var o = orbs[j];
          o.x += o.vx; o.y += o.vy;
          if (o.y < -o.r) { o.y = bh + o.r; o.x = Math.random() * bw; }
          if (o.x < -o.r) o.x = bw + o.r;
          if (o.x > bw + o.r) o.x = -o.r;
          var g = bCtx.createRadialGradient(o.x, o.y, 0, o.x, o.y, o.r);
          var c = o.alt ? '57, 211, 83' : rgb;
          g.addColorStop(0, 'rgba(' + c + ',' + o.a + ')');
          g.addColorStop(1, 'rgba(' + c + ',0)');
          bCtx.fillStyle = g;
          bCtx.beginPath();
          bCtx.arc(o.x, o.y, o.r, 0, Math.PI * 2);
          bCtx.fill();
        }
      }
      requestAnimationFrame(drawBokeh);
    }
    requestAnimationFrame(drawBokeh);
  }

  /* ========================================================================
     4. SCROLL PROGRESS BAR + ACTIVE NAV SPY
     ======================================================================== */
  var prog = document.getElementById('scroll-progress');
  var navLinks = document.querySelectorAll('.hud nav a[data-nav]');
  var spySections = ['journey', 'work', 'channels', 'lock-lab', 'pipeline', 'hire'].map(function (id) {
    return document.getElementById(id);
  }).filter(Boolean);

  function onScroll() {
    var st = window.scrollY || document.documentElement.scrollTop;
    var max = document.documentElement.scrollHeight - window.innerHeight;
    if (prog && max > 0) {
      prog.style.width = Math.min(100, (st / max) * 100).toFixed(2) + '%';
    }
    var cur = '';
    for (var s = 0; s < spySections.length; s++) {
      if (spySections[s].getBoundingClientRect().top <= 190) cur = spySections[s].id;
    }
    navLinks.forEach(function (a) {
      a.classList.toggle('active', a.getAttribute('data-nav') === cur);
    });
  }
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  /* ========================================================================
     5. POINTER EFFECTS: SPOTLIGHT, 3D MONITOR, CARD SHEEN, MAGNETIC & RETICLE
     ======================================================================== */
  var glow = document.getElementById('ambient-glow');
  var bezel = document.getElementById('monitor-bezel');
  var reticle = document.getElementById('director-reticle');
  var reticleLabel = document.getElementById('reticle-label');
  var rx = -100, ry = -100, tx = -100, ty = -100;

  if (!reduced && finePointer) {
    window.addEventListener('pointermove', function (e) {
      tx = e.clientX; ty = e.clientY;
      if (glow) {
        glow.style.setProperty('--mx', e.clientX + 'px');
        glow.style.setProperty('--my', e.clientY + 'px');
      }
      if (bezel) {
        var r = bezel.getBoundingClientRect();
        if (e.clientX >= r.left - 120 && e.clientX <= r.right + 120 && e.clientY >= r.top - 120 && e.clientY <= r.bottom + 120) {
          var nx = ((e.clientX - r.left) / r.width - 0.5) * 9;
          var ny = ((e.clientY - r.top) / r.height - 0.5) * -9;
          bezel.style.setProperty('--ry', nx.toFixed(2) + 'deg');
          bezel.style.setProperty('--rx', ny.toFixed(2) + 'deg');
        } else {
          bezel.style.setProperty('--ry', '0deg');
          bezel.style.setProperty('--rx', '0deg');
        }
      }
      if (reticle) {
        reticle.classList.add('visible');
        var target = e.target && e.target.closest ? e.target.closest('[data-cursor]') : null;
        if (target && !e.target.closest('button')) {
          reticle.classList.add('is-labeled');
          reticleLabel.textContent = target.getAttribute('data-cursor');
        } else {
          reticle.classList.remove('is-labeled');
          reticleLabel.textContent = '';
        }
      }
    }, { passive: true });

    document.addEventListener('mouseleave', function () {
      if (reticle) reticle.classList.remove('visible');
    });

    function animReticle() {
      rx += (tx - rx) * 0.22;
      ry += (ty - ry) * 0.22;
      if (reticle) reticle.style.transform = 'translate3d(' + rx.toFixed(1) + 'px,' + ry.toFixed(1) + 'px,0)';
      requestAnimationFrame(animReticle);
    }
    requestAnimationFrame(animReticle);

    // Metallic border sheen on cards
    document.querySelectorAll('.sheen-card').forEach(function (card) {
      card.addEventListener('pointermove', function (e) {
        var r = card.getBoundingClientRect();
        card.style.setProperty('--cx', (e.clientX - r.left).toFixed(0) + 'px');
        card.style.setProperty('--cy', (e.clientY - r.top).toFixed(0) + 'px');
      }, { passive: true });
    });

    // Subtle magnetic pull on primary buttons
    document.querySelectorAll('.magnetic').forEach(function (btn) {
      btn.addEventListener('pointermove', function (e) {
        var r = btn.getBoundingClientRect();
        var dx = ((e.clientX - r.left) / r.width - 0.5) * 10;
        var dy = ((e.clientY - r.top) / r.height - 0.5) * 6;
        btn.style.transform = 'translate3d(' + dx.toFixed(1) + 'px,' + (dy - 2).toFixed(1) + 'px,0)';
      }, { passive: true });
      btn.addEventListener('pointerleave', function () { btn.style.transform = ''; });
    });
  }

  /* ========================================================================
     6. INTERACTIVE 4-CHANNEL HERO REFERENCE MONITOR
     ======================================================================== */
  var heroVid = document.getElementById('hero-video');
  var monCode = document.getElementById('mon-ch-code');
  var monSpec = document.getElementById('mon-spec');
  var monKicker = document.getElementById('mon-kicker');
  var monTitle = document.getElementById('mon-title');
  var monMuteBtn = document.getElementById('mon-mute');
  var monMuteIcon = document.getElementById('mon-mute-icon');
  var monMuteTxt = document.getElementById('mon-mute-txt');
  var monTheatreBtn = document.getElementById('mon-theatre');
  var chBtns = document.querySelectorAll('.ch-btn');
  var activeTheatreIdx = 0;

  function syncMuteUI() {
    if (!heroVid || !monMuteBtn) return;
    var unmuted = !heroVid.muted;
    monMuteBtn.classList.toggle('is-unmuted', unmuted);
    monMuteIcon.textContent = unmuted ? '🔊' : '🔇';
    monMuteTxt.textContent = unmuted ? 'Sound On' : 'Sound Off';
  }

  function stopHeroSound() {
    if (heroVid) { heroVid.muted = true; syncMuteUI(); }
  }

  chBtns.forEach(function (btn) {
    btn.addEventListener('click', function () {
      sfxClick(860);
      chBtns.forEach(function (b) {
        var on = b === btn;
        b.classList.toggle('on', on);
        b.setAttribute('aria-selected', on ? 'true' : 'false');
      });
      if (monCode) monCode.textContent = btn.getAttribute('data-code');
      if (monSpec) monSpec.textContent = btn.getAttribute('data-spec');
      if (monKicker) monKicker.textContent = btn.getAttribute('data-kicker');
      if (monTitle) monTitle.textContent = btn.getAttribute('data-title');
      activeTheatreIdx = parseInt(btn.getAttribute('data-theatre-idx') || '0', 10);
      if (heroVid) {
        var src = btn.getAttribute('data-src');
        var poster = btn.getAttribute('data-poster');
        if (heroVid.getAttribute('src') !== src) {
          heroVid.setAttribute('poster', poster);
          heroVid.setAttribute('src', src);
          heroVid.currentTime = 0;
          var p = heroVid.play();
          if (p && p.catch) p.catch(function () {});
        }
      }
    });
  });

  if (monMuteBtn && heroVid) {
    monMuteBtn.addEventListener('click', function (e) {
      e.stopPropagation();
      // If on silent montage reel (CH.01), switch to Sony XM5 automatically so user hears real sound!
      if (heroVid.muted && heroVid.getAttribute('src').indexOf('hero-reel.mp4') !== -1) {
        var sonyBtn = document.querySelector('.ch-btn[data-ch="1"]');
        if (sonyBtn) sonyBtn.click();
      }
      heroVid.muted = !heroVid.muted;
      if (!heroVid.muted) {
        stopAudioLab();
        var p = heroVid.play();
        if (p && p.catch) p.catch(function () {});
      }
      syncMuteUI();
    });
  }

  /* ========================================================================
     7. GITHUB PRODUCTION ACTIVITY MATRIX + MILESTONE JUMP CHIPS
     ======================================================================== */
  var grid = document.getElementById('activity-grid');
  var monthsEl = document.getElementById('activity-months');
  var tip = document.getElementById('activity-tip');
  var cellByDate = {};
  var jumpChips = document.querySelectorAll('.mj-chip');

  if (grid && monthsEl) {
    var active = {
      '2026-09-01': 1, '2026-09-02': 1, '2026-09-03': 1, '2026-09-04': 4, '2026-09-05': 3,
      '2026-09-06': 2, '2026-09-07': 2, '2026-09-09': 2, '2026-09-10': 1, '2026-09-11': 2,
      '2026-09-12': 2, '2026-09-13': 1, '2026-09-15': 2, '2026-09-16': 2, '2026-09-17': 2,
      '2026-09-18': 2, '2026-09-19': 1, '2026-09-21': 2, '2026-09-22': 2, '2026-09-23': 2,
      '2026-09-24': 2, '2026-09-25': 2, '2026-09-26': 2, '2026-09-27': 2, '2026-09-29': 3,
      '2026-09-30': 2,
      '2026-10-01': 2, '2026-10-02': 2, '2026-10-03': 1, '2026-10-04': 2, '2026-10-05': 2,
      '2026-10-06': 2, '2026-10-07': 2, '2026-10-09': 2, '2026-10-15': 1, '2026-10-18': 3,
      '2026-10-20': 2, '2026-10-21': 2, '2026-10-23': 2, '2026-10-24': 1,
      '2026-11-01': 1, '2026-11-08': 1, '2026-11-09': 3, '2026-11-10': 3, '2026-11-11': 3,
      '2026-11-12': 3, '2026-11-13': 4, '2026-11-14': 4, '2026-11-15': 3, '2026-11-16': 3,
      '2026-11-17': 3, '2026-11-18': 3, '2026-11-19': 4, '2026-11-20': 3, '2026-11-21': 2,
      '2026-11-22': 3, '2026-11-23': 4, '2026-11-24': 4, '2026-11-25': 4, '2026-11-26': 4,
      '2026-11-27': 4, '2026-11-28': 3, '2026-11-29': 4, '2026-11-30': 3,
      '2026-12-01': 4, '2026-12-02': 4, '2026-12-03': 4
    };
    var notes = {
      '2026-09-01': 'Start of the AI filmmaking journey — day one of building the studio',
      '2026-09-05': 'Sugar Dolls Lip Tint beauty creative shipped',
      '2026-11-09': 'Claude-directed production pipeline launched',
      '2026-11-13': 'High-volume AI product ad sprint',
      '2026-11-23': 'ChoiceBlox 3D story series launched',
      '2026-11-25': '26-episode dual-platform ad batch delivered',
      '2026-11-30': 'Behind the Verse 4K explainer batch',
      '2026-12-01': 'Scripted Blender 3D episode mastered',
      '2026-12-02': 'Sony WH-1000XM5, Nike 5:00 AM & KOTO Matcha AI UGC released',
      '2026-12-03': 'STILL ON short film, LEICA M spec & SOLIS AI UGC released'
    };
    var labels = ['Rest / planning day', 'Prep & scripting', 'Active production day', 'Heavy render & edit sprint', 'Full batch / flagship release'];
    var monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

    var start = new Date(2026, 7, 31);
    var rangeMin = new Date(2026, 8, 1);
    var rangeMax = new Date(2026, 11, 3);
    var seenMonth = {};

    function highlightDate(iso, syncChips) {
      Object.keys(cellByDate).forEach(function (k) {
        cellByDate[k].el.classList.toggle('is-target', k === iso);
      });
      if (cellByDate[iso] && tip) tip.textContent = cellByDate[iso].msg;
      if (syncChips) {
        jumpChips.forEach(function (ch) {
          ch.classList.toggle('on', ch.getAttribute('data-date') === iso);
        });
      }
    }

    for (var w = 0; w < 14; w++) {
      var mSpan = document.createElement('span');
      var weekStart = new Date(start.getFullYear(), start.getMonth(), start.getDate() + w * 7);
      var midWeek = new Date(start.getFullYear(), start.getMonth(), start.getDate() + w * 7 + 3);
      var mIdx = midWeek.getMonth();
      if (!seenMonth[mIdx] && mIdx >= 8) {
        mSpan.textContent = monthNames[mIdx];
        seenMonth[mIdx] = true;
      }
      monthsEl.appendChild(mSpan);

      for (var d = 0; d < 7; d++) {
        var cur = new Date(weekStart.getFullYear(), weekStart.getMonth(), weekStart.getDate() + d);
        var iso = cur.getFullYear() + '-' + String(cur.getMonth() + 1).padStart(2, '0') + '-' + String(cur.getDate()).padStart(2, '0');
        var inRange = cur >= rangeMin && cur <= rangeMax;
        var lv = inRange ? (active[iso] || 0) : 0;
        var cell = document.createElement('button');
        cell.type = 'button';
        cell.className = 'activity-cell lv' + lv + (inRange ? '' : ' out');
        cell.setAttribute('data-date', iso);
        var pretty = monthNames[cur.getMonth()] + ' ' + cur.getDate() + ', ' + cur.getFullYear();
        var msg = pretty + ' — ' + (notes[iso] || labels[lv]);
        cell.setAttribute('aria-label', msg);
        cell.setAttribute('title', msg);
        if (inRange) {
          cellByDate[iso] = { el: cell, msg: msg };
          (function (dayIso) {
            cell.addEventListener('mouseenter', function () { highlightDate(dayIso, true); });
            cell.addEventListener('focus', function () { highlightDate(dayIso, true); });
            cell.addEventListener('click', function () { highlightDate(dayIso, true); });
          })(iso);
        }
        grid.appendChild(cell);
      }
    }

    jumpChips.forEach(function (chip) {
      chip.addEventListener('click', function () {
        highlightDate(chip.getAttribute('data-date'), true);
      });
    });
    highlightDate('2026-12-03', true);
  }

  /* ========================================================================
     8. SCREENING ROOM + AMBILIGHT FULL-SCREEN CINEMA THEATRE
     ======================================================================== */
  var filterBtns = document.querySelectorAll('.filters button');
  var allCards = Array.prototype.slice.call(document.querySelectorAll('.reel-card'));
  var playableCards = allCards.filter(function (c) { return c.hasAttribute('data-src'); });
  var chFilterBtns = document.querySelectorAll('.ch-filters button');
  var channelDecks = document.querySelectorAll('.channel-deck');

  filterBtns.forEach(function (btn) {
    btn.addEventListener('click', function () {
      var f = btn.getAttribute('data-filter');
      filterBtns.forEach(function (b) {
        b.classList.toggle('on', b === btn);
        b.setAttribute('aria-pressed', b === btn ? 'true' : 'false');
      });
      allCards.forEach(function (c) {
        if (c.classList.contains('channel-clip')) return;
        var show = f === 'all' || c.getAttribute('data-cat') === f;
        c.classList.toggle('hide', !show);
      });
    });
  });

  chFilterBtns.forEach(function (btn) {
    btn.addEventListener('click', function () {
      sfxClick(900);
      var ch = btn.getAttribute('data-ch-filter');
      chFilterBtns.forEach(function (b) {
        var on = b === btn;
        b.classList.toggle('on', on);
        b.setAttribute('aria-pressed', on ? 'true' : 'false');
      });
      channelDecks.forEach(function (deck) {
        var show = ch === 'all' || deck.getAttribute('data-channel') === ch;
        deck.classList.toggle('hide', !show);
        deck.querySelectorAll('.channel-clip').forEach(function (c) {
          c.classList.toggle('hide', !show);
        });
      });
    });
  });

  document.querySelectorAll('.clip-yt-link').forEach(function (link) {
    link.addEventListener('click', function (e) { e.stopPropagation(); });
  });

  // Silent hover preview on desktop pointers
  playableCards.forEach(function (card) {
    var hv = card.querySelector('.hover-vid');
    if (hv && !reduced && finePointer) {
      card.addEventListener('mouseenter', function () {
        if (!hv.getAttribute('src')) hv.setAttribute('src', hv.getAttribute('data-src'));
        var p = hv.play();
        if (p && p.then) {
          p.then(function () { card.classList.add('previewing'); }).catch(function () {});
        }
      });
      card.addEventListener('mouseleave', function () {
        card.classList.remove('previewing');
        hv.pause();
      });
    }
  });

  var theatre = document.getElementById('theatre');
  var thVideo = document.getElementById('th-video');
  var thVideoWrap = document.getElementById('th-video-wrap');
  var thSafeBtn = document.getElementById('th-safe-btn');
  var thScopeBtn = document.getElementById('th-scope-btn');
  var thBeatsBar = document.getElementById('th-beats-bar');
  var thBeats = document.getElementById('th-beats');
  var thBeatNote = document.getElementById('th-beat-note');
  var thAmbilight = document.getElementById('th-ambilight');
  var activeBeats = [];
  var thTag = document.getElementById('th-tag');
  var thTitle = document.getElementById('th-title');
  var thDesc = document.getElementById('th-desc');
  var thTools = document.getElementById('th-tools');
  var thTc = document.getElementById('th-tc');
  var thPrev = document.getElementById('th-prev');
  var thNext = document.getElementById('th-next');
  var thClose = document.getElementById('th-close');
  var thCloseBg = document.getElementById('th-close-bg');
  var thExtLink = document.getElementById('th-ext-link');
  var thBookBtn = document.getElementById('th-book-similar');
  var activeIdx = -1;
  var activeScope = 'Brand Spec / Hero Commercial';
  var ambiTimer = null;
  var ambiCanvas = document.createElement('canvas');
  ambiCanvas.width = 24; ambiCanvas.height = 14;
  var ambiCtx = ambiCanvas.getContext('2d');

  function fmtSec(s) {
    if (!isFinite(s) || s < 0) return '00:00';
    var m = Math.floor(s / 60);
    var r = Math.floor(s % 60);
    return String(m).padStart(2, '0') + ':' + String(r).padStart(2, '0');
  }

  function sampleAmbilight() {
    if (!thVideo || !thAmbilight || thVideo.paused || thVideo.readyState < 2 || !ambiCtx) return;
    try {
      ambiCtx.drawImage(thVideo, 0, 0, 24, 14);
      var data = ambiCtx.getImageData(0, 0, 24, 14).data;
      var r = 0, g = 0, b = 0, cnt = 0;
      for (var k = 0; k < data.length; k += 16) {
        r += data[k]; g += data[k + 1]; b += data[k + 2]; cnt++;
      }
      if (cnt > 0) {
        r = Math.min(255, Math.round((r / cnt) * 1.35 + 24));
        g = Math.min(255, Math.round((g / cnt) * 1.25 + 18));
        b = Math.min(255, Math.round((b / cnt) * 1.25 + 18));
        thAmbilight.style.setProperty('--ambi', 'rgba(' + r + ',' + g + ',' + b + ',0.45)');
      }
    } catch (e) {}
  }

  function visiblePlayables() {
    return playableCards.filter(function (c) { return !c.classList.contains('hide'); });
  }

  function renderTheatreBeats(card) {
    activeBeats = [];
    if (!thBeatsBar || !thBeats) return;
    var raw = card.getAttribute('data-beats');
    if (!raw) {
      thBeatsBar.hidden = true;
      thBeats.innerHTML = '';
      return;
    }
    var parts = raw.split('|');
    for (var i = 0; i + 2 < parts.length; i += 3) {
      activeBeats.push({ sec: parseFloat(parts[i]) || 0, label: parts[i + 1], note: parts[i + 2] });
    }
    thBeats.innerHTML = '';
    activeBeats.forEach(function (b, idx) {
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'beat-chip' + (idx === 0 ? ' on' : '');
      btn.innerHTML = '<b>' + fmtSec(b.sec) + '</b>' + b.label;
      btn.addEventListener('click', function () {
        sfxClick(940);
        if (thVideo) {
          thVideo.currentTime = b.sec;
          if (thVideo.paused) thVideo.play().catch(function () {});
        }
        syncActiveBeat(b.sec + 0.05);
      });
      thBeats.appendChild(btn);
    });
    if (thBeatNote && activeBeats[0]) thBeatNote.textContent = activeBeats[0].note;
    thBeatsBar.hidden = false;
  }

  function syncActiveBeat(sec) {
    if (!activeBeats.length || !thBeats) return;
    var cur = 0;
    for (var i = 0; i < activeBeats.length; i++) {
      if (sec >= activeBeats[i].sec) cur = i;
    }
    var chips = thBeats.querySelectorAll('.beat-chip');
    chips.forEach(function (c, idx) { c.classList.toggle('on', idx === cur); });
    if (thBeatNote && activeBeats[cur]) thBeatNote.textContent = activeBeats[cur].note;
  }

  function loadTheatreItem(card) {
    if (!card) return;
    activeScope = card.getAttribute('data-scope') || 'Brand Spec / Hero Commercial';
    thTag.textContent = card.getAttribute('data-tag') || '';
    thTitle.textContent = card.getAttribute('data-title') || '';
    thDesc.textContent = card.getAttribute('data-desc') || '';
    thTools.textContent = card.getAttribute('data-tools') || '';
    if (thExtLink) {
      var ytUrl = card.getAttribute('data-yt-url');
      var chUrl = card.getAttribute('data-channel-url');
      var chLbl = card.getAttribute('data-channel-label');
      if (ytUrl) {
        thExtLink.href = ytUrl;
        thExtLink.textContent = ytUrl.indexOf('facebook.com') !== -1 ? 'Watch FB Reel ↗' : 'Watch on YouTube ↗';
        thExtLink.hidden = false;
      } else if (chUrl) {
        thExtLink.href = chUrl;
        thExtLink.textContent = 'Open ' + (chLbl || 'Channel') + ' ↗';
        thExtLink.hidden = false;
      } else {
        thExtLink.hidden = true;
      }
    }
    if (thTc) thTc.textContent = '00:00 / 00:00';
    renderTheatreBeats(card);
    thVideo.pause();
    thVideo.setAttribute('poster', card.getAttribute('data-poster') || '');
    thVideo.setAttribute('src', card.getAttribute('data-src') || '');
    thVideo.currentTime = 0;
    var p = thVideo.play();
    if (p && p.catch) p.catch(function () {});
  }

  function openTheatre(card) {
    stopHeroSound();
    stopAudioLab();
    var list = visiblePlayables();
    activeIdx = list.indexOf(card);
    if (activeIdx < 0) {
      if (card.classList.contains('channel-clip')) {
        var allChBtn = document.querySelector('.ch-filters button[data-ch-filter="all"]');
        if (allChBtn) allChBtn.click();
      } else {
        var allBtn = document.querySelector('.filters button[data-filter="all"]');
        if (allBtn) allBtn.click();
      }
      list = visiblePlayables();
      activeIdx = Math.max(0, list.indexOf(card));
    }
    loadTheatreItem(list[activeIdx]);
    theatre.hidden = false;
    document.body.classList.add('modal-open');
    if (ambiTimer) clearInterval(ambiTimer);
    if (!reduced) ambiTimer = setInterval(sampleAmbilight, 240);
  }

  function closeTheatre() {
    if (ambiTimer) { clearInterval(ambiTimer); ambiTimer = null; }
    thVideo.pause();
    thVideo.removeAttribute('src');
    thVideo.load();
    theatre.hidden = true;
    document.body.classList.remove('modal-open');
  }

  function stepTheatre(dir) {
    var list = visiblePlayables();
    if (!list.length) return;
    activeIdx = (activeIdx + dir + list.length) % list.length;
    loadTheatreItem(list[activeIdx]);
  }

  if (thVideo && thTc) {
    thVideo.addEventListener('timeupdate', function () {
      thTc.textContent = fmtSec(thVideo.currentTime) + ' / ' + fmtSec(thVideo.duration);
      syncActiveBeat(thVideo.currentTime);
    });
  }
  if (thSafeBtn && thVideoWrap) {
    thSafeBtn.addEventListener('click', function () {
      sfxClick(1040);
      var on = thVideoWrap.classList.toggle('is-safe');
      thSafeBtn.classList.toggle('on', on);
      thSafeBtn.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
  }
  if (thScopeBtn && thVideoWrap) {
    thScopeBtn.addEventListener('click', function () {
      sfxClick(880);
      var on = thVideoWrap.classList.toggle('is-scope');
      thScopeBtn.classList.toggle('on', on);
      thScopeBtn.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
  }

  /* ========================================================================
     8B. STILL-FIRST LOCK LAB (LIVE DRAGGABLE STILL -> 24 FPS VIDEO WIPE)
     ======================================================================== */
  var labStage = document.getElementById('lab-stage');
  var labDivider = document.getElementById('lab-divider');
  var labVid = document.getElementById('lab-vid');
  var labRefImg = document.getElementById('lab-ref-img');
  var labPin1 = document.getElementById('lr-pin-1');
  var labPin2 = document.getElementById('lr-pin-2');
  var labTitle = document.getElementById('lab-title');
  var labDesc = document.getElementById('lab-desc');
  var labStat1 = document.getElementById('lab-stat1');
  var labStat2 = document.getElementById('lab-stat2');
  var labTabs = document.querySelectorAll('.lab-tab');
  var labSweepBtn = document.getElementById('lab-sweep');
  var labOpenTheatre = document.getElementById('lab-open-theatre');
  var labSplit = 50;
  var labDragging = false;
  var labSweepRaf = null;
  var labTheatreIdx = 1;

  function setLabSplit(pct) {
    labSplit = Math.max(5, Math.min(95, pct));
    if (labStage) labStage.style.setProperty('--split', labSplit.toFixed(1) + '%');
    if (labDivider) labDivider.setAttribute('aria-valuenow', String(Math.round(labSplit)));
  }

  if (labStage) {
    function updateFromClientX(cx) {
      var r = labStage.getBoundingClientRect();
      if (r.width <= 0) return;
      setLabSplit(((cx - r.left) / r.width) * 100);
    }
    labStage.addEventListener('pointerdown', function (e) {
      if (labSweepRaf) { cancelAnimationFrame(labSweepRaf); labSweepRaf = null; }
      labDragging = true;
      if (labStage.setPointerCapture) {
        try { labStage.setPointerCapture(e.pointerId); } catch (err) {}
      }
      updateFromClientX(e.clientX);
    });
    labStage.addEventListener('pointermove', function (e) {
      if (!labDragging) return;
      updateFromClientX(e.clientX);
    });
    window.addEventListener('pointerup', function () { labDragging = false; });
    if (labDivider) {
      labDivider.addEventListener('keydown', function (e) {
        if (e.key === 'ArrowLeft') { e.preventDefault(); setLabSplit(labSplit - 5); }
        else if (e.key === 'ArrowRight') { e.preventDefault(); setLabSplit(labSplit + 5); }
      });
    }
  }

  labTabs.forEach(function (tab) {
    tab.addEventListener('click', function () {
      sfxClick(920);
      if (labSweepRaf) { cancelAnimationFrame(labSweepRaf); labSweepRaf = null; }
      labTabs.forEach(function (t) {
        var on = t === tab;
        t.classList.toggle('on', on);
        t.setAttribute('aria-selected', on ? 'true' : 'false');
      });
      var asp = tab.getAttribute('data-aspect');
      if (labStage) {
        labStage.classList.toggle('is-land', asp === 'land');
        labStage.classList.toggle('is-port', asp === 'port');
      }
      if (labRefImg) labRefImg.setAttribute('src', tab.getAttribute('data-ref'));
      if (labVid) {
        labVid.setAttribute('poster', tab.getAttribute('data-poster'));
        labVid.setAttribute('src', tab.getAttribute('data-vid'));
        labVid.currentTime = 0;
        labVid.play().catch(function () {});
      }
      if (labPin1) labPin1.textContent = tab.getAttribute('data-pin1');
      if (labPin2) labPin2.textContent = tab.getAttribute('data-pin2');
      if (labTitle) labTitle.textContent = tab.getAttribute('data-title');
      if (labDesc) labDesc.textContent = tab.getAttribute('data-copy');
      if (labStat1) labStat1.textContent = tab.getAttribute('data-stat1');
      if (labStat2) labStat2.textContent = tab.getAttribute('data-stat2');
      labTheatreIdx = parseInt(tab.getAttribute('data-theatre-idx') || '0', 10);
      setLabSplit(50);
    });
  });

  if (labSweepBtn) {
    labSweepBtn.addEventListener('click', function () {
      sfxClick(1080);
      if (labSweepRaf) cancelAnimationFrame(labSweepRaf);
      var t0 = performance.now();
      var dur = 2400;
      function step(now) {
        var p = Math.min(1, (now - t0) / dur);
        // Smooth sweep: 50 -> 14 -> 86 -> 50
        var val = 50 - 36 * Math.sin(p * Math.PI * 2);
        setLabSplit(val);
        if (p < 1) labSweepRaf = requestAnimationFrame(step);
        else { setLabSplit(50); labSweepRaf = null; }
      }
      labSweepRaf = requestAnimationFrame(step);
    });
  }
  if (labOpenTheatre) {
    labOpenTheatre.addEventListener('click', function () {
      var target = playableCards[labTheatreIdx] || playableCards[0];
      if (target) openTheatre(target);
    });
  }

  playableCards.forEach(function (card) {
    card.setAttribute('tabindex', '0');
    card.setAttribute('role', 'button');
    card.addEventListener('click', function () { openTheatre(card); });
    card.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        openTheatre(card);
      }
    });
  });

  if (monTheatreBtn) {
    monTheatreBtn.addEventListener('click', function (e) {
      e.stopPropagation();
      var targetCard = playableCards[activeTheatreIdx] || playableCards[0];
      if (targetCard) openTheatre(targetCard);
    });
  }
  if (bezel) {
    bezel.addEventListener('click', function (e) {
      if (e.target.closest('button')) return;
      var targetCard = playableCards[activeTheatreIdx] || playableCards[0];
      if (targetCard) openTheatre(targetCard);
    });
  }

  if (thClose) thClose.addEventListener('click', closeTheatre);
  if (thCloseBg) thCloseBg.addEventListener('click', closeTheatre);
  if (thPrev) thPrev.addEventListener('click', function () { stepTheatre(-1); });
  if (thNext) thNext.addEventListener('click', function () { stepTheatre(1); });

  if (thBookBtn) {
    thBookBtn.addEventListener('click', function () {
      closeTheatre();
      selectBookingScopeOnly(activeScope);
      var hireEl = document.getElementById('hire');
      if (hireEl) hireEl.scrollIntoView({ behavior: 'smooth' });
    });
  }

  /* ========================================================================
     9. INTERACTIVE PLAYABLE NLE AUDIO LAB + LIVE WEB AUDIO FFT SPECTRUM
     ======================================================================== */
  var nleConsole = document.querySelector('.nle-console');
  var nlePlayBtn = document.getElementById('nle-play');
  var nlePlayIcon = document.getElementById('nle-play-icon');
  var nlePlayLabel = document.getElementById('nle-play-label');
  var nleLufsVal = document.getElementById('nle-lufs-val');
  var nlePlayhead = document.getElementById('nle-playhead');
  var labAudio = document.getElementById('lab-audio');
  var fftCanvas = document.getElementById('fft-canvas');
  var fftCtx = fftCanvas ? fftCanvas.getContext('2d') : null;
  var srcTabs = document.querySelectorAll('.src-tab');
  var dspBtns = document.querySelectorAll('.dsp-btn');
  var clipBlocks = document.querySelectorAll('.clip-block');
  var muteBtns = document.querySelectorAll('.t-mute');
  var inspTitle = document.getElementById('insp-title');
  var inspDesc = document.getElementById('insp-desc');

  var audioCtx = null, mediaSrc = null, filterNode = null, analyser = null, freqData = null;
  var currentAudioUrl = 'assets/v2/ad-sony-xm5.mp4';
  var currentDsp = 'full';
  var labPlaying = false;
  var mutedTracks = { v2: false, v1: false, a1: false, a2: false };

  function ensureWebAudio() {
    if (audioCtx || !labAudio) return;
    try {
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      audioCtx = new AC();
      mediaSrc = audioCtx.createMediaElementSource(labAudio);
      filterNode = audioCtx.createBiquadFilter();
      analyser = audioCtx.createAnalyser();
      analyser.fftSize = 64;
      analyser.smoothingTimeConstant = 0.78;
      freqData = new Uint8Array(analyser.frequencyBinCount);
      mediaSrc.connect(filterNode);
      filterNode.connect(analyser);
      analyser.connect(audioCtx.destination);
      applyDspMode(currentDsp);
    } catch (e) {
      audioCtx = null;
    }
  }

  function applyDspMode(mode) {
    currentDsp = mode;
    dspBtns.forEach(function (b) { b.classList.toggle('on', b.getAttribute('data-dsp') === mode); });
    if (!filterNode) return;
    if (mode === 'full') {
      filterNode.type = 'allpass';
    } else if (mode === 'voice') {
      filterNode.type = 'bandpass';
      filterNode.frequency.value = 1350;
      filterNode.Q.value = 0.85;
    } else if (mode === 'anc') {
      filterNode.type = 'lowpass';
      filterNode.frequency.value = 260;
      filterNode.Q.value = 1.1;
    }
  }

  function syncAudioLabUI() {
    if (!nlePlayBtn) return;
    nlePlayBtn.classList.toggle('is-playing', labPlaying);
    nlePlayIcon.textContent = labPlaying ? '❚❚' : '▶';
    nlePlayLabel.textContent = labPlaying ? 'Pause Master' : 'Audition Master';
    if (nleConsole) nleConsole.classList.toggle('is-audio-driven', labPlaying);
  }

  function stopAudioLab() {
    if (labAudio && !labAudio.paused) labAudio.pause();
    labPlaying = false;
    syncAudioLabUI();
  }

  function playAudioLab() {
    if (!labAudio) return;
    stopHeroSound();
    ensureWebAudio();
    if (audioCtx && audioCtx.state === 'suspended') audioCtx.resume().catch(function () {});
    if (labAudio.getAttribute('src') !== currentAudioUrl) {
      labAudio.setAttribute('src', currentAudioUrl);
    }
    labAudio.muted = mutedTracks.a1 && mutedTracks.a2;
    var p = labAudio.play();
    if (p && p.then) {
      p.then(function () { labPlaying = true; syncAudioLabUI(); }).catch(function () { labPlaying = false; syncAudioLabUI(); });
    }
  }

  if (nlePlayBtn) {
    nlePlayBtn.addEventListener('click', function () {
      if (labPlaying) stopAudioLab();
      else playAudioLab();
    });
  }
  if (labAudio) {
    labAudio.addEventListener('ended', function () {
      labPlaying = false;
      syncAudioLabUI();
    });
  }

  srcTabs.forEach(function (tab) {
    tab.addEventListener('click', function () {
      srcTabs.forEach(function (t) { t.classList.toggle('on', t === tab); });
      currentAudioUrl = tab.getAttribute('data-audio');
      if (nleLufsVal) nleLufsVal.textContent = tab.getAttribute('data-lufs') || '-14.0 LUFS';
      if (labPlaying) {
        labAudio.setAttribute('src', currentAudioUrl);
        labAudio.currentTime = 0;
        labAudio.play().catch(function () {});
      }
    });
  });

  dspBtns.forEach(function (btn) {
    btn.addEventListener('click', function () {
      applyDspMode(btn.getAttribute('data-dsp'));
    });
  });

  clipBlocks.forEach(function (block) {
    block.addEventListener('click', function () {
      sfxClick(880);
      clipBlocks.forEach(function (b) { b.classList.remove('is-selected'); });
      block.classList.add('is-selected');
      if (inspTitle) inspTitle.textContent = block.getAttribute('data-clip-title') || '';
      if (inspDesc) inspDesc.textContent = block.getAttribute('data-clip-desc') || '';
    });
  });

  muteBtns.forEach(function (btn) {
    btn.addEventListener('click', function () {
      sfxClick(700);
      var tr = btn.getAttribute('data-mute');
      mutedTracks[tr] = !mutedTracks[tr];
      btn.classList.toggle('on', mutedTracks[tr]);
      var row = btn.closest('.track-row');
      if (row) row.classList.toggle('is-muted', mutedTracks[tr]);
      if (labAudio) {
        if (mutedTracks.a1 && mutedTracks.a2) labAudio.muted = true;
        else {
          labAudio.muted = false;
          if (mutedTracks.a1 && !mutedTracks.a2) applyDspMode('anc');
          else if (!mutedTracks.a1 && mutedTracks.a2) applyDspMode('voice');
          else applyDspMode('full');
        }
      }
    });
  });

  // Live 32-band FFT Spectrum Canvas Renderer + Real Audio Playhead Sync
  if (fftCanvas && fftCtx) {
    var phase = 0;
    function drawFFT() {
      var w = fftCanvas.width, h = fftCanvas.height;
      fftCtx.clearRect(0, 0, w, h);
      var bars = 28;
      var gap = 2;
      var barW = (w - gap * (bars - 1)) / bars;
      phase += 0.055;

      if (labPlaying && analyser && freqData) {
        analyser.getByteFrequencyData(freqData);
      }
      if (labPlaying && labAudio && labAudio.duration && nlePlayhead) {
        var frac = Math.min(1, labAudio.currentTime / labAudio.duration);
        nlePlayhead.style.left = 'calc(158px + (100% - 178px) * ' + frac.toFixed(4) + ')';
      }

      for (var i = 0; i < bars; i++) {
        var norm;
        if (labPlaying && analyser && freqData) {
          norm = (freqData[i] || 0) / 255;
        } else {
          // Subtle alive studio noise-floor idle animation
          norm = 0.14 + 0.14 * Math.abs(Math.sin(phase + i * 0.42)) * (1 - i / (bars * 1.4));
        }
        var bh = Math.max(3, norm * (h - 2));
        var x = i * (barW + gap);
        var y = h - bh;
        fftCtx.fillStyle = norm > 0.72 ? '#ff6b2c' : (norm > 0.42 ? '#39d353' : 'rgba(57, 211, 83, 0.55)');
        fftCtx.fillRect(x, y, barW, bh);
      }
      if (!reduced) requestAnimationFrame(drawFFT);
    }
    drawFFT();
  }

  /* ========================================================================
     10. INTERACTIVE BRANDED CALL-SHEET & BOOKING BUILDER
     ======================================================================== */
  var brandInput = document.getElementById('brand-input');
  var csTitle = document.getElementById('cs-title');
  var csPitchRow = document.getElementById('cs-pitch-row');
  var csPitch = document.getElementById('cs-pitch');
  var csStudioStatus = document.getElementById('cs-studio-status');
  var csTzLive = document.getElementById('cs-tz-live');
  var scopeChips = document.querySelectorAll('.scope-chip');
  var fmtChips = document.querySelectorAll('.fmt-chip');
  var hireMailto = document.getElementById('hire-mailto');
  var csScope = document.getElementById('cs-scope');
  var csFormat = document.getElementById('cs-format');
  var copyBriefBtn = document.getElementById('copy-brief-btn');
  var copyBriefTag = document.getElementById('copy-brief-tag');
  var currentCallSheetText = '';

  function updateManilaStatus() {
    var now = new Date();
    var mnl = new Date(now.getTime() + now.getTimezoneOffset() * 60000 + 8 * 3600000);
    var hr = mnl.getHours();
    var h12 = hr % 12 || 12;
    var ampm = hr >= 12 ? 'PM' : 'AM';
    var mm = String(mnl.getMinutes()).padStart(2, '0');
    var inBay = hr >= 9 && hr < 23;
    if (csStudioStatus) {
      csStudioStatus.textContent = inBay ? '● IN EDITING BAY NOW' : '● OPEN · ASYNC REPLY < 8H';
    }
    if (csTzLive) {
      csTzLive.textContent = 'Local time ' + h12 + ':' + mm + ' ' + ampm + ' GMT+8 · Overlaps AU hours, EU mornings & US async';
    }
  }
  updateManilaStatus();
  setInterval(updateManilaStatus, 30000);

  function selectBookingScopeOnly(scopeName) {
    var matched = false;
    scopeChips.forEach(function (ch) {
      var on = ch.getAttribute('data-scope') === scopeName;
      if (on) matched = true;
      ch.classList.toggle('on', on);
    });
    if (!matched && scopeChips[0]) scopeChips[0].classList.add('on');
    updateCallSheet();
  }

  function updateCallSheet() {
    var brand = brandInput ? brandInput.value.trim() : '';
    var picked = [];
    scopeChips.forEach(function (ch) {
      if (ch.classList.contains('on')) picked.push(ch.getAttribute('data-scope'));
    });
    if (!picked.length) picked.push('AI Commercial / Video Project');
    var fmt = 'Dual Master (16:9 + 9:16)';
    fmtChips.forEach(function (fc) {
      if (fc.classList.contains('on')) fmt = fc.getAttribute('data-fmt');
    });

    if (csTitle) {
      csTitle.textContent = brand ? ('CALL_SHEET · ' + brand.toUpperCase() + ' × GIL.STUDIO') : 'CALL_SHEET · LIVE PREVIEW';
    }
    if (csPitchRow && csPitch) {
      if (brand) {
        csPitchRow.hidden = false;
        csPitch.textContent = 'Locked-world campaign for ' + brand + ' — still-first product & presenter lock, 24 fps hero motion, expressive AI Studio voice + synced Foley mastered to -14 LUFS.';
      } else {
        csPitchRow.hidden = true;
      }
    }
    if (csScope) csScope.textContent = picked.join(' · ');
    if (csFormat) csFormat.textContent = fmt;

    var subj = (brand ? (brand + ' × GIL.STUDIO — ') : 'Project Inquiry — ') + picked.join(' + ');
    currentCallSheetText =
      'Hi Gil,\n\n' +
      'I reviewed GIL.STUDIO and would like to book' + (brand ? (' a production for ' + brand) : '') + ':\n' +
      '• Brand / Product: ' + (brand || '[Your brand]') + '\n' +
      '• Scope: ' + picked.join(', ') + '\n' +
      '• Master Format: ' + fmt + '\n' +
      '• Audio Spec: 4-Layer Broadcast Mix (-14 LUFS)\n\n' +
      'Target Launch Date:\n' +
      'Reference Links / Notes:\n';

    if (hireMailto) {
      hireMailto.setAttribute(
        'href',
        'mailto:gilsonbautista7@gmail.com?subject=' + encodeURIComponent(subj) + '&body=' + encodeURIComponent(currentCallSheetText)
      );
    }
  }

  if (brandInput) brandInput.addEventListener('input', updateCallSheet);
  scopeChips.forEach(function (ch) {
    ch.addEventListener('click', function () {
      sfxClick(940);
      ch.classList.toggle('on');
      updateCallSheet();
    });
  });
  fmtChips.forEach(function (fc) {
    fc.addEventListener('click', function () {
      sfxClick(880);
      fmtChips.forEach(function (f) { f.classList.toggle('on', f === fc); });
      updateCallSheet();
    });
  });
  updateCallSheet();

  if (copyBriefBtn && copyBriefTag) {
    copyBriefBtn.addEventListener('click', function () {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(currentCallSheetText).catch(function () {});
      }
      copyBriefBtn.classList.add('copied');
      copyBriefTag.textContent = '✓ Copied';
      setTimeout(function () {
        copyBriefBtn.classList.remove('copied');
        copyBriefTag.textContent = 'Brief';
      }, 1800);
    });
  }

  // One-click email copy buttons
  function wireCopy(btnId, tagId, resetLabel) {
    var btn = document.getElementById(btnId);
    var tag = document.getElementById(tagId);
    if (!btn || !tag) return;
    btn.addEventListener('click', function () {
      var email = btn.getAttribute('data-email');
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(email).catch(function () {});
      }
      btn.classList.add('copied');
      tag.textContent = '✓ Copied';
      setTimeout(function () {
        btn.classList.remove('copied');
        tag.textContent = resetLabel;
      }, 1800);
    });
  }
  wireCopy('copy-email-hero', 'copy-hero-tag', 'Copy');
  wireCopy('copy-email-hire', 'copy-hire-tag', 'gilsonbautista7@gmail.com');

  /* ========================================================================
     11. DIRECTOR'S COMMAND PALETTE (⌘K / Ctrl+K)
     ======================================================================== */
  var cmdModal = document.getElementById('cmd-modal');
  var cmdInput = document.getElementById('cmd-input');
  var cmdList = document.getElementById('cmd-list');
  var cmdTrigger = document.getElementById('cmd-trigger');
  var footCmd = document.getElementById('foot-cmd');
  var cmdClose = document.getElementById('cmd-close');
  var cmdCloseBg = document.getElementById('cmd-close-bg');
  var cmdItems = [];
  var cmdFiltered = [];
  var cmdIdx = 0;

  // Build command index dynamically from reels + studio actions
  playableCards.forEach(function (card) {
    cmdItems.push({
      label: card.getAttribute('data-title'),
      meta: card.getAttribute('data-channel-label') || 'Screen Reel',
      search: (card.getAttribute('data-title') + ' ' + card.getAttribute('data-tag') + ' ' + card.getAttribute('data-tools') + ' ' + (card.getAttribute('data-channel') || '')).toLowerCase(),
      run: function () { openTheatre(card); }
    });
  });
  cmdItems.push(
    { label: 'Jump to Automated Channel Engines (4 Channels · 20 Clips)', meta: 'Section 02B', search: 'channels automated bulk vice clipped puro vicio choiceblox behind the verse youtube', run: function () { document.getElementById('channels').scrollIntoView({ behavior: 'smooth' }); } },
    { label: 'Open Still-First Lock Lab (Before / After Split Wipe)', meta: 'Proof Lab', search: 'lock still before after split compare wipe nike sony leica solis koto', run: function () { document.getElementById('lock-lab').scrollIntoView({ behavior: 'smooth' }); } },
    { label: 'Audition Live 4-Layer Audio Mix Lab', meta: 'Audio Lab', search: 'audio sound mix lufs fft spectrum pipeline', run: function () { document.getElementById('pipeline').scrollIntoView({ behavior: 'smooth' }); setTimeout(playAudioLab, 450); } },
    { label: 'Toggle Studio Hardware Click SFX', meta: 'Audio FX', search: 'sfx click sound effects hardware toggle', run: function () { if (sfxBtn) sfxBtn.click(); } },
    { label: 'Switch Grade → Kodak Vision3 (Warm Cinema)', meta: 'LUT Grade', search: 'lut vision3 warm dark theme grade', run: function () { applyLut('vision3'); } },
    { label: 'Switch Grade → Sony S-Log3 (Midnight Cyan)', meta: 'LUT Grade', search: 'lut cyan blue sony slog3 theme grade', run: function () { applyLut('cyan'); } },
    { label: 'Switch Grade → Rec.709 Daylight (Editorial)', meta: 'LUT Grade', search: 'lut light daylight ivory matcha editorial theme grade', run: function () { applyLut('daylight'); } },
    { label: 'Jump to September 2026 AI Journey & Heatmap', meta: 'Section 01', search: 'journey september heatmap github streak', run: function () { document.getElementById('journey').scrollIntoView({ behavior: 'smooth' }); } },
    { label: 'Jump to Booking Console & Call Sheet', meta: 'Section 05', search: 'hire book contact email call sheet', run: function () { document.getElementById('hire').scrollIntoView({ behavior: 'smooth' }); } },
    { label: 'Copy Studio Email (gilsonbautista7@gmail.com)', meta: 'Clipboard', search: 'copy email address contact', run: function () { if (navigator.clipboard) navigator.clipboard.writeText('gilsonbautista7@gmail.com').catch(function () {}); } },
    { label: 'Replay 35mm Director Clapperboard Slate', meta: 'Cinema FX', search: 'slate clapperboard intro replay', run: function () { runSlate(true); } }
  );

  function renderCmdList(query) {
    var q = (query || '').trim().toLowerCase();
    cmdFiltered = !q ? cmdItems : cmdItems.filter(function (it) {
      return it.label.toLowerCase().indexOf(q) !== -1 || it.search.indexOf(q) !== -1;
    });
    cmdIdx = 0;
    cmdList.innerHTML = '';
    if (!cmdFiltered.length) {
      var emp = document.createElement('div');
      emp.className = 'cmd-empty';
      emp.textContent = 'No matching reels or studio actions.';
      cmdList.appendChild(emp);
      return;
    }
    cmdFiltered.forEach(function (it, idx) {
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'cmd-item' + (idx === 0 ? ' is-active' : '');
      btn.setAttribute('role', 'option');
      btn.innerHTML = '<span>' + it.label + '</span><small>' + it.meta + '</small>';
      btn.addEventListener('mouseenter', function () {
        cmdIdx = idx;
        syncCmdActive();
      });
      btn.addEventListener('click', function () {
        closeCmd();
        it.run();
      });
      cmdList.appendChild(btn);
    });
  }

  function syncCmdActive() {
    var nodes = cmdList.querySelectorAll('.cmd-item');
    nodes.forEach(function (n, idx) {
      n.classList.toggle('is-active', idx === cmdIdx);
      if (idx === cmdIdx && n.scrollIntoView) n.scrollIntoView({ block: 'nearest' });
    });
  }

  function openCmd() {
    if (!cmdModal) return;
    cmdModal.hidden = false;
    document.body.classList.add('modal-open');
    cmdInput.value = '';
    renderCmdList('');
    setTimeout(function () { cmdInput.focus(); }, 30);
  }
  function closeCmd() {
    if (!cmdModal) return;
    cmdModal.hidden = true;
    if (!theatre || theatre.hidden) document.body.classList.remove('modal-open');
  }

  if (cmdTrigger) cmdTrigger.addEventListener('click', openCmd);
  if (footCmd) footCmd.addEventListener('click', openCmd);
  if (cmdClose) cmdClose.addEventListener('click', closeCmd);
  if (cmdCloseBg) cmdCloseBg.addEventListener('click', closeCmd);
  if (cmdInput) {
    cmdInput.addEventListener('input', function () { renderCmdList(cmdInput.value); });
  }

  // Global Keyboard Shortcuts (⌘K / Ctrl+K, Theatre arrows/Space/M/Esc)
  document.addEventListener('keydown', function (e) {
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
      e.preventDefault();
      if (cmdModal && !cmdModal.hidden) closeCmd();
      else openCmd();
      return;
    }
    if (cmdModal && !cmdModal.hidden) {
      if (e.key === 'Escape') closeCmd();
      else if (e.key === 'ArrowDown' && cmdFiltered.length) {
        e.preventDefault();
        cmdIdx = (cmdIdx + 1) % cmdFiltered.length;
        syncCmdActive();
      } else if (e.key === 'ArrowUp' && cmdFiltered.length) {
        e.preventDefault();
        cmdIdx = (cmdIdx - 1 + cmdFiltered.length) % cmdFiltered.length;
        syncCmdActive();
      } else if (e.key === 'Enter' && cmdFiltered[cmdIdx]) {
        e.preventDefault();
        var chosen = cmdFiltered[cmdIdx];
        closeCmd();
        chosen.run();
      }
      return;
    }
    if (theatre && !theatre.hidden) {
      if (e.key === 'Escape') closeTheatre();
      else if (e.key === 'ArrowRight') stepTheatre(1);
      else if (e.key === 'ArrowLeft') stepTheatre(-1);
      else if (e.key.toLowerCase() === 'm') { thVideo.muted = !thVideo.muted; }
      else if (e.key === ' ' && document.activeElement !== thVideo) {
        e.preventDefault();
        if (thVideo.paused) thVideo.play().catch(function () {});
        else thVideo.pause();
      }
    }
  });

  /* ========================================================================
     12. SCROLL REVEAL & SMOOTH STAT COUNT-UP
     ======================================================================== */
  var revealEls = document.querySelectorAll('.section-head, .stat-tile, .activity-console, .chapter, .reel-card, .auto-pill, .channel-deck, .lab-shell, .nle-console, .steps-grid li, .pillar-card, .hire-shell');
  if ('IntersectionObserver' in window && !reduced) {
    revealEls.forEach(function (el) { el.classList.add('reveal'); });
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (e.isIntersecting) {
          e.target.classList.add('in');
          io.unobserve(e.target);
        }
      });
    }, { rootMargin: '0px 0px -6% 0px', threshold: 0.06 });
    revealEls.forEach(function (el) { io.observe(el); });

    var counts = document.querySelectorAll('.count');
    var cio = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (!e.isIntersecting) return;
        var el = e.target;
        cio.unobserve(el);
        var target = parseInt(el.getAttribute('data-target'), 10);
        var suffix = el.getAttribute('data-suffix') || '';
        var t0 = performance.now();
        var dur = 950;
        function tick(now) {
          var p = Math.min(1, (now - t0) / dur);
          var ease = 1 - Math.pow(1 - p, 3);
          var val = Math.round(target * ease);
          el.textContent = val.toLocaleString() + suffix;
          if (p < 1) requestAnimationFrame(tick);
        }
        requestAnimationFrame(tick);
      });
    }, { threshold: 0.35 });
    counts.forEach(function (c) { cio.observe(c); });
  }
})();
