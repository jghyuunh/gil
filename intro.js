(() => {
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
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
})();
