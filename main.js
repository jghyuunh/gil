(function () {
  var reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // 1. Live Manila (GMT+8) 24fps Cinema Timecode HUD
  var tcEl = document.getElementById('live-tc');
  if (tcEl) {
    function updateTC() {
      var now = new Date();
      // Convert to UTC+8 (Manila)
      var utcMs = now.getTime() + now.getTimezoneOffset() * 60000;
      var mnl = new Date(utcMs + 8 * 3600000);
      var hh = String(mnl.getHours()).padStart(2, '0');
      var mm = String(mnl.getMinutes()).padStart(2, '0');
      var ss = String(mnl.getSeconds()).padStart(2, '0');
      var ff = String(Math.floor((mnl.getMilliseconds() / 1000) * 24)).padStart(2, '0');
      tcEl.textContent = hh + ':' + mm + ':' + ss + ':' + ff;
    }
    updateTC();
    if (!reduced) setInterval(updateTC, 84);
  }

  // 2. Dark-Room Ambient Spotlight + 3D Hero Monitor Tilt
  var glow = document.getElementById('ambient-glow');
  var bezel = document.getElementById('monitor-bezel');
  if (!reduced) {
    window.addEventListener('pointermove', function (e) {
      if (glow) {
        glow.style.setProperty('--mx', e.clientX + 'px');
        glow.style.setProperty('--my', e.clientY + 'px');
      }
      if (bezel) {
        var r = bezel.getBoundingClientRect();
        if (e.clientX >= r.left - 120 && e.clientX <= r.right + 120 && e.clientY >= r.top - 120 && e.clientY <= r.bottom + 120) {
          var nx = ((e.clientX - r.left) / r.width - 0.5) * 10;
          var ny = ((e.clientY - r.top) / r.height - 0.5) * -10;
          bezel.style.setProperty('--ry', nx.toFixed(2) + 'deg');
          bezel.style.setProperty('--rx', ny.toFixed(2) + 'deg');
        } else {
          bezel.style.setProperty('--ry', '0deg');
          bezel.style.setProperty('--rx', '0deg');
        }
      }
    }, { passive: true });
  }

  // 3. GitHub-Style Production Activity Matrix (Real Sep–Dec 2026 Studio Dates)
  var grid = document.getElementById('activity-grid');
  var monthsEl = document.getElementById('activity-months');
  var tip = document.getElementById('activity-tip');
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
      '2026-12-01': 4, '2026-12-02': 4
    };
    var notes = {
      '2026-09-01': 'Start of the AI filmmaking journey',
      '2026-09-05': 'Sugar Dolls Lip Tint beauty creative shipped',
      '2026-11-09': 'Claude-directed production pipeline launched',
      '2026-11-13': 'High-volume AI product ad sprint',
      '2026-11-18': 'SILENT NIGHT 2-minute AI short film finished',
      '2026-11-23': 'ChoiceBlox 3D story series launched',
      '2026-11-25': '26-episode dual-platform ad batch delivered',
      '2026-11-30': 'Behind the Verse 4K explainer batch',
      '2026-12-01': 'Scripted Blender 3D episode mastered',
      '2026-12-02': 'Sony WH-1000XM5, Nike 5:00 AM & KOTO Matcha AI UGC released'
    };
    var labels = ['Rest / planning day', 'Prep & scripting', 'Active production day', 'Heavy render & edit sprint', 'Full batch / flagship release'];
    var monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

    var start = new Date(2026, 7, 31);
    var rangeMin = new Date(2026, 8, 1);
    var rangeMax = new Date(2026, 11, 2);
    var seenMonth = {};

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
        var pretty = monthNames[cur.getMonth()] + ' ' + cur.getDate() + ', ' + cur.getFullYear();
        var msg = pretty + ' — ' + (notes[iso] || labels[lv]);
        cell.setAttribute('aria-label', msg);
        cell.setAttribute('title', msg);
        if (inRange && tip) {
          (function (text) {
            cell.addEventListener('mouseenter', function () { tip.textContent = text; });
            cell.addEventListener('focus', function () { tip.textContent = text; });
            cell.addEventListener('click', function () { tip.textContent = text; });
          })(msg);
        }
        grid.appendChild(cell);
      }
    }
  }

  // 4. Screening Room Filters + Silent Hover Previews + Full-Screen Theatre Lightbox
  var filterBtns = document.querySelectorAll('.filters button');
  var allCards = Array.prototype.slice.call(document.querySelectorAll('.reel-card'));
  var playableCards = allCards.filter(function (c) { return c.hasAttribute('data-src'); });

  filterBtns.forEach(function (btn) {
    btn.addEventListener('click', function () {
      var f = btn.getAttribute('data-filter');
      filterBtns.forEach(function (b) {
        b.classList.toggle('on', b === btn);
        b.setAttribute('aria-pressed', b === btn ? 'true' : 'false');
      });
      allCards.forEach(function (c) {
        var show = f === 'all' || c.getAttribute('data-cat') === f;
        c.classList.toggle('hide', !show);
      });
    });
  });

  // Silent hover preview on desktop pointers
  playableCards.forEach(function (card) {
    var hv = card.querySelector('.hover-vid');
    if (hv && !reduced) {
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

  // Theatre Modal Logic
  var theatre = document.getElementById('theatre');
  var thVideo = document.getElementById('th-video');
  var thTag = document.getElementById('th-tag');
  var thTitle = document.getElementById('th-title');
  var thDesc = document.getElementById('th-desc');
  var thTools = document.getElementById('th-tools');
  var thPrev = document.getElementById('th-prev');
  var thNext = document.getElementById('th-next');
  var thClose = document.getElementById('th-close');
  var thCloseBg = document.getElementById('th-close-bg');
  var activeIdx = -1;

  function visiblePlayables() {
    return playableCards.filter(function (c) { return !c.classList.contains('hide'); });
  }

  function openTheatre(card) {
    var list = visiblePlayables();
    activeIdx = list.indexOf(card);
    if (activeIdx < 0) activeIdx = 0;
    loadTheatreItem(list[activeIdx]);
    theatre.hidden = false;
    document.body.classList.add('modal-open');
  }

  function loadTheatreItem(card) {
    if (!card) return;
    thTag.textContent = card.getAttribute('data-tag') || '';
    thTitle.textContent = card.getAttribute('data-title') || '';
    thDesc.textContent = card.getAttribute('data-desc') || '';
    thTools.textContent = card.getAttribute('data-tools') || '';
    thVideo.pause();
    thVideo.setAttribute('poster', card.getAttribute('data-poster') || '');
    thVideo.setAttribute('src', card.getAttribute('data-src') || '');
    thVideo.currentTime = 0;
    var p = thVideo.play();
    if (p && p.catch) p.catch(function () {});
  }

  function closeTheatre() {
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

  if (thClose) thClose.addEventListener('click', closeTheatre);
  if (thCloseBg) thCloseBg.addEventListener('click', closeTheatre);
  if (thPrev) thPrev.addEventListener('click', function () { stepTheatre(-1); });
  if (thNext) thNext.addEventListener('click', function () { stepTheatre(1); });

  document.addEventListener('keydown', function (e) {
    if (!theatre || theatre.hidden) return;
    if (e.key === 'Escape') closeTheatre();
    else if (e.key === 'ArrowRight') stepTheatre(1);
    else if (e.key === 'ArrowLeft') stepTheatre(-1);
  });

  // 5. Interactive Scope Picker -> Dynamic Mailto Inquiry Builder
  var scopeChips = document.querySelectorAll('.scope-chip');
  var hireMailto = document.getElementById('hire-mailto');
  function updateMailto() {
    if (!hireMailto) return;
    var picked = [];
    scopeChips.forEach(function (ch) {
      if (ch.classList.contains('on')) picked.push(ch.getAttribute('data-scope'));
    });
    if (!picked.length) picked.push('AI Commercial / Video Project');
    var subj = 'Project Inquiry — ' + picked.join(' + ');
    var body = 'Hi Gil,\n\nI saw your portfolio and would like to discuss: ' + picked.join(', ') + '.\n\nBrand / product:\nTarget format (16:9 / 9:16):\nTimeline:\n';
    hireMailto.setAttribute('href', 'mailto:gilsonbautista7@gmail.com?subject=' + encodeURIComponent(subj) + '&body=' + encodeURIComponent(body));
  }
  scopeChips.forEach(function (ch) {
    ch.addEventListener('click', function () {
      ch.classList.toggle('on');
      updateMailto();
    });
  });
  updateMailto();

  // 6. One-Click Email Copy Buttons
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

  // 7. Scroll Reveal & Smooth Stat Count-Up
  var revealEls = document.querySelectorAll('.section-head, .stat-tile, .activity-console, .chapter, .reel-card, .nle-deck, .steps-grid li, .pillar-card, .hire-shell');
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

    // Count-up numbers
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
