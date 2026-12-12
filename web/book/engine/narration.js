(() => {
  const STORAGE_KEY = "tori-narration";
  const RATES = [0.75, 1, 1.25];
  const DEFAULTS = { enabled: false, rate: 1 };
  const KINDS = ["title", "body", "end"];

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
   * @param {any} seg
   * @returns {{ src: string, page: string, cues: Array<{ t: number, page: string }> }|null}
   */
  function normalizeSegment(seg) {
    if (!seg || !seg.src) return null;
    const cues = normalizeCues(seg.cues);
    const page = String(seg.page || (cues[0] && cues[0].page) || "");
    return {
      src: String(seg.src),
      page,
      cues: cues.length ? cues : (page ? [{ t: 0, page }] : []),
    };
  }

  /**
   * 에피소드 오디오 → 언어별 { title, body, end }.
   * 신규: audio.ko / audio.en 에 title·body·end.
   * 레거시: audio.src(+cues) 또는 audio.en.src → body 한 파일로 취급.
   * @param {any} audio
   * @param {"ko"|"en"} lang
   * @returns {{ title: any, body: any, end: any }|null}
   */
  function pickLangPack(audio, lang) {
    if (!audio) return null;
    const code = lang === "en" ? "en" : "ko";
    const nested = audio[code];
    if (nested && (nested.title || nested.body || nested.end)) {
      return {
        title: normalizeSegment(nested.title),
        body: normalizeSegment(nested.body),
        end: normalizeSegment(nested.end),
      };
    }
    if (audio.title || audio.body || audio.end) {
      if (code === "en") {
        return {
          title: normalizeSegment(audio.title && audio.title.en ? audio.title.en : audio.titleEn),
          body: normalizeSegment(audio.body && audio.body.en ? audio.body.en : audio.bodyEn),
          end: normalizeSegment(audio.end && audio.end.en ? audio.end.en : audio.endEn),
        };
      }
      return {
        title: normalizeSegment(audio.title),
        body: normalizeSegment(audio.body),
        end: normalizeSegment(audio.end),
      };
    }
    if (code === "en") {
      if (audio.en && audio.en.src) {
        return { title: null, body: normalizeSegment(audio.en), end: null };
      }
      return null;
    }
    if (audio.src) {
      return { title: null, body: normalizeSegment(audio), end: null };
    }
    return null;
  }

  /** @deprecated use pickLangPack; kept for callers expecting a single track */
  function pickTrack(audio, lang) {
    const pack = pickLangPack(audio, lang);
    if (!pack) return null;
    return pack.body || pack.title || pack.end || null;
  }

  function packHasSrc(pack) {
    if (!pack) return false;
    return !!(
      (pack.title && pack.title.src) ||
      (pack.body && pack.body.src) ||
      (pack.end && pack.end.src)
    );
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
    let pack = pickLangPack(opts.audio, lang);

    /** @type {"title"|"body"|"end"|""} */
    let activeKind = "";
    let cues = [];
    let src = "";

    /** @type {HTMLAudioElement|null} */
    let audio = null;
    let available = false;
    let missing = !packHasSrc(pack);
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

    function segmentForPage(pageId) {
      if (!pack || !pageId) return null;
      for (let i = 0; i < KINDS.length; i++) {
        const kind = KINDS[i];
        const seg = pack[kind];
        if (!seg) continue;
        if (seg.page === pageId) return kind;
        if (seg.cues.some((c) => c.page === pageId)) return kind;
      }
      return null;
    }

    function firstPageOf(kind) {
      const seg = pack && pack[kind];
      if (!seg) return "";
      if (seg.cues.length) return seg.cues[0].page;
      return seg.page || "";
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

    function bindAudioEl(el) {
      el.addEventListener("loadeddata", onLoaded);
      el.addEventListener("canplay", onLoaded);
      el.addEventListener("error", onError);
      el.addEventListener("timeupdate", onTimeUpdate);
      el.addEventListener("ended", onEnded);
    }

    function unbindAudioEl(el) {
      el.removeEventListener("timeupdate", onTimeUpdate);
      el.removeEventListener("ended", onEnded);
      el.removeEventListener("loadeddata", onLoaded);
      el.removeEventListener("canplay", onLoaded);
      el.removeEventListener("error", onError);
    }

    function tearDownAudio() {
      if (!audio) return;
      audio.pause();
      unbindAudioEl(audio);
      audio.removeAttribute("src");
      try { audio.load(); } catch (_) { /* ignore */ }
      audio = null;
    }

    function onLoaded() {
      if (destroyed || !audio) return;
      missing = false;
      emitAvailability(true);
      /* 세그먼트 교체 직후 available 전에 play가 스킵된 경우 여기서 이어 재생 */
      if (prefs.enabled) playIfEnabled();
    }

    function onError() {
      if (destroyed) return;
      missing = true;
      prefs.enabled = false;
      savePrefs(prefs);
      pause();
      emitAvailability(false, "missing");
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

    function requestPage(pageId) {
      if (!pageId) return false;
      lastCuePage = pageId;
      if (typeof opts.onPageCue === "function") {
        return opts.onPageCue(pageId) !== false;
      }
      return true;
    }

    function onEnded() {
      if (destroyed || !prefs.enabled) {
        prefs.enabled = false;
        savePrefs(prefs);
        syncUi();
        return;
      }
      if (activeKind === "title") {
        /* 본문이 있을 때만 이어서 넘김. 없으면 타이틀에서 정지(끝은 끝 쪽에서 재생). */
        const next = firstPageOf("body");
        if (next) {
          requestPage(next);
          syncToPage(next);
          return;
        }
      } else if (activeKind === "body") {
        const next = firstPageOf("end");
        if (next) {
          requestPage(next);
          syncToPage(next);
          return;
        }
      }
      prefs.enabled = false;
      savePrefs(prefs);
      syncUi();
    }

    /**
     * 같은 Audio 요소를 재사용(구간마다 new Audio 하면 iOS 등에서 제스처 끊김).
     * @param {"title"|"body"|"end"} kind
     */
    function loadSegment(kind) {
      const seg = pack && pack[kind];
      if (!seg || !seg.src) {
        activeKind = "";
        cues = [];
        src = "";
        tearDownAudio();
        missing = true;
        emitAvailability(false, "none");
        return false;
      }
      const nextSrc = resolveSrc(opts.bookBase, seg.src);
      if (activeKind === kind && audio && src === nextSrc) {
        cues = seg.cues;
        return true;
      }
      activeKind = kind;
      cues = seg.cues;
      src = nextSrc;
      missing = !src;
      available = false;
      if (!src) {
        emitAvailability(false, "none");
        return false;
      }
      if (!audio) {
        audio = new Audio();
        audio.preload = "auto";
        bindAudioEl(audio);
      } else {
        audio.pause();
      }
      audio.playbackRate = prefs.rate;
      if (audio.src !== nextSrc) {
        audio.src = nextSrc;
        try { audio.load(); } catch (_) { /* ignore */ }
      }
      return true;
    }

    function ensureAudio() {
      if (destroyed) return null;
      if (audio) return audio;
      const kind = activeKind || segmentForPage(pendingPage) || (pack && pack.body ? "body" : pack && pack.title ? "title" : pack && pack.end ? "end" : "");
      if (!kind) return null;
      loadSegment(kind);
      return audio;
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
      /* available 전이라도 src만 있으면 play 시도(로드되면 이어짐). 제스처 유지용 */
      if (!el || !prefs.enabled || missing || !src) return;
      el.playbackRate = prefs.rate;
      const p = el.play();
      if (p && typeof p.then === "function") {
        p.then(() => {
          if (!destroyed) {
            missing = false;
            emitAvailability(true);
          }
        }).catch(() => { /* ignore autoplay / abort */ });
      }
    }

    function pause() {
      if (audio) audio.pause();
    }

    /**
     * Manual page change → load the right segment (title/body/end) and seek.
     * @param {string} pageId
     */
    function syncToPage(pageId) {
      lastCuePage = pageId || "";
      pendingPage = pageId || "";
      if (!pageId || !pack) return;

      const kind = segmentForPage(pageId);
      if (!kind) {
        pause();
        syncUi();
        return;
      }

      if (!loadSegment(kind)) {
        pause();
        syncUi();
        return;
      }

      const el = audio;
      if (!el) return;
      const t = cueTimeForPage(pageId);
      const seekTo = t == null ? 0 : t;
      suppressCue = true;
      const apply = () => {
        try {
          el.currentTime = seekTo;
        } catch (_) { /* ignore */ }
        window.setTimeout(() => { suppressCue = false; }, 180);
        if (prefs.enabled) playIfEnabled();
      };
      if (el.readyState >= 1) apply();
      else el.addEventListener("loadedmetadata", apply, { once: true });
    }

    /**
     * @param {"ko"|"en"} nextLang
     * @param {string} [pageId]
     */
    function setLang(nextLang, pageId) {
      const code = nextLang === "en" ? "en" : "ko";
      if (code === lang && audio && pageId) {
        syncToPage(pageId);
        return;
      }
      const wasEnabled = prefs.enabled;
      lang = code;
      pack = pickLangPack(opts.audio, lang);
      tearDownAudio();
      activeKind = "";
      cues = [];
      src = "";
      available = false;
      missing = !packHasSrc(pack);
      lastCuePage = "";
      if (pageId) pendingPage = pageId;

      if (!packHasSrc(pack)) {
        prefs.enabled = false;
        savePrefs(prefs);
        emitAvailability(false, "none");
        syncUi();
        return;
      }

      if (wasEnabled) {
        prefs.enabled = true;
        savePrefs(prefs);
      }
      if (pendingPage) syncToPage(pendingPage);
      else {
        ensureAudio();
        syncUi();
      }
    }

    function setEnabled(on) {
      prefs.enabled = !!on;
      savePrefs(prefs);
      if (prefs.enabled) {
        if (!packHasSrc(pack)) {
          emitAvailability(false, "none");
          prefs.enabled = false;
          savePrefs(prefs);
          syncUi();
          return false;
        }
        if (pendingPage) syncToPage(pendingPage);
        else {
          ensureAudio();
          if (missing || !src) {
            emitAvailability(false, "missing");
            prefs.enabled = false;
            savePrefs(prefs);
            syncUi();
            return false;
          }
          playIfEnabled();
        }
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
      const any = packHasSrc(pack);
      root.classList.toggle("is-on", prefs.enabled);
      root.classList.toggle("is-missing", missing || (!available && !!src));
      root.classList.toggle("is-unavailable", !any);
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
        toggle.disabled = !any;
      }
      if (rateBtn) {
        rateBtn.textContent = `${prefs.rate}×`;
        rateBtn.disabled = !any;
        rateBtn.setAttribute(
          "aria-label",
          lang === "en" ? `Playback speed ${prefs.rate}x` : `재생 속도 ${prefs.rate}배`
        );
      }
      if (hint) {
        if (available && src) hint.textContent = "";
        else if (lang === "en") hint.textContent = "Narration coming soon";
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

      if (packHasSrc(pack)) {
        /* 메타만 미리 잡지 않고, syncToPage / 재생 시 세그먼트 로드 */
        emitAvailability(false, "pending");
      } else {
        emitAvailability(false, "none");
      }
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
      getActiveKind: () => activeKind,
      setLang,
      pickTrack,
      pickLangPack,
      mountControls,
      syncToPage,
      setEnabled,
      toggleEnabled,
      setRate,
      cycleRate,
      getPrefs: () => ({ ...prefs }),
      unlock,
      pause,
      playIfEnabled,
      destroy,
      pageForTime,
      cueTimeForPage,
      segmentForPage,
    };
  }

  window.ToriNarration = { create, pickTrack, pickLangPack, RATES, STORAGE_KEY };
})();
