(() => {
  const CHAR_POS_KEY = "tori-cover-char-pos-v1";
  const CHAR_DEFAULTS = {
    banguli: { left: 8, top: 50 },
    tori: { left: 42, top: 42 },
    yoni: { left: 52, top: 72 },
  };

  function loadCharPositions() {
    try {
      const raw = localStorage.getItem(CHAR_POS_KEY);
      if (!raw) return { ...CHAR_DEFAULTS };
      return { ...CHAR_DEFAULTS, ...JSON.parse(raw) };
    } catch (_) {
      return { ...CHAR_DEFAULTS };
    }
  }

  function saveCharPositions(map) {
    try {
      localStorage.setItem(CHAR_POS_KEY, JSON.stringify(map));
    } catch (_) { /* private mode 등 */ }
  }

  /** 동화용 짧은 효과음 (외부 파일 없이 Web Audio) */
  function createSfx() {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    const noop = {
      unlock() {},
      pick() {},
      drop() {},
      startDrag() {},
      stopDrag() {},
      bgWhoosh() {},
      bgConfirm() {},
      bgCancel() {},
    };
    if (!AudioCtx) return noop;

    let ctx = null;
    let master = null;
    let dragTimer = null;
    let dragChar = null;

    function ensure() {
      if (!ctx) {
        ctx = new AudioCtx();
        master = ctx.createGain();
        master.gain.value = 0.55;
        master.connect(ctx.destination);
      }
      if (ctx.state === "suspended") ctx.resume();
      return ctx;
    }

    function envGain(t0, peak, attack, hold, release) {
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(Math.max(peak, 0.0002), t0 + attack);
      g.gain.exponentialRampToValueAtTime(Math.max(peak * 0.7, 0.0002), t0 + attack + hold);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + attack + hold + release);
      return g;
    }

    function tone(freq, dur, type, peak, when) {
      const t0 = when != null ? when : ctx.currentTime;
      const osc = ctx.createOscillator();
      const g = envGain(t0, peak, 0.01, Math.max(dur * 0.25, 0.02), Math.max(dur * 0.7, 0.05));
      osc.type = type;
      osc.frequency.setValueAtTime(freq, t0);
      osc.connect(g);
      g.connect(master);
      osc.start(t0);
      osc.stop(t0 + dur + 0.05);
    }

    function slideTone(f0, f1, dur, type, peak, when) {
      const t0 = when != null ? when : ctx.currentTime;
      const osc = ctx.createOscillator();
      const g = envGain(t0, peak, 0.015, dur * 0.35, dur * 0.55);
      osc.type = type;
      osc.frequency.setValueAtTime(f0, t0);
      osc.frequency.exponentialRampToValueAtTime(Math.max(f1, 40), t0 + dur);
      osc.connect(g);
      g.connect(master);
      osc.start(t0);
      osc.stop(t0 + dur + 0.05);
    }

    function softNoise(dur, peak, when, filterFreq, q) {
      const t0 = when != null ? when : ctx.currentTime;
      const n = Math.max(1, Math.floor(ctx.sampleRate * dur));
      const buf = ctx.createBuffer(1, n, ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < n; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / n);
      const src = ctx.createBufferSource();
      src.buffer = buf;
      const filter = ctx.createBiquadFilter();
      filter.type = "bandpass";
      filter.frequency.value = filterFreq;
      filter.Q.value = q != null ? q : 0.8;
      const g = envGain(t0, peak, 0.005, dur * 0.2, dur * 0.75);
      src.connect(filter);
      filter.connect(g);
      g.connect(master);
      src.start(t0);
      src.stop(t0 + dur + 0.02);
    }

    /* —— 캐릭터별: 집기 / 끌기 / 놓기 —— */
    function playPick(charKey) {
      ensure();
      const t0 = ctx.currentTime;
      if (charKey === "banguli") {
        // 방울이: 반짝·꽃 (고음 팅)
        tone(1480, 0.055, "sine", 0.17, t0);
        tone(2220, 0.045, "triangle", 0.09, t0 + 0.02);
        softNoise(0.04, 0.04, t0, 2400, 1.2);
      } else if (charKey === "tori") {
        // 토리: 도토리 집기 (중저 톡)
        softNoise(0.045, 0.07, t0, 700, 0.7);
        tone(290, 0.08, "triangle", 0.16, t0);
        tone(190, 0.07, "sine", 0.08, t0 + 0.025);
      } else {
        // 요니: 미끄러지며 들림
        softNoise(0.08, 0.05, t0, 1100, 0.6);
        slideTone(340, 520, 0.11, "sine", 0.12, t0);
      }
    }

    function playDrop(charKey) {
      ensure();
      const t0 = ctx.currentTime;
      if (charKey === "banguli") {
        tone(980, 0.06, "sine", 0.12, t0);
        tone(620, 0.08, "triangle", 0.08, t0 + 0.03);
        softNoise(0.05, 0.03, t0, 1800, 1);
      } else if (charKey === "tori") {
        softNoise(0.07, 0.08, t0, 450, 0.55);
        tone(160, 0.11, "sine", 0.18, t0);
        tone(110, 0.1, "triangle", 0.09, t0 + 0.03);
      } else {
        softNoise(0.14, 0.055, t0, 800, 0.5);
        slideTone(420, 180, 0.16, "sine", 0.11, t0);
      }
    }

    function tickBanguli() {
      // 가벼운 종/꽃잎
      const t0 = ctx.currentTime;
      tone(1560, 0.045, "sine", 0.055, t0);
      tone(2340, 0.035, "triangle", 0.03, t0 + 0.018);
      softNoise(0.03, 0.015, t0, 2600, 1.4);
    }

    function tickTori() {
      // 묵직한 도토리 굴러감
      const t0 = ctx.currentTime;
      softNoise(0.05, 0.035, t0, 380, 0.6);
      tone(185, 0.08, "triangle", 0.055, t0);
      tone(140, 0.07, "sine", 0.03, t0 + 0.035);
    }

    function tickYoni() {
      // 축축한 꿈틀
      const t0 = ctx.currentTime;
      softNoise(0.11, 0.03, t0, 950, 0.55);
      slideTone(300, 170, 0.14, "sine", 0.045, t0);
    }

    function dragTick() {
      if (!dragChar) return;
      if (dragChar === "banguli") tickBanguli();
      else if (dragChar === "tori") tickTori();
      else tickYoni();
    }

    /* —— 배경 스와이프 —— */
    function playBgWhoosh() {
      ensure();
      const t0 = ctx.currentTime;
      softNoise(0.11, 0.07, t0, 900, 0.55);
      softNoise(0.09, 0.035, t0 + 0.02, 1600, 0.7);
      slideTone(420, 280, 0.1, "sine", 0.04, t0);
    }

    function playBgConfirm(bgId) {
      ensure();
      const t0 = ctx.currentTime;
      if (bgId === "sunset") {
        // 노을: 따뜻한 하강
        tone(520, 0.08, "sine", 0.1, t0);
        tone(360, 0.12, "triangle", 0.08, t0 + 0.05);
        softNoise(0.08, 0.03, t0, 700, 0.6);
      } else if (bgId === "forest") {
        // 가을 숲: 바스락 + 톡
        softNoise(0.12, 0.08, t0, 1400, 0.9);
        softNoise(0.08, 0.04, t0 + 0.04, 600, 0.5);
        tone(240, 0.07, "triangle", 0.09, t0 + 0.05);
      } else {
        // 낮 꽃밭: 밝은 2음
        softNoise(0.06, 0.035, t0, 2000, 1.1);
        tone(620, 0.06, "sine", 0.1, t0);
        tone(930, 0.07, "triangle", 0.08, t0 + 0.05);
      }
    }

    function playBgCancel() {
      ensure();
      const t0 = ctx.currentTime;
      tone(300, 0.06, "sine", 0.05, t0);
      tone(220, 0.08, "triangle", 0.035, t0 + 0.03);
    }

    return {
      unlock() { ensure(); },
      pick(charKey) { playPick(charKey); },
      drop(charKey) { playDrop(charKey); },
      startDrag(charKey) {
        ensure();
        dragChar = charKey;
        if (dragTimer) clearInterval(dragTimer);
        const interval = charKey === "banguli" ? 200 : charKey === "tori" ? 280 : 320;
        dragTick();
        dragTimer = setInterval(dragTick, interval);
      },
      stopDrag() {
        if (dragTimer) {
          clearInterval(dragTimer);
          dragTimer = null;
        }
        dragChar = null;
      },
      bgWhoosh() { playBgWhoosh(); },
      bgConfirm(bgId) { playBgConfirm(bgId); },
      bgCancel() { playBgCancel(); },
    };
  }

  function setupCharDrag(sfx) {
    const phone = document.getElementById("cover");
    if (!phone || !sfx) return;

    const chars = [
      document.getElementById("charBanguli"),
      document.getElementById("charTori"),
      document.getElementById("charYoni"),
    ].filter(Boolean);

    const positions = loadCharPositions();
    chars.forEach((el) => {
      const key = el.dataset.char;
      const pos = positions[key] || CHAR_DEFAULTS[key];
      if (pos) {
        el.style.left = `${pos.left}%`;
        el.style.top = `${pos.top}%`;
      }
    });

    let active = null;
    let startX = 0;
    let startY = 0;
    let originLeftPct = 0;
    let originTopPct = 0;

    function point(e) {
      if (e.touches && e.touches[0]) return { x: e.touches[0].clientX, y: e.touches[0].clientY };
      if (e.changedTouches && e.changedTouches[0]) {
        return { x: e.changedTouches[0].clientX, y: e.changedTouches[0].clientY };
      }
      return { x: e.clientX, y: e.clientY };
    }

    function onStart(e) {
      const el = e.currentTarget;
      const p = point(e);
      const rect = phone.getBoundingClientRect();
      active = el;
      startX = p.x;
      startY = p.y;
      if (el.style.left) originLeftPct = parseFloat(el.style.left);
      else originLeftPct = (el.offsetLeft / rect.width) * 100;
      if (el.style.top) originTopPct = parseFloat(el.style.top);
      else originTopPct = (el.offsetTop / rect.height) * 100;

      el.classList.add("dragging");
      if (el.setPointerCapture && e.pointerId != null) {
        try { el.setPointerCapture(e.pointerId); } catch (_) { /* ignore */ }
      }
      sfx.unlock();
      sfx.pick(el.dataset.char);
      sfx.startDrag(el.dataset.char);
      e.preventDefault();
    }

    function onMove(e) {
      if (!active) return;
      const p = point(e);
      const rect = phone.getBoundingClientRect();
      if (rect.width < 1 || rect.height < 1) return;
      const dxPct = ((p.x - startX) / rect.width) * 100;
      const dyPct = ((p.y - startY) / rect.height) * 100;
      let left = originLeftPct + dxPct;
      let top = originTopPct + dyPct;
      left = Math.min(85, Math.max(-15, left));
      top = Math.min(88, Math.max(5, top));
      active.style.left = `${left}%`;
      active.style.top = `${top}%`;
      e.preventDefault();
    }

    function onEnd() {
      if (!active) return;
      const key = active.dataset.char;
      positions[key] = {
        left: parseFloat(active.style.left),
        top: parseFloat(active.style.top),
      };
      saveCharPositions(positions);
      sfx.stopDrag();
      sfx.drop(key);
      active.classList.remove("dragging");
      active = null;
    }

    chars.forEach((el) => {
      el.addEventListener("pointerdown", onStart);
    });
    window.addEventListener("pointermove", onMove, { passive: false });
    window.addEventListener("pointerup", onEnd);
    window.addEventListener("pointercancel", onEnd);
  }

  const BG_KEY = "tori-cover-bg-v1";
  function resolveAssetUrl(file) {
    const scripts = document.getElementsByTagName("script");
    for (let i = scripts.length - 1; i >= 0; i--) {
      const src = scripts[i].src || "";
      if (/main\.js(\?|$)/.test(src)) {
        return src.replace(/main\.js(\?.*)?$/, "assets/" + file.replace(/^\.\//, ""));
      }
    }
    return "./assets/" + file.replace(/^\.\/assets\//, "").replace(/^\.\//, "");
  }

  const BACKGROUNDS = [
    { id: "meadow", src: resolveAssetUrl("cover_bg_only.jpg") },
    { id: "sunset", src: resolveAssetUrl("cover_bg_sunset.jpg") },
    { id: "forest", src: resolveAssetUrl("cover_bg_forest.jpg") + "?v=ginkgo1" },
  ];

  function setupBgSwipe(sfx) {
    const wrap = document.getElementById("bgWrap");
    const bgA = document.getElementById("bgA");
    const bgB = document.getElementById("bgB");
    if (!wrap || !bgA || !bgB) return;

    let index = 0;
    try {
      const saved = localStorage.getItem(BG_KEY);
      const found = BACKGROUNDS.findIndex((b) => b.id === saved);
      if (found >= 0) index = found;
    } catch (_) { /* ignore */ }

    let activeIsA = true;
    let startX = 0;
    let startY = 0;
    let tracking = false;
    let hintTimer = null;

    function showHintBriefly() {
      wrap.classList.remove("is-hint-hidden");
      if (hintTimer) clearTimeout(hintTimer);
      hintTimer = setTimeout(() => wrap.classList.add("is-hint-hidden"), 2800);
    }

    function applyBg(i, animate) {
      index = ((i % BACKGROUNDS.length) + BACKGROUNDS.length) % BACKGROUNDS.length;
      const next = BACKGROUNDS[index];
      const incoming = activeIsA ? bgB : bgA;
      const outgoing = activeIsA ? bgA : bgB;

      if (!animate) {
        bgA.src = next.src;
        bgA.classList.add("is-active");
        bgB.classList.remove("is-active");
        activeIsA = true;
      } else {
        incoming.src = next.src;
        // force reflow so transition runs
        void incoming.offsetWidth;
        incoming.classList.add("is-active");
        outgoing.classList.remove("is-active");
        activeIsA = !activeIsA;
      }

      wrap.dataset.bg = next.id;
      try { localStorage.setItem(BG_KEY, next.id); } catch (_) { /* ignore */ }
    }

    applyBg(index, false);
    showHintBriefly();

    function point(e) {
      if (e.touches && e.touches[0]) return { x: e.touches[0].clientX, y: e.touches[0].clientY };
      return { x: e.clientX, y: e.clientY };
    }

    wrap.addEventListener("pointerdown", (e) => {
      // 캐릭터 위에서는 배경 스와이프 시작하지 않음
      if (e.target.closest && e.target.closest(".char")) return;
      tracking = true;
      const p = point(e);
      startX = p.x;
      startY = p.y;
      if (sfx) sfx.unlock();
      try { wrap.setPointerCapture(e.pointerId); } catch (_) { /* ignore */ }
    });

    wrap.addEventListener("pointerup", (e) => {
      if (!tracking) return;
      tracking = false;
      const p = point(e);
      const dx = p.x - startX;
      const dy = p.y - startY;
      if (Math.abs(dx) < 42 || Math.abs(dx) < Math.abs(dy) * 1.15) {
        if (Math.abs(dx) > 18 && sfx) sfx.bgCancel();
        return;
      }
      const nextIndex = index + (dx < 0 ? 1 : -1);
      applyBg(nextIndex, true);
      if (sfx) {
        sfx.bgWhoosh();
        sfx.bgConfirm(BACKGROUNDS[index].id);
      }
      showHintBriefly();
    });

    wrap.addEventListener("pointercancel", () => { tracking = false; });
  }

  /** 모바일에서 dvh/CSS 변수 붕괴 시 프레임이 0이 되는 것 방지 */
  function ensurePhoneFrame() {
    const phone = document.getElementById("cover");
    if (!phone) return;

    const apply = () => {
      const r = phone.getBoundingClientRect();
      if (r.width >= 80 && r.height >= 120) return;
      const vv = window.visualViewport;
      const vw = (vv && vv.width) || window.innerWidth || document.documentElement.clientWidth || 360;
      const vh = (vv && vv.height) || window.innerHeight || document.documentElement.clientHeight || 640;
      const w = Math.min(vw, (vh * 9) / 16);
      const h = Math.min(vh, (vw * 16) / 9);
      phone.style.width = `${Math.max(w, 1)}px`;
      phone.style.height = `${Math.max(h, 1)}px`;
    };

    apply();
    requestAnimationFrame(apply);
    window.addEventListener("resize", apply);
    window.addEventListener("orientationchange", () => setTimeout(apply, 50));
    if (window.visualViewport) {
      window.visualViewport.addEventListener("resize", apply);
      window.visualViewport.addEventListener("scroll", apply);
    }
  }

  function resolveTitleAssetBase() {
    const scripts = document.getElementsByTagName("script");
    for (let i = scripts.length - 1; i >= 0; i--) {
      const src = scripts[i].src || "";
      if (/main\.js(\?|$)/.test(src)) {
        return src.replace(/main\.js(\?.*)?$/, "title/assets/");
      }
    }
    return "./title/assets/";
  }

  function init() {
    ensurePhoneFrame();
    try {
      if (window.ToriTitleAnim) {
        ToriTitleAnim.mount("#titleMount", { assetBase: resolveTitleAssetBase() });
      } else {
        console.error("ToriTitleAnim module missing");
      }
    } catch (err) {
      console.error("title mount failed", err);
    }
    const sfx = createSfx();
    setupBgSwipe(sfx);
    setupCharDrag(sfx);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
