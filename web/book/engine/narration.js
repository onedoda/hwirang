(() => {
  const STORAGE_KEY = "tori-narration";
  const RATES = [0.75, 1, 1.25];
  const DEFAULTS = { enabled: false, rate: 1 };

  function loadPrefs() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return { ...DEFAULTS };
      const parsed = JSON.parse(raw);
      const rate = RATES.includes(parsed.rate) ? parsed.rate : 1;
      return {
        enabled: !!parsed.enabled,
        rate,
      };
    } catch (_) {
      return { ...DEFAULTS };
    }
  }

  function savePrefs(prefs) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({
        enabled: !!prefs.enabled,
        rate: prefs.rate,
      }));
    } catch (_) { /* ignore */ }
  }

  /**
   * @param {Array<{ t: number, page: string }>|undefined} cues
   * @returns {Array<{ t: number, page: string }>}
   */
  function normalizeCues(cues) {
    if (!Array.isArray(cues)) return [];
    return cues
      .map((c) => ({
        t: typeof c.t === "number" ? c.t : Number(c.t),
        page: String(c.page || ""),
      }))
      .filter((c) => c.page && Number.isFinite(c.t) && c.t >= 0)
      .sort((a, b) => a.t - b.t);
  }

  /**
   * @param {string} bookBase
   * @param {string} src
   */
  function resolveSrc(bookBase, src) {
    if (!src) return "";
    if (/^(https?:)?\/\//.test(src) || src.startsWith("/")) return src;
    const base = bookBase.endsWith("/") ? bookBase : `${bookBase}/`;
    return new URL(src.replace(/^\.\//, ""), base).href;
  }

  /**
   * Flat `{ src, cues }` or bilingual `{ ko, en }` (+ legacy flat = ko).
   * @param {any} audio
   * @param {"ko"|"en"} lang
   * @returns {{ src: string, cues: Array<{ t: number, page: string }> }|null}
   */
  function pickTrack(audio, lang) {
    if (!audio) return null;
    const code = lang === "en" ? "en" : "ko";
    if (audio.ko || audio.en) {
      const track = audio[code] || audio.ko || null;
      if (!track || !track.src) return null;
      return { src: String(track.src), cues: normalizeCues(track.cues) };
    }
    if (code === "en") {
      if (audio.en && audio.en.src) {
        return { src: String(audio.en.src), cues: normalizeCues(audio.en.cues) };
      }
      return null;
    }
    if (!audio.src) return null;
    return { src: String(audio.src), cues: normalizeCues(audio.cues) };
  }

  /**
   * @param {{
   *   bookBase: string,
   *   audio?: any,
   *   lang?: "ko"|"en",
   *   onPageCue?: (pageId: string) => void,
   *   onAvailability?: (ok: boolean, reason?: string) => void,
   * }} opts
   */
  function create(opts) {
    const prefs = loadPrefs();
    let lang = opts.lang === "en" ? "en" : "ko";
    let track = pickTrack(opts.audio, lang);
    let cues = track ? track.cues : [];
    let src = track ? resolveSrc(opts.bookBase, track.src) : "";

    /** @type {HTMLAudioElement|null} */
    let audio = null;
    let available = false;
    let missing = !src;
    let suppressCue = false;
    let lastCuePage = "";
    let destroyed = false;
    /** @type {HTMLElement|null} */
    let root = null;
    /** @type {string} */
    let pendingPage = "";

    function emitAvailability(ok, reason) {
      available = ok;
      if (typeof opts.onAvailability === "function") opts.onAvailability(ok, reason);
      syncUi();
    }

    function pageForTime(t) {
      let page = "";
      for (let i = 0; i < cues.length; i++) {
        if (cues[i].t <= t + 0.04) page = cues[i].page;
        else break;
      }
      return page;
    }

    function cueTimeForPage(pageId) {
      const hit = cues.find((c) => c.page === pageId);
      return hit ? hit.t : null;
    }

    function tearDownAudio() {
      if (!audio) return;
      audio.pause();
      audio.removeEventListener("timeupdate", onTimeUpdate);
      audio.src = "";
      audio = null;
    }

    function ensureAudio() {
      if (audio || !src || destroyed) return audio;
      audio = new Audio();
      audio.preload = "metadata";
      audio.src = src;
      audio.playbackRate = prefs.rate;
      audio.addEventListener("loadeddata", () => {
        if (destroyed) return;
        emitAvailability(true);
      });
      audio.addEventListener("canplay", () => {
        if (destroyed) return;
        emitAvailability(true);
      });
      audio.addEventListener("error", () => {
        if (destroyed) return;
        missing = true;
        prefs.enabled = false;
        savePrefs(prefs);
        pause();
        emitAvailability(false, "missing");
      });
      audio.addEventListener("timeupdate", onTimeUpdate);
      audio.addEventListener("ended", () => {
        prefs.enabled = false;
        savePrefs(prefs);
        syncUi();
      });
      return audio;
    }

    function onTimeUpdate() {
      if (!audio || suppressCue || !prefs.enabled || destroyed) return;
      const page = pageForTime(audio.currentTime);
      if (!page || page === lastCuePage) return;
      let accepted = true;
      if (typeof opts.onPageCue === "function") {
        accepted = opts.onPageCue(page) !== false;
      }
      if (accepted) lastCuePage = page;
    }

    function unlock() {
      const el = ensureAudio();
      if (!el) return;
      const p = el.play();
      if (p && typeof p.then === "function") {
        p.then(() => {
          if (!prefs.enabled) el.pause();
        }).catch(() => { /* autoplay blocked until gesture */ });
      }
    }

    function playIfEnabled() {
      const el = ensureAudio();
      if (!el || !prefs.enabled || !available) return;
      el.playbackRate = prefs.rate;
      const p = el.play();
      if (p && typeof p.then === "function") p.catch(() => { /* ignore */ });
    }

    function pause() {
      if (audio) audio.pause();
    }

    /**
     * Manual page change → seek narration to that page's cue.
     * @param {string} pageId
     */
    function syncToPage(pageId) {
      lastCuePage = pageId || "";
      pendingPage = pageId || "";
      const el = ensureAudio();
      if (!el || !pageId) return;
      const t = cueTimeForPage(pageId);
      if (t == null) return;
      suppressCue = true;
      const apply = () => {
        try {
          el.currentTime = t;
        } catch (_) { /* ignore */ }
        window.setTimeout(() => { suppressCue = false; }, 180);
        if (prefs.enabled) playIfEnabled();
      };
      if (el.readyState >= 1) apply();
      else el.addEventListener("loadedmetadata", apply, { once: true });
    }

    /**
     * Switch ko/en track. Keeps play preference; seeks to current page when ready.
     * @param {"ko"|"en"} nextLang
     * @param {string} [pageId]
     */
    function setLang(nextLang, pageId) {
      const code = nextLang === "en" ? "en" : "ko";
      if (code === lang && audio) {
        if (pageId) syncToPage(pageId);
        return;
      }
      const wasEnabled = prefs.enabled;
      lang = code;
      track = pickTrack(opts.audio, lang);
      cues = track ? track.cues : [];
      src = track ? resolveSrc(opts.bookBase, track.src) : "";
      missing = !src;
      available = false;
      tearDownAudio();
      lastCuePage = "";
      if (pageId) pendingPage = pageId;
      if (!src) {
        prefs.enabled = false;
        savePrefs(prefs);
        emitAvailability(false, "none");
        syncUi();
        return;
      }
      ensureAudio();
      syncUi();
      if (wasEnabled) {
        prefs.enabled = true;
        savePrefs(prefs);
      }
      if (pendingPage) syncToPage(pendingPage);
      else syncUi();
    }

    function setEnabled(on) {
      prefs.enabled = !!on;
      savePrefs(prefs);
      if (prefs.enabled) {
        ensureAudio();
        if (missing || !src) {
          emitAvailability(false, "missing");
          prefs.enabled = false;
          savePrefs(prefs);
          syncUi();
          return false;
        }
        playIfEnabled();
      } else {
        pause();
      }
      syncUi();
      return prefs.enabled;
    }

    function toggleEnabled() {
      return setEnabled(!prefs.enabled);
    }

    function setRate(rate) {
      const next = RATES.includes(rate) ? rate : 1;
      prefs.rate = next;
      savePrefs(prefs);
      if (audio) audio.playbackRate = next;
      syncUi();
    }

    function cycleRate() {
      const idx = RATES.indexOf(prefs.rate);
      const next = RATES[(idx + 1) % RATES.length];
      setRate(next);
      return next;
    }

    function syncUi() {
      if (!root) return;
      root.classList.toggle("is-on", prefs.enabled);
      root.classList.toggle("is-missing", missing || (!available && !!src));
      root.classList.toggle("is-unavailable", !src);
      const toggle = root.querySelector(".book-audio-toggle");
      const rateBtn = root.querySelector(".book-audio-rate");
      const hint = root.querySelector(".book-audio-hint");
      if (toggle) {
        toggle.setAttribute("aria-pressed", prefs.enabled ? "true" : "false");
        toggle.setAttribute(
          "aria-label",
          prefs.enabled
            ? (lang === "en" ? "Turn narration off" : "나레이션 끄기")
            : (lang === "en" ? "Turn narration on" : "나레이션 켜기")
        );
        toggle.disabled = !src;
      }
      if (rateBtn) {
        rateBtn.textContent = `${prefs.rate}×`;
        rateBtn.disabled = !src;
        rateBtn.setAttribute(
          "aria-label",
          lang === "en" ? `Playback speed ${prefs.rate}x` : `재생 속도 ${prefs.rate}배`
        );
      }
      if (hint) {
        if (available) hint.textContent = "";
        else if (lang === "en") hint.textContent = src ? "Narration coming soon" : "Narration coming soon";
        else hint.textContent = "나레이션 준비 중";
      }
    }

    /**
     * @param {HTMLElement} mountEl
     */
    function mountControls(mountEl) {
      root = document.createElement("div");
      root.className = "book-audio";
      root.innerHTML = `
        <button type="button" class="book-audio-toggle" aria-pressed="false" aria-label="나레이션 켜기">
          <span class="book-audio-icon" aria-hidden="true"></span>
        </button>
        <button type="button" class="book-audio-rate" aria-label="재생 속도 1배">1×</button>
        <span class="book-audio-hint" aria-live="polite"></span>
      `;
      mountEl.appendChild(root);

      const toggle = root.querySelector(".book-audio-toggle");
      const rateBtn = root.querySelector(".book-audio-rate");
      if (toggle) {
        toggle.addEventListener("click", (e) => {
          e.preventDefault();
          e.stopPropagation();
          unlock();
          toggleEnabled();
        });
      }
      if (rateBtn) {
        rateBtn.addEventListener("click", (e) => {
          e.preventDefault();
          e.stopPropagation();
          unlock();
          cycleRate();
        });
      }

      if (src) ensureAudio();
      else emitAvailability(false, "none");
      syncUi();
      return root;
    }

    function destroy() {
      destroyed = true;
      pause();
      tearDownAudio();
      if (root) {
        root.remove();
        root = null;
      }
    }

    return {
      get cues() { return cues; },
      get src() { return src; },
      getLang: () => lang,
      setLang,
      pickTrack,
      mountControls,
      syncToPage,
      setEnabled,
      toggleEnabled,
      setRate,
      cycleRate,
      getPrefs: () => ({ ...prefs }),
      unlock,
      pause,
      destroy,
      pageForTime,
      cueTimeForPage,
    };
  }

  window.ToriNarration = { create, pickTrack, RATES, STORAGE_KEY };
})();
