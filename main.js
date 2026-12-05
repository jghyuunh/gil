/* ==========================================================================
   GIL STUDIO — Minimal Gallery Interaction
   ========================================================================== */

(() => {
  const canHover = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
  const pieces = Array.from(document.querySelectorAll(".piece"));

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
