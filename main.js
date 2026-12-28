/* ==========================================================================
   GIL STUDIO — Minimal Gallery Interaction
   ========================================================================== */

(() => {
  const canHover = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const pieces = Array.from(document.querySelectorAll(".piece:not(a)"));

  // ---------- EDITORIAL CINEMA SLATE & SPLIT-GATE INTRO ----------
  const introCurtain = document.getElementById("intro-curtain");
  const replayIntroBtn = document.getElementById("replay-intro");

  if (introCurtain) {
    const introFrames = Array.from(introCurtain.querySelectorAll(".intro-frame"));
    const introSc = document.getElementById("intro-sc");
    const introTc = document.getElementById("intro-tc");
    const root = document.documentElement;

    let introTimers = [];
    let tcInterval = null;
    let introRunning = false;
    let introSplitting = false;
    let audioCtx = null;

    function formatManilaTimecode() {
      const now = new Date();
      const utcMs = now.getTime() + now.getTimezoneOffset() * 60000;
      const mnl = new Date(utcMs + 8 * 3600000);
      const hh = String(mnl.getHours()).padStart(2, "0");
      const mm = String(mnl.getMinutes()).padStart(2, "0");
      const ss = String(mnl.getSeconds()).padStart(2, "0");
      const ff = String(Math.floor((mnl.getMilliseconds() / 1000) * 24)).padStart(2, "0");
      return `${hh}:${mm}:${ss}:${ff}`;
    }

    function playSlateClap() {
      try {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return;
        if (!audioCtx) audioCtx = new AC();
        if (audioCtx.state === "suspended") audioCtx.resume().catch(() => {});

        const ctx = audioCtx;
        const t = ctx.currentTime;
        const len = Math.floor(ctx.sampleRate * 0.065);
        const buf = ctx.createBuffer(1, len, ctx.sampleRate);
        const ch = buf.getChannelData(0);
        for (let i = 0; i < len; i++) {
          ch[i] = (Math.random() * 2 - 1) * Math.exp(-i / (ctx.sampleRate * 0.011));
        }

        // Crisp wooden transient
        const hi = ctx.createBufferSource();
        hi.buffer = buf;
        const hiFilter = ctx.createBiquadFilter();
        hiFilter.type = "bandpass";
        hiFilter.frequency.value = 1850;
        hiFilter.Q.value = 1.8;
        const hiGain = ctx.createGain();
        hiGain.gain.setValueAtTime(0.26, t);
        hiGain.gain.exponentialRampToValueAtTime(0.001, t + 0.055);
        hi.connect(hiFilter);
        hiFilter.connect(hiGain);
        hiGain.connect(ctx.destination);
        hi.start(t);

        // Warm hollow slate body thock
        const lo = ctx.createBufferSource();
        lo.buffer = buf;
        const loFilter = ctx.createBiquadFilter();
        loFilter.type = "bandpass";
        loFilter.frequency.value = 540;
        loFilter.Q.value = 2.4;
        const loGain = ctx.createGain();
        loGain.gain.setValueAtTime(0.18, t);
        loGain.gain.exponentialRampToValueAtTime(0.001, t + 0.06);
        lo.connect(loFilter);
        loFilter.connect(loGain);
        loGain.connect(ctx.destination);
        lo.start(t);
      } catch {}
    }

    function clearIntroTimers() {
      introTimers.forEach((id) => clearTimeout(id));
      introTimers = [];
      if (tcInterval) {
        clearInterval(tcInterval);
        tcInterval = null;
      }
    }

    function schedule(fn, ms) {
      const id = setTimeout(fn, ms);
      introTimers.push(id);
    }

    function showFrame(index) {
      introFrames.forEach((img, i) => {
        img.classList.toggle("is-active", i === index);
      });
      if (introSc) {
        const num = String(index + 1).padStart(2, "0");
        const total = String(introFrames.length).padStart(2, "0");
        introSc.textContent = `CUT ${num} / ${total}`;
      }
    }

    function finishIntro() {
      clearIntroTimers();
      introRunning = false;
      introSplitting = false;
      introCurtain.classList.remove("is-open", "is-clapped", "is-cut", "is-split");
      root.classList.remove("intro-active", "intro-revealed");
    }

    function skipIntro() {
      if (!introRunning || introSplitting) return;
      introSplitting = true;
      clearIntroTimers();
      introCurtain.classList.add("is-clapped", "is-cut");
      if (introSc) introSc.textContent = "MARK";
      schedule(() => {
        introCurtain.classList.add("is-split");
      }, 60);
      schedule(() => {
        root.classList.add("intro-revealed");
      }, 130);
      schedule(finishIntro, 780);
    }

    function runIntro(withSound) {
      if (reducedMotion) {
        finishIntro();
        return;
      }

      clearIntroTimers();
      introRunning = true;
      introSplitting = false;

      // Reset classes cleanly for fresh or replayed run
      root.classList.remove("intro-revealed");
      root.classList.add("intro-active");
      introCurtain.classList.remove("is-open", "is-clapped", "is-cut", "is-split");
      showFrame(0);

      if (introTc) {
        introTc.textContent = formatManilaTimecode();
        tcInterval = setInterval(() => {
          introTc.textContent = formatManilaTimecode();
        }, 42);
      }

      try {
        sessionStorage.setItem("gil_intro_seen", "1");
      } catch {}

      // Force layout reflow so replay always starts cleanly from frame 0
      void introCurtain.offsetWidth;

      // Beat 0: Open the 2.35:1 anamorphic gate & reveal slate
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          if (!introRunning || introSplitting) return;
          introCurtain.classList.add("is-open");
        });
      });

      // Beat 1: Crisp 4-frame director's contact cut
      schedule(() => showFrame(1), 240);
      schedule(() => showFrame(2), 430);
      schedule(() => showFrame(3), 620);

      // Beat 2: Hinged clapper arm snaps shut onto interlocking chevron base
      schedule(() => {
        introCurtain.classList.add("is-clapped");
      }, 800);

      // Contact moment: MARK lock (brief hold so eye sees the sticks lock shut)
      schedule(() => {
        if (introSc) introSc.textContent = "MARK";
        if (withSound) playSlateClap();
      }, 910);

      // Razor horizontal splice seam slices across viewport
      schedule(() => {
        introCurtain.classList.add("is-cut");
      }, 1030);

      // Beat 3: Split-gate obsidian curtains part cleanly into warm gallery
      schedule(() => {
        introSplitting = true;
        if (tcInterval) {
          clearInterval(tcInterval);
          tcInterval = null;
        }
        introCurtain.classList.add("is-split");
      }, 1150);

      // Overlapped hero handoff while curtains glide open
      schedule(() => {
        root.classList.add("intro-revealed");
      }, 1230);

      // Cleanup once curtains exit viewport
      schedule(finishIntro, 1870);
    }

    // Auto-run if the inline <head> boot check activated the curtain
    if (root.classList.contains("intro-active")) {
      runIntro(false);
    }

    // Skippable on click, keyboard, or wheel scroll
    introCurtain.addEventListener("click", skipIntro);
    introCurtain.addEventListener("wheel", skipIntro, { passive: true });
    document.addEventListener("keydown", (e) => {
      if (!introRunning || introSplitting) return;
      if (e.key === "Escape" || e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        skipIntro();
      }
    });

    // On-demand replay with acoustic wooden slate snap
    if (replayIntroBtn) {
      replayIntroBtn.addEventListener("click", () => {
        window.scrollTo({ top: 0, behavior: "instant" });
        runIntro(true);
      });
    }
  }

  // ---------- ONE-CLICK EMAIL COPY ----------
  document.querySelectorAll("[data-copy]").forEach((btn) => {
    const original = btn.textContent;
    let timer;
    btn.addEventListener("click", async () => {
      const value = btn.dataset.copy;
      try {
        await navigator.clipboard.writeText(value);
      } catch {
        const ta = document.createElement("textarea");
        ta.value = value;
        ta.style.position = "fixed";
        ta.style.opacity = "0";
        document.body.appendChild(ta);
        ta.select();
        document.execCommand("copy");
        ta.remove();
      }
      btn.textContent = "Copied";
      clearTimeout(timer);
      timer = setTimeout(() => {
        btn.textContent = original;
      }, 1800);
    });
  });

  // ---------- CATEGORY FILTER ----------
  const board = document.getElementById("board");
  const filterBtns = Array.from(document.querySelectorAll(".filter-btn"));
  if (board && filterBtns.length) {
    filterBtns.forEach((btn) => {
      btn.addEventListener("click", () => {
        const cat = btn.dataset.filter;
        filterBtns.forEach((b) => {
          const active = b === btn;
          b.classList.toggle("is-active", active);
          b.setAttribute("aria-pressed", String(active));
        });
        board.classList.toggle("is-filtered", cat !== "all");
        pieces.forEach((p) => {
          const show = cat === "all" || p.dataset.cat === cat;
          p.hidden = !show;
          if (!show) stopPreview(p);
        });
      });
    });
  }

  // ---------- HOVER SILENT VIDEO PREVIEW ----------
  function startPreview(piece) {
    const vid = piece.querySelector("video");
    if (!vid) return;
    if (!vid.src && vid.dataset.src) {
      vid.src = vid.dataset.src;
    }
    const onPlay = () => piece.classList.add("is-previewing");
    vid.addEventListener("playing", onPlay, { once: true });
    const p = vid.play();
    if (p && typeof p.catch === "function") p.catch(() => {});
  }

  function stopPreview(piece) {
    piece.classList.remove("is-previewing");
    const vid = piece.querySelector("video");
    if (vid && !vid.paused) {
      vid.pause();
    }
  }

  if (canHover) {
    pieces.forEach((piece) => {
      piece.addEventListener("mouseenter", () => startPreview(piece));
      piece.addEventListener("mouseleave", () => stopPreview(piece));
    });
  }

  // ---------- SCREENING LIGHTBOX ----------
  const lb = document.getElementById("lightbox");
  const lbVideo = document.getElementById("lb-video");
  const lbStills = document.getElementById("lb-stills");
  const lbIndex = document.getElementById("lb-index");
  const lbTitle = document.getElementById("lb-title");
  const lbNote = document.getElementById("lb-note");
  const lbToggleStills = document.getElementById("lb-toggle-stills");
  const lbExt = document.getElementById("lb-ext");
  const lbInquire = document.getElementById("lb-inquire");
  const lbPrev = document.getElementById("lb-prev");
  const lbNext = document.getElementById("lb-next");
  const lbClose = document.getElementById("lb-close");
  const lbStage = document.getElementById("lb-stage");

  let activeList = pieces;
  let currentIdx = -1;
  let showingStills = false;
  let lastFocused = null;

  function visiblePieces() {
    return pieces.filter((p) => !p.hidden);
  }

  function setStillsMode(on) {
    showingStills = on;
    if (on) {
      lbVideo.pause();
      lbVideo.hidden = true;
      lbStills.hidden = false;
      lbToggleStills.textContent = "Back to Film";
    } else {
      lbStills.hidden = true;
      lbVideo.hidden = false;
      lbToggleStills.textContent = "Still Plate";
      const p = lbVideo.play();
      if (p && typeof p.catch === "function") p.catch(() => {});
    }
  }

  function renderLightbox(idx) {
    activeList = visiblePieces();
    if (!activeList.length) return;
    currentIdx = ((idx % activeList.length) + activeList.length) % activeList.length;
    const item = activeList[currentIdx];

    const num = String(currentIdx + 1).padStart(2, "0");
    const total = String(activeList.length).padStart(2, "0");
    lbIndex.textContent = `${num} / ${total} — ${item.dataset.meta || ""}`;
    lbTitle.textContent = item.dataset.title || "";
    lbNote.textContent = item.dataset.note || "";

    // Stills / Reference Plates
    const refs = (item.dataset.refs || "").split("|").filter(Boolean);
    lbStills.innerHTML = "";
    if (refs.length) {
      refs.forEach((src) => {
        const img = document.createElement("img");
        img.src = src;
        img.alt = `${item.dataset.title || "Project"} reference still`;
        lbStills.appendChild(img);
      });
      lbToggleStills.hidden = false;
      lbToggleStills.textContent = refs.length > 1 ? "Still Plates" : "Still Plate";
    } else {
      lbToggleStills.hidden = true;
    }

    // External URL (used on Systems page for YouTube/Reels links)
    if (item.dataset.ext) {
      lbExt.href = item.dataset.ext;
      lbExt.hidden = false;
    } else {
      lbExt.hidden = true;
    }

    // Direct inquiry subject
    const subject = encodeURIComponent(`Project Inquiry — ${item.dataset.title || "Gil Studio"}`);
    lbInquire.href = `mailto:gil.aistudio@gmail.com?subject=${subject}`;

    // Reset to video view and play
    showingStills = false;
    lbStills.hidden = true;
    lbVideo.hidden = false;
    lbVideo.poster = item.dataset.poster || "";
    lbVideo.src = item.dataset.src || "";
    lbVideo.load();
    const p = lbVideo.play();
    if (p && typeof p.catch === "function") p.catch(() => {});
  }

  function openLightbox(piece) {
    const list = visiblePieces();
    const idx = list.indexOf(piece);
    if (idx === -1) return;
    lastFocused = document.activeElement;
    pieces.forEach(stopPreview);

    lb.hidden = false;
    document.body.classList.add("modal-open");
    requestAnimationFrame(() => lb.classList.add("is-open"));
    renderLightbox(idx);
    lbClose.focus();
  }

  function closeLightbox() {
    if (lb.hidden) return;
    lb.classList.remove("is-open");
    lbVideo.pause();
    lbVideo.removeAttribute("src");
    lbVideo.load();
    document.body.classList.remove("modal-open");
    setTimeout(() => {
      lb.hidden = true;
      if (lastFocused && typeof lastFocused.focus === "function") {
        lastFocused.focus();
      }
    }, 220);
  }

  pieces.forEach((piece) => {
    piece.addEventListener("click", () => openLightbox(piece));
    piece.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        openLightbox(piece);
      }
    });
  });

  // Hero stage & "Watch Sixteen Dawns" trigger
  const featured = document.querySelector('.piece[data-featured="true"]') || pieces[0];
  const heroStage = document.getElementById("hero-stage");
  const openFeaturedBtn = document.getElementById("open-featured");

  if (heroStage && featured) {
    heroStage.addEventListener("click", () => openLightbox(featured));
    heroStage.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        openLightbox(featured);
      }
    });
  }
  if (openFeaturedBtn && featured) {
    openFeaturedBtn.addEventListener("click", () => openLightbox(featured));
  }

  // Lightbox controls & keyboard navigation
  if (lb) {
    lbPrev.addEventListener("click", () => renderLightbox(currentIdx - 1));
    lbNext.addEventListener("click", () => renderLightbox(currentIdx + 1));
    lbClose.addEventListener("click", closeLightbox);
    lbToggleStills.addEventListener("click", () => setStillsMode(!showingStills));
    lbStage.addEventListener("click", (e) => {
      if (e.target === lbStage) closeLightbox();
    });

    document.addEventListener("keydown", (e) => {
      if (lb.hidden) return;
      if (e.key === "Escape") closeLightbox();
      else if (e.key === "ArrowRight") renderLightbox(currentIdx + 1);
      else if (e.key === "ArrowLeft") renderLightbox(currentIdx - 1);
    });
  }
})();
