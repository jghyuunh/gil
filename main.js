(function () {
  // Header border after scrolling
  var top = document.querySelector('.top');
  function onScroll() { top.classList.toggle('scrolled', window.scrollY > 8); }
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  // GitHub-style Studio Production Activity Heatmap (real Sep–Dec 2026 shipping dates)
  var grid = document.getElementById('activity-grid');
  var monthsEl = document.getElementById('activity-months');
  var tip = document.getElementById('activity-tip');
  if (grid && monthsEl) {
    // Verified daily production counts (Sep 1 – Dec 2, 2026) mapped to intensity levels 1–4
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
      '2026-09-05': 'Beauty UGC & Sugar Dolls Lip Tint shipped',
      '2026-11-09': 'Claude-run production pipeline launched',
      '2026-11-13': 'High-volume AI product ad sprint',
      '2026-11-18': 'SILENT NIGHT 2-min AI short film finished',
      '2026-11-23': 'ChoiceBlox 3D series launched',
      '2026-11-25': '26-episode dual-platform ad batch delivered',
      '2026-11-30': 'Behind the Verse 4K explainer batch',
      '2026-12-01': 'Scripted Blender 3D episode rendered',
      '2026-12-02': 'Sony WH-1000XM5, Nike 5:00 AM & KOTO Matcha AI UGC shipped'
    };
    var labels = ['Rest / planning day', 'Light prep & scripting', 'Active production day', 'Heavy render & edit sprint', 'Full batch / flagship release'];
    var monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

    // Start on Monday Aug 31, 2026 so grid rows align cleanly Mon..Sun through Dec 6, 2026 (14 columns)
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
        var msg = pretty + ' · ' + (notes[iso] || labels[lv]);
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

  // Work filters
  var buttons = document.querySelectorAll('.filters button');
  var cards = document.querySelectorAll('.card');
  buttons.forEach(function (btn) {
    btn.addEventListener('click', function () {
      var f = btn.getAttribute('data-filter');
      buttons.forEach(function (b) { b.classList.toggle('on', b === btn); b.setAttribute('aria-pressed', b === btn ? 'true' : 'false'); });
      cards.forEach(function (c) {
        var show = f === 'all' || c.getAttribute('data-cat') === f;
        c.classList.toggle('hide', !show);
        if (!show) { var v = c.querySelector('video'); if (v) v.pause(); }
      });
    });
  });

  // Only one work video plays at a time
  var vids = document.querySelectorAll('.card video');
  vids.forEach(function (v) {
    v.addEventListener('play', function () {
      vids.forEach(function (o) { if (o !== v) o.pause(); });
    });
  });

  // Reveal on scroll
  var items = document.querySelectorAll('.section-head, .activity-card, .log li, .card, .flow li, .lessons article, .services li, .terms, .skills');
  if (!('IntersectionObserver' in window) || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  items.forEach(function (el) { el.classList.add('reveal'); });
  var io = new IntersectionObserver(function (entries) {
    entries.forEach(function (e) {
      if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); }
    });
  }, { rootMargin: '0px 0px -8% 0px', threshold: 0.08 });
  items.forEach(function (el) { io.observe(el); });
})();
