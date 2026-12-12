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
      unlock() { return Promise.resolve(); },
      pick() {},
      drop() {},
      startDrag() {},
      stopDrag() {},
      bgWhoosh() {},
      bgConfirm() {},
      bgCancel() {},
      rooster() {},
      owl() {},
      autumnWind() {},
      birdSong() {},
      uiTap() {},
    };
    if (!AudioCtx) return noop;

    let ctx = null;
    let master = null;
    let dragTimer = null;
    let dragChar = null;
    let unlockPromise = null;
    let htmlSilent = null;
    let htmlUnlocked = false;
    // 아주 짧은 무음 WAV — iOS 무음스위치에서도 WebAudio 출력을 열어 줌
    const SILENT_WAV =
      "data:audio/wav;base64,UklGRigAAABXQVZFZm10IBAAAAABAAEAESsAACJWAAACABAAZGF0YQQAAAAAAA==";

    function ensureCtx() {
      if (ctx && ctx.state === "closed") {
        ctx = null;
        master = null;
      }
      if (!ctx) {
        try {
          ctx = new AudioCtx();
        } catch (_) {
          return null;
        }
        master = ctx.createGain();
        master.gain.value = 0.7;
        master.connect(ctx.destination);
      }
      return ctx;
    }

    function ensureHtmlSilent() {
      if (htmlSilent) return htmlSilent;
      try {
        const a = new Audio();
        a.src = SILENT_WAV;
        a.preload = "auto";
        a.loop = true;
        a.volume = 0.01;
        a.setAttribute("playsinline", "");
        a.setAttribute("webkit-playsinline", "");
        a.setAttribute("x-webkit-airplay", "deny");
        htmlSilent = a;
      } catch (_) {
        htmlSilent = null;
      }
      return htmlSilent;
    }

    /** 제스처 스택 안에서 동기 호출 — iOS는 then() 안 프라임이 무효인 경우가 많음 */
    function kickOutput() {
      if (!ctx) return;
      try {
        const buf = ctx.createBuffer(1, 1, 22050);
        const src = ctx.createBufferSource();
        src.buffer = buf;
        src.connect(ctx.destination);
        src.start(0);
      } catch (_) { /* ignore */ }
      try {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        g.gain.value = 0.0001;
        osc.connect(g);
        g.connect(ctx.destination);
        osc.start(0);
        osc.stop(0.02);
      } catch (_) { /* ignore */ }
    }

    function unlockHtmlAudio() {
      const a = ensureHtmlSilent();
      if (!a) return;
      try {
        const p = a.play();
        if (p && typeof p.then === "function") {
          p.then(() => { htmlUnlocked = true; }).catch(() => { /* ignore */ });
        } else {
          htmlUnlocked = true;
        }
      } catch (_) { /* ignore */ }
    }

    function unlock() {
      if (!ensureCtx()) return Promise.resolve();

      // 1) 제스처 안 동기 resume + 킥 (가장 중요)
      try { void ctx.resume(); } catch (_) { /* ignore */ }
      kickOutput();
      unlockHtmlAudio();

      if (ctx.state === "running") return Promise.resolve();

      const resumeResult = ctx.resume();
      if (!unlockPromise) {
        unlockPromise = Promise.resolve(resumeResult)
          .then(() => {
            kickOutput();
            unlockHtmlAudio();
          })
          .catch(() => { /* ignore */ })
          .then(() => {
            unlockPromise = null;
          });
      }
      return unlockPromise || Promise.resolve();
    }

    /** resume 직후·제스처 안이면 바로 재생, 아니면 resume 후 재생 */
    function whenReady(fn) {
      if (!ensureCtx()) return;
      try { void ctx.resume(); } catch (_) { /* ignore */ }
      kickOutput();
      unlockHtmlAudio();
      if (ctx.state === "running") {
        try { fn(); } catch (_) { /* ignore */ }
        return;
      }
      unlock().then(() => {
        if (ctx && ctx.state === "running") {
          try { fn(); } catch (_) { /* ignore */ }
        }
      });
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
      whenReady(() => {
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
        } else if (charKey === "sun") {
          // 햇님: 따뜻한 반짝
          tone(880, 0.06, "sine", 0.12, t0);
          tone(1320, 0.05, "triangle", 0.08, t0 + 0.02);
          softNoise(0.035, 0.03, t0, 2200, 1.1);
        } else if (charKey === "moon") {
          // 달님: 차가운 반짝
          tone(660, 0.07, "sine", 0.11, t0);
          tone(990, 0.06, "triangle", 0.07, t0 + 0.025);
          softNoise(0.04, 0.025, t0, 1800, 0.9);
        } else if (charKey === "ginkgo") {
          // 은행잎: 바스락
          softNoise(0.07, 0.06, t0, 1600, 1.1);
          softNoise(0.05, 0.03, t0 + 0.02, 900, 0.7);
          tone(480, 0.05, "triangle", 0.05, t0);
        } else {
          // 요니: 미끄러지며 들림
          softNoise(0.08, 0.05, t0, 1100, 0.6);
          slideTone(340, 520, 0.11, "sine", 0.12, t0);
        }
      });
    }

    function playDrop(charKey) {
      whenReady(() => {
        const t0 = ctx.currentTime;
        if (charKey === "banguli") {
          tone(980, 0.06, "sine", 0.12, t0);
          tone(620, 0.08, "triangle", 0.08, t0 + 0.03);
          softNoise(0.05, 0.03, t0, 1800, 1);
        } else if (charKey === "tori") {
          softNoise(0.07, 0.08, t0, 450, 0.55);
          tone(160, 0.11, "sine", 0.18, t0);
          tone(110, 0.1, "triangle", 0.09, t0 + 0.03);
        } else if (charKey === "sun") {
          tone(1180, 0.05, "sine", 0.1, t0);
          tone(740, 0.07, "triangle", 0.07, t0 + 0.025);
          softNoise(0.04, 0.025, t0, 2000, 1);
        } else if (charKey === "moon") {
          tone(780, 0.06, "sine", 0.09, t0);
          tone(520, 0.08, "triangle", 0.06, t0 + 0.03);
          softNoise(0.045, 0.02, t0, 1600, 0.85);
        } else if (charKey === "ginkgo") {
          softNoise(0.1, 0.07, t0, 1300, 0.95);
          softNoise(0.06, 0.035, t0 + 0.03, 700, 0.6);
          tone(320, 0.07, "triangle", 0.06, t0 + 0.02);
        } else {
          softNoise(0.14, 0.055, t0, 800, 0.5);
          slideTone(420, 180, 0.16, "sine", 0.11, t0);
        }
      });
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

    function tickSun() {
      const t0 = ctx.currentTime;
      tone(1040, 0.03, "sine", 0.035, t0);
      softNoise(0.025, 0.012, t0, 2800, 1.3);
    }

    function tickMoon() {
      const t0 = ctx.currentTime;
      tone(720, 0.035, "sine", 0.03, t0);
      softNoise(0.03, 0.012, t0, 2000, 1.1);
    }

    function tickGinkgo() {
      const t0 = ctx.currentTime;
      softNoise(0.05, 0.028, t0, 1500, 1);
      softNoise(0.035, 0.015, t0 + 0.02, 800, 0.7);
    }

    function dragTick() {
      if (!dragChar || !ctx || ctx.state !== "running") return;
      if (dragChar === "banguli") tickBanguli();
      else if (dragChar === "tori") tickTori();
      else if (dragChar === "sun") tickSun();
      else if (dragChar === "moon") tickMoon();
      else if (dragChar === "ginkgo") tickGinkgo();
      else tickYoni();
    }

    /* —— 배경 스와이프 —— */
    function playBgWhoosh() {
      whenReady(() => {
        const t0 = ctx.currentTime;
        softNoise(0.11, 0.07, t0, 900, 0.55);
        softNoise(0.09, 0.035, t0 + 0.02, 1600, 0.7);
        slideTone(420, 280, 0.1, "sine", 0.04, t0);
      });
    }

    function playBgConfirm(bgId) {
      whenReady(() => {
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
        } else if (bgId === "forest-night") {
          // 가을 밤: 바스락 + 낮은 밤톤
          softNoise(0.11, 0.07, t0, 1100, 0.85);
          softNoise(0.07, 0.035, t0 + 0.045, 500, 0.45);
          tone(200, 0.09, "triangle", 0.07, t0 + 0.05);
          tone(150, 0.1, "sine", 0.045, t0 + 0.09);
        } else {
          // 낮 꽃밭: 밝은 2음
          softNoise(0.06, 0.035, t0, 2000, 1.1);
          tone(620, 0.06, "sine", 0.1, t0);
          tone(930, 0.07, "triangle", 0.08, t0 + 0.05);
        }
      });
    }

    function playBgCancel() {
      whenReady(() => {
        const t0 = ctx.currentTime;
        tone(300, 0.06, "sine", 0.05, t0);
        tone(220, 0.08, "triangle", 0.035, t0 + 0.03);
      });
    }

    /** 밴드패스 목소리. freq/filter는 [시간, Hz] 점. */
    function voice(when, dur, peak, type, q, freqPts, filterPts) {
      const osc = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const g = ctx.createGain();
      osc.type = type;
      filter.type = "bandpass";
      filter.Q.setValueAtTime(q, when);
      osc.frequency.setValueAtTime(freqPts[0][1], when + freqPts[0][0]);
      for (let i = 1; i < freqPts.length; i++) {
        osc.frequency.linearRampToValueAtTime(freqPts[i][1], when + freqPts[i][0]);
      }
      filter.frequency.setValueAtTime(filterPts[0][1], when + filterPts[0][0]);
      for (let i = 1; i < filterPts.length; i++) {
        filter.frequency.linearRampToValueAtTime(filterPts[i][1], when + filterPts[i][0]);
      }
      g.gain.setValueAtTime(0.0001, when);
      g.gain.exponentialRampToValueAtTime(Math.max(peak, 0.0002), when + Math.min(0.04, dur * 0.12));
      g.gain.exponentialRampToValueAtTime(Math.max(peak * 0.72, 0.0002), when + dur * 0.62);
      g.gain.exponentialRampToValueAtTime(0.0001, when + dur);
      osc.connect(filter);
      filter.connect(g);
      g.connect(master);
      osc.start(when);
      osc.stop(when + dur + 0.03);
    }

    function playRooster() {
      whenReady(() => {
        const t0 = ctx.currentTime + 0.02;
        softNoise(0.05, 0.03, t0, 1600, 0.9);
        // cock-a-doodle-doo: 짧게 꺾였다 높이 올라 길게 내려옴
        voice(t0, 0.86, 0.13, "sawtooth", 5.2,
          [[0, 440], [0.08, 620], [0.16, 400], [0.36, 860], [0.5, 1080], [0.82, 640]],
          [[0, 980], [0.16, 1100], [0.36, 1500], [0.5, 1900], [0.82, 1200]]);
        voice(t0, 0.82, 0.045, "triangle", 2.2,
          [[0, 880], [0.08, 1240], [0.16, 800], [0.36, 1720], [0.5, 2160], [0.8, 1280]],
          [[0, 1800], [0.5, 2800], [0.8, 1600]]);
      });
    }

    function playOwl() {
      whenReady(() => {
        const t0 = ctx.currentTime + 0.02;
        function hoo(when, f0, dur, peak) {
          voice(when, dur, peak, "sine", 1.4,
            [[0, f0 * 1.12], [dur * 0.4, f0], [dur, f0 * 0.78]],
            [[0, 520], [dur, 380]]);
          softNoise(dur * 0.65, peak * 0.28, when + 0.02, 420, 0.55);
        }
        hoo(t0, 330, 0.36, 0.11);
        hoo(t0 + 0.48, 275, 0.42, 0.1);
      });
    }

    function playAutumnWind() {
      whenReady(() => {
        const t0 = ctx.currentTime;
        const dur = 1.15;
        const n = Math.max(1, Math.floor(ctx.sampleRate * dur));
        const buf = ctx.createBuffer(1, n, ctx.sampleRate);
        const data = buf.getChannelData(0);
        for (let i = 0; i < n; i++) {
          const u = i / n;
          const gust = Math.sin(Math.PI * u) * (0.65 + 0.35 * Math.sin(u * Math.PI * 3));
          data[i] = (Math.random() * 2 - 1) * gust;
        }
        const src = ctx.createBufferSource();
        src.buffer = buf;
        const filter = ctx.createBiquadFilter();
        filter.type = "bandpass";
        filter.Q.value = 0.65;
        filter.frequency.setValueAtTime(320, t0);
        filter.frequency.linearRampToValueAtTime(980, t0 + 0.42);
        filter.frequency.linearRampToValueAtTime(460, t0 + dur);
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.0001, t0);
        g.gain.exponentialRampToValueAtTime(0.1, t0 + 0.16);
        g.gain.exponentialRampToValueAtTime(0.055, t0 + 0.55);
        g.gain.exponentialRampToValueAtTime(0.08, t0 + 0.78);
        g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
        src.connect(filter);
        filter.connect(g);
        g.connect(master);
        src.start(t0);
        src.stop(t0 + dur + 0.02);
        softNoise(0.045, 0.03, t0 + 0.24, 1700, 1.15);
        softNoise(0.04, 0.022, t0 + 0.52, 1300, 0.9);
        softNoise(0.035, 0.018, t0 + 0.74, 1500, 1);
      });
    }

    function chirp(when, f0, f1, dur, peak) {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(f0, when);
      osc.frequency.exponentialRampToValueAtTime(Math.max(f1, 80), when + dur);
      g.gain.setValueAtTime(0.0001, when);
      g.gain.exponentialRampToValueAtTime(peak, when + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, when + dur);
      osc.connect(g);
      g.connect(master);
      osc.start(when);
      osc.stop(when + dur + 0.02);
      const over = ctx.createOscillator();
      const og = ctx.createGain();
      over.type = "sine";
      over.frequency.setValueAtTime(f0 * 2, when);
      over.frequency.exponentialRampToValueAtTime(Math.max(f1 * 2, 80), when + dur);
      og.gain.setValueAtTime(0.0001, when);
      og.gain.exponentialRampToValueAtTime(peak * 0.2, when + 0.012);
      og.gain.exponentialRampToValueAtTime(0.0001, when + dur);
      over.connect(og);
      og.connect(master);
      over.start(when);
      over.stop(when + dur + 0.02);
    }

    function playBirdSong() {
      whenReady(() => {
        const t0 = ctx.currentTime + 0.02;
        chirp(t0, 1980, 2740, 0.09, 0.085);
        chirp(t0 + 0.13, 2480, 1860, 0.08, 0.07);
        chirp(t0 + 0.26, 2200, 3180, 0.11, 0.085);
        chirp(t0 + 0.42, 2920, 2360, 0.08, 0.06);
        chirp(t0 + 0.55, 2600, 3520, 0.14, 0.075);
      });
    }

    return {
      unlock,
      pick(charKey) { playPick(charKey); },
      drop(charKey) { playDrop(charKey); },
      startDrag(charKey) {
        unlock();
        dragChar = charKey;
        if (dragTimer) clearInterval(dragTimer);
        const interval = charKey === "banguli" ? 200
          : charKey === "tori" ? 280
          : (charKey === "sun" || charKey === "moon") ? 240
          : charKey === "ginkgo" ? 260
          : 320;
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
      rooster() { playRooster(); },
      owl() { playOwl(); },
      autumnWind() { playAutumnWind(); },
      birdSong() { playBirdSong(); },
      uiTap() {
        // iOS 등 진동 API 없을 때 탭 인지용 아주 짧은 틱
        whenReady(() => {
          const t0 = ctx.currentTime;
          softNoise(0.028, 0.035, t0, 1100, 0.9);
          tone(240, 0.03, "triangle", 0.035, t0);
        });
      },
    };
  }

  function setupCharDrag(sfx, coach) {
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
      const left = parseFloat(active.style.left);
      const top = parseFloat(active.style.top);
      const moved =
        Math.abs(left - originLeftPct) > 1.2 || Math.abs(top - originTopPct) > 1.2;
      positions[key] = { left, top };
      saveCharPositions(positions);
      sfx.stopDrag();
      sfx.drop(key);
      active.classList.remove("dragging");
      active = null;
      if (moved && coach && coach.onCharMoved) coach.onCharMoved();
    }

    chars.forEach((el) => {
      el.addEventListener("pointerdown", onStart);
    });
    window.addEventListener("pointermove", onMove, { passive: false });
    window.addEventListener("pointerup", onEnd);
    window.addEventListener("pointercancel", onEnd);
  }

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

  const V = "m251";
  /* 계절=은행잎, 낮밤=햇님/달님. 스와이프 배경전환 없음 */
  const SEASONS = {
    meadow: {
      id: "meadow",
      daySky: resolveAssetUrl("layer_meadow_sky.jpg") + "?v=" + V,
      nightSky: resolveAssetUrl("layer_night_sky.jpg") + "?v=" + V,
      ground: resolveAssetUrl("layer_meadow_ground.png") + "?v=" + V,
      /* PC 가장자리 — 하늘/잔디 가장자리 샘플 */
      ambient: {
        day: { top: "#26cbfc", mid: "#4ec8a8", bot: "#7ab510", glow: "rgba(255,248,220,0.34)" },
        night: { top: "#082e7c", mid: "#0a3a58", bot: "#1e4018", glow: "rgba(120,160,255,0.22)" },
      },
    },
    forest: {
      id: "forest",
      daySky: resolveAssetUrl("layer_forest_sky.jpg") + "?v=" + V,
      nightSky: resolveAssetUrl("layer_forest_night_sky.jpg") + "?v=" + V,
      ground: resolveAssetUrl("layer_forest_ground.png") + "?v=" + V,
      ambient: {
        day: { top: "#fcbf83", mid: "#e0b45a", bot: "#9ead14", glow: "rgba(255,230,180,0.36)" },
        night: { top: "#082e7c", mid: "#1a3550", bot: "#2e3810", glow: "rgba(120,160,255,0.2)" },
      },
    },
  };

  function mixHex(a, b, t) {
    const parse = (hex) => {
      const h = String(hex || "").replace("#", "");
      return [
        parseInt(h.slice(0, 2), 16) || 0,
        parseInt(h.slice(2, 4), 16) || 0,
        parseInt(h.slice(4, 6), 16) || 0,
      ];
    };
    const A = parse(a);
    const B = parse(b);
    const u = Math.min(1, Math.max(0, t));
    return (
      "#" +
      A.map((v, i) => Math.round(v + (B[i] - v) * u).toString(16).padStart(2, "0")).join("")
    );
  }

  function mixRgba(a, b, t) {
    const parse = (s) => {
      const m = String(s || "").match(/rgba?\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)\s*(?:,\s*([\d.]+)\s*)?\)/i);
      if (!m) return [255, 255, 255, 0.3];
      return [Number(m[1]), Number(m[2]), Number(m[3]), m[4] == null ? 1 : Number(m[4])];
    };
    const A = parse(a);
    const B = parse(b);
    const u = Math.min(1, Math.max(0, t));
    const ch = A.map((v, i) => v + (B[i] - v) * u);
    return `rgba(${Math.round(ch[0])},${Math.round(ch[1])},${Math.round(ch[2])},${(Math.round(ch[3] * 1000) / 1000).toFixed(3)})`;
  }

  /** PC·패드 레터박스 톤을 표지 시즌·낮밤에 맞춤 */
  function applyStageAmbient(seasonId, nightAmt) {
    const cfg = SEASONS[seasonId] || SEASONS.meadow;
    const amb = cfg.ambient || SEASONS.meadow.ambient;
    const n = Math.min(1, Math.max(0, nightAmt));
    const root = document.documentElement;
    root.style.setProperty("--stage-ambient-top", mixHex(amb.day.top, amb.night.top, n));
    root.style.setProperty("--stage-ambient-mid", mixHex(amb.day.mid, amb.night.mid, n));
    root.style.setProperty("--stage-ambient-bot", mixHex(amb.day.bot, amb.night.bot, n));
    root.style.setProperty("--stage-ambient-glow", mixRgba(amb.day.glow, amb.night.glow, n));
    root.dataset.season = cfg.id;
    root.style.setProperty("--night", String(n));
  }

  function warmImage(url) {
    if (!url) return;
    const img = new Image();
    img.decoding = "async";
    img.src = url;
  }

  function scheduleIdle(fn, timeout) {
    if (typeof requestIdleCallback === "function") {
      requestIdleCallback(() => fn(), { timeout: timeout || 2500 });
      return;
    }
    setTimeout(fn, timeout || 1200);
  }

  /**
   * 세계 상태:
   * - night 0=낮(햇님 뜸) · 1=밤(달님 뜸) — 드래그 중 연속 보간
   * - season meadow=은행잎 걸림 · forest=잔디에 떨어짐
   */
  function setupWorldState(sfx, coach) {
    const wrap = document.getElementById("bgWrap");
    const phone = document.getElementById("cover");
    const bgDay = document.getElementById("bgA");
    const bgNight = document.getElementById("bgB");
    const horizonFront = document.getElementById("horizonFront");
    if (!wrap || !phone || !bgDay || !bgNight) return { destroy() {} };

    let season = "meadow";
    let night = 0;
    let lastSeason = "";
    const warmed = Object.create(null);

    function ensureNightSky(cfg, force) {
      const url = cfg.nightSky;
      if (!url) return;
      if (!force && night <= 0.02 && !bgNight.getAttribute("src")) return;
      if (bgNight.getAttribute("src") === url) return;
      bgNight.src = url;
      warmed[url] = true;
    }

    function prefetchDeferred() {
      const meadowNight = SEASONS.meadow.nightSky;
      const forest = SEASONS.forest;
      [meadowNight, forest.daySky, forest.nightSky, forest.ground].forEach((url) => {
        if (warmed[url]) return;
        warmed[url] = true;
        warmImage(url);
      });
      if (!bgNight.getAttribute("src")) {
        bgNight.src = meadowNight;
      }
    }

    function bgIdFor(seasonId, nightAmt) {
      if (seasonId === "forest") return nightAmt >= 0.5 ? "forest-night" : "forest";
      return nightAmt >= 0.5 ? "sunset" : "meadow";
    }

    function applyWorld() {
      const cfg = SEASONS[season] || SEASONS.meadow;
      const n = Math.min(1, Math.max(0, night));

      if (lastSeason !== cfg.id) {
        bgDay.src = cfg.daySky;
        if (horizonFront) horizonFront.src = cfg.ground;
        lastSeason = cfg.id;
      }

      // 밤하늘은 필요할 때만(또는 idle prefetch) 채움 — 첫 페인트 절약
      if (n > 0.02 || cfg.id === "forest") ensureNightSky(cfg, true);
      else ensureNightSky(cfg, false);

      phone.style.setProperty("--night", String(n));
      wrap.style.setProperty("--night", String(n));
      applyStageAmbient(cfg.id, n);
      bgDay.classList.add("is-sky-day");
      bgNight.classList.add("is-sky-night");
      if (horizonFront) {
        const dim = 1 - n * 0.42;
        horizonFront.style.filter = `brightness(${dim})`;
      }

      phone.dataset.season = cfg.id;
      wrap.dataset.season = cfg.id;
      phone.dataset.night = n >= 0.5 ? "1" : "0";
      const id = bgIdFor(cfg.id, n);
      phone.dataset.bg = id;
      wrap.dataset.bg = id;
    }

    function setNight(amount) {
      night = Math.min(1, Math.max(0, amount));
      applyWorld();
    }

    function setSeasonFromGinkgo(state) {
      const next = state && state.mode === "fallen" ? "forest" : "meadow";
      if (next === season) {
        applyWorld();
        return false;
      }
      season = next;
      applyWorld();
      return true;
    }

    let sunMoon = null;
    let ginkgo = null;
    let settledNight = 0;

    if (window.ToriSunMoonAnim) {
      sunMoon = ToriSunMoonAnim.mount({
        phone: "#cover",
        sun: "#charSun",
        moon: "#charMoon",
        sfx,
        onChange(t) {
          setNight(t);
        },
        onSnap(t) {
          setNight(t);
          const next = t >= 0.5 ? 1 : 0;
          const prev = settledNight >= 0.5 ? 1 : 0;
          const changed = prev !== next;
          settledNight = next;
          if (sfx) {
            if (!changed) {
              sfx.bgWhoosh();
              sfx.bgConfirm(bgIdFor(season, t));
            } else if (next === 0) {
              sfx.rooster();
            } else {
              sfx.owl();
            }
          }
          if (coach && coach.onNightSnap) coach.onNightSnap(changed, next);
        },
      });
      night = sunMoon.getT ? sunMoon.getT() : 0;
      settledNight = night >= 0.5 ? 1 : 0;

      // 햇님/달님을 만지기만 해도 힌트 진행 (전환 성공은 onNightSnap)
      ["charSun", "charMoon"].forEach((id) => {
        const el = document.getElementById(id);
        if (!el) return;
        el.addEventListener("pointerdown", () => {
          if (coach && coach.onCelestialTouch) coach.onCelestialTouch();
        });
      });
    } else {
      console.error("ToriSunMoonAnim module missing");
    }

    if (window.ToriGinkgoAnim) {
      ginkgo = ToriGinkgoAnim.mount({
        phone: "#cover",
        leaf: "#ginkgoLeaf",
        sfx,
        onChange(state, reason) {
          const changed = setSeasonFromGinkgo(state);
          if (changed && reason && reason !== "init" && sfx) {
            if (state.mode === "fallen") sfx.autumnWind();
            else sfx.birdSong();
          }
          if (coach && coach.onSeasonChange) {
            coach.onSeasonChange(changed, state && state.mode, reason);
          }
        },
      });
      const st = ginkgo.getState && ginkgo.getState();
      if (st) setSeasonFromGinkgo(st);

      const leaf = document.getElementById("ginkgoLeaf");
      if (leaf) {
        leaf.addEventListener("pointerdown", () => {
          if (coach && coach.onGinkgoTouch) coach.onGinkgoTouch();
        });
      }
    } else {
      console.error("ToriGinkgoAnim module missing");
      applyWorld();
    }

    applyWorld();
    scheduleIdle(prefetchDeferred, 2200);

    return {
      destroy() {
        if (sunMoon) sunMoon.destroy();
        if (ginkgo) ginkgo.destroy();
      },
    };
  }

  /** 모바일에서 dvh/CSS 변수 붕괴 시 프레임이 0이 되는 것 방지 (stage.css 상한·여백 반영) */
  function ensurePhoneFrame() {
    const phone = document.getElementById("cover");
    if (!phone) return;

    const apply = () => {
      const r = phone.getBoundingClientRect();
      if (r.width >= 80 && r.height >= 120) return;
      const vv = window.visualViewport;
      const vw = (vv && vv.width) || window.innerWidth || document.documentElement.clientWidth || 360;
      const vh = (vv && vv.height) || window.innerHeight || document.documentElement.clientHeight || 640;
      const cs = getComputedStyle(document.documentElement);
      let w = parseFloat(cs.getPropertyValue("--phone-w"));
      let h = parseFloat(cs.getPropertyValue("--phone-h"));
      if (!(w >= 80 && h >= 120)) {
        const landscape = vw > vh;
        const tallPhone = !landscape && vw < 700 && vw / vh <= 10 / 16;
        const maxW = vw >= 1600 ? 720 : vw >= 1280 ? 660 : vw >= 900 || (landscape && vw >= 740) ? 580 : vw;
        const gutter = vw >= 700 || vw / vh >= 10 / 16 ? (vw >= 1280 ? 14 : vw >= 900 || (landscape && vw >= 740) ? 12 : 16) : 0;
        if (tallPhone) {
          /* cover: 아래 검은 여백 없이 높이 우선 */
          w = Math.max(vw, (vh * 9) / 16);
          h = Math.max(vh, (vw * 16) / 9);
        } else {
          w = Math.min(vw - 2 * gutter, ((vh - 2 * gutter) * 9) / 16, maxW);
          h = (w * 16) / 9;
        }
      }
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

  function bindEarlyAudioUnlock(sfx) {
    if (!sfx || !sfx.unlock) return;
    const unlock = () => { sfx.unlock(); };
    // iOS: touchstart/touchend/click 모두에서 동기 unlock (백그라운드 복귀 후에도 유지)
    const opts = { capture: true, passive: true };
    document.addEventListener("touchstart", unlock, opts);
    document.addEventListener("touchend", unlock, opts);
    document.addEventListener("pointerdown", unlock, opts);
    document.addEventListener("click", unlock, opts);
    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "visible") sfx.unlock();
    });
    window.addEventListener("pageshow", unlock);
  }

  /**
   * 메뉴 탭 피드백.
   * - Android: Vibration API는 제스처 안에서 동기 호출 + 짧은 값은 OEM이 무시하므로 40ms+
   * - iOS Safari: vibrate 없음 → 짧은 uiTap 소리로 대체
   */
  function createTapFeedback(sfx) {
    let lastAt = 0;

    function canVibrate() {
      return typeof navigator !== "undefined"
        && (typeof navigator.vibrate === "function" || typeof navigator.webkitVibrate === "function");
    }

    function vibratePulse() {
      try {
        const vibrate = navigator.vibrate || navigator.webkitVibrate;
        if (typeof vibrate !== "function") return false;
        // 진행 중 진동 끊고, 체감 가능한 길이로 한 번 울림
        vibrate.call(navigator, 0);
        return !!vibrate.call(navigator, 45);
      } catch (_) {
        return false;
      }
    }

    function fire() {
      const now = typeof performance !== "undefined" ? performance.now() : Date.now();
      // touchstart + pointerdown 이중 호출 방지
      if (now - lastAt < 50) return;
      lastAt = now;
      if (sfx && sfx.unlock) sfx.unlock();
      const vibrated = canVibrate() && vibratePulse();
      if (!vibrated && sfx && sfx.uiTap) sfx.uiTap();
    }

    return { fire };
  }

  /** 터치에서 :active가 약해도 눌림이 바로 보이도록 + 햅틱 */
  function bindPressFeedback(el, tap) {
    if (!el) return;
    if (el.disabled || el.getAttribute("aria-disabled") === "true" || el.classList.contains("is-disabled")) {
      return;
    }
    const down = () => {
      el.classList.add("is-pressed");
      if (tap) tap.fire();
    };
    const up = () => { el.classList.remove("is-pressed"); };
    // touchstart가 모바일에서 제스처·진동 타이밍이 더 안정적
    el.addEventListener("touchstart", down, { passive: true });
    el.addEventListener("pointerdown", down);
    el.addEventListener("pointerup", up);
    el.addEventListener("pointercancel", up);
    el.addEventListener("pointerleave", up);
    el.addEventListener("lostpointercapture", up);
    el.addEventListener("touchend", up, { passive: true });
    el.addEventListener("touchcancel", up, { passive: true });
  }

  /**
   * 표지 상시 힌트: 캐릭터·햇님/달님·은행잎을 돌아가며 약한 pulse + 말풍선
   * + 낮밤/계절 전환 토스트
   */
  function setupCoverCoach() {
    const cover = document.getElementById("cover");
    const say = document.getElementById("coverSay");
    const sayText = document.getElementById("coverSayText");
    const toast = document.getElementById("coverToast");
    const noop = {
      start() {},
      pause() {},
      onCharMoved() {},
      onCelestialTouch() {},
      onNightSnap() {},
      onGinkgoTouch() {},
      onSeasonChange() {},
    };
    if (!cover || !say || !sayText) return noop;

    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const HOLD_MS = reduceMotion ? 3200 : 3800;
    const GAP_MS = reduceMotion ? 500 : 700;

    const steps = [
      { id: "banguli", sel: "#charBanguli", text: "꽃으로 데려가줘" },
      { id: "tori", sel: "#charTori", text: "도토리 어딨지" },
      { id: "yoni", sel: "#charYoni", text: "꿈틀… 옮겨 줘" },
      { id: "sun", sel: "#charSun", text: "올리면 아침이야~" },
      { id: "moon", sel: "#charMoon", text: "올려 보면 밤이야" },
      { id: "ginkgo", sel: "#ginkgoLeaf", text: "떨어뜨리면 가을!", textFallen: "나무에 올리면 봄" },
    ];

    let index = 0;
    let running = false;
    let timer = null;
    let toastTimer = null;
    let placeRaf = 0;
    let activeEl = null;

    function clearTimer() {
      if (timer) {
        clearTimeout(timer);
        timer = null;
      }
    }

    function clearPulse() {
      cover.querySelectorAll(".is-hint-pulse").forEach((el) => {
        el.classList.remove("is-hint-pulse");
      });
      activeEl = null;
    }

    function hideSay() {
      say.classList.remove("is-on");
      say.hidden = true;
      sayText.textContent = "";
    }

    /** 떠 있는 햇님/달님은 힌트 생략 (빼꼼만 안내) */
    function shouldSkip(step) {
      if (!step || (step.id !== "sun" && step.id !== "moon")) return false;
      const night = parseFloat(getComputedStyle(cover).getPropertyValue("--night")) || 0;
      if (step.id === "sun" && night < 0.5) return true; // 낮 = 햇님 뜸
      if (step.id === "moon" && night >= 0.5) return true; // 밤 = 달님 뜸
      return false;
    }

    /**
     * 글씨만 배치. 달은 중간 높이 왼쪽, 캐릭터는 머리 쪽에 가깝게.
     */
    function placeSay(el, step) {
      const phoneRect = cover.getBoundingClientRect();
      const tr = el.getBoundingClientRect();
      if (phoneRect.width < 1 || tr.width < 1) return;

      const px = (v) => ((v - phoneRect.left) / phoneRect.width) * 100;
      const py = (v) => ((v - phoneRect.top) / phoneRect.height) * 100;
      const ox = px(tr.left + tr.width * 0.5);
      const oy = py(tr.top + tr.height * 0.5);
      const oTop = py(tr.top);
      const oBottom = py(tr.bottom);
      const oLeft = px(tr.left);

      const bw = Math.min(40, Math.max(16, (say.offsetWidth / phoneRect.width) * 100 || 22));
      const bh = Math.min(7, Math.max(3, (say.offsetHeight / phoneRect.height) * 100 || 4));
      const id = step && step.id;

      // 달님: 중간 높이 · 왼쪽 (달을 가리지 않음, 잘림 방지)
      if (id === "moon") {
        const left = Math.max(bw * 0.55, oLeft - 1.2);
        const top = Math.min(88, Math.max(12, oy));
        say.style.left = `${left}%`;
        say.style.top = `${top}%`;
        say.dataset.tail = "beside";
        say.dataset.side = "right";
        delete say.dataset.near;
        return;
      }

      // 햇님(빼꼼): 비슷하게 오른쪽/아래쪽 여유 보면 옆 또는 아래
      if (id === "sun") {
        const roomAbove = oTop - 2;
        if (roomAbove < bh + 3) {
          say.style.left = `${Math.min(88, Math.max(12, ox))}%`;
          say.style.top = `${Math.min(96, oBottom + 0.8)}%`;
          say.dataset.tail = "top";
        } else {
          say.style.left = `${Math.min(88, Math.max(12, ox))}%`;
          say.style.top = `${Math.max(bh + 1, oTop + 0.4)}%`;
          say.dataset.tail = "bottom";
        }
        say.dataset.side = "center";
        delete say.dataset.near;
        return;
      }

      // 은행잎: 앵커=잎 상단 → 문구는 CSS로 위로, 꼬리만 잎에 연결
      if (id === "ginkgo") {
        const leafH = Math.max(1, oBottom - oTop);
        const tipY = oTop + leafH * 0.08;
        const fallen = el.classList.contains("is-fallen");
        // 걸려 있을 때: 잎 바로 위·살짝 오른쪽 (문구+돼지꼬리)
        let tipX = ox;
        if (!fallen) tipX = Math.min(ox + 3, 100 - bw * 0.52);
        tipX = Math.min(92, Math.max(8, tipX));
        say.style.left = `${tipX}%`;
        say.style.top = `${tipY}%`;
        say.dataset.tail = "bottom";
        say.dataset.side = tipX >= 60 ? "right" : "center";
        delete say.dataset.near;
        return;
      }

      // 캐릭터: 앵커를 머리 쪽으로 조금 내려 문구·꼬리를 가깝게
      const gap = 0.2;
      const headH = Math.max(1, oBottom - oTop);
      const nearTop = oTop + headH * 0.12;
      const roomAbove = nearTop - 2;
      const placeAbove = roomAbove >= bh + 1.2;

      let cx = ox;
      if (ox > 78) cx = ox - bw * 0.1;
      else if (ox < 22) cx = ox + bw * 0.1;
      cx = Math.min(100 - bw * 0.36, Math.max(bw * 0.36, cx));

      say.dataset.near = "char";
      if (placeAbove) {
        say.style.left = `${cx}%`;
        say.style.top = `${Math.max(3, nearTop)}%`;
        say.dataset.tail = "bottom";
      } else {
        say.style.left = `${cx}%`;
        say.style.top = `${Math.min(97, oBottom + gap)}%`;
        say.dataset.tail = "top";
      }
      say.dataset.side = ox >= 60 ? "right" : ox <= 40 ? "left" : "center";
    }

    function schedulePlace(el, step) {
      cancelAnimationFrame(placeRaf);
      placeRaf = requestAnimationFrame(() => {
        placeSay(el, step);
        placeRaf = requestAnimationFrame(() => placeSay(el, step));
      });
    }

    function showAt(startIdx) {
      if (!running || cover.classList.contains("is-menu-open")) return;
      clearPulse();
      hideSay();

      let idx = ((startIdx % steps.length) + steps.length) % steps.length;
      let step = null;
      let el = null;
      for (let n = 0; n < steps.length; n++) {
        const candidate = steps[idx];
        if (!shouldSkip(candidate)) {
          const found = document.querySelector(candidate.sel);
          if (found) {
            step = candidate;
            el = found;
            index = idx;
            break;
          }
        }
        idx = (idx + 1) % steps.length;
      }
      if (!step || !el) {
        timer = setTimeout(() => showAt(index + 1), GAP_MS);
        return;
      }

      activeEl = el;
      el.classList.add("is-hint-pulse");
      const sayLine =
        step.id === "ginkgo" &&
        (el.classList.contains("is-fallen") || cover.dataset.season === "forest")
          ? step.textFallen || "나무에 올리면 봄"
          : step.text;
      sayText.textContent = sayLine;
      say.hidden = false;
      schedulePlace(el, step);
      requestAnimationFrame(() => say.classList.add("is-on"));

      clearTimer();
      timer = setTimeout(() => {
        hideSay();
        clearPulse();
        timer = setTimeout(() => showAt(index + 1), GAP_MS);
      }, HOLD_MS);
    }

    function start() {
      if (running) return;
      running = true;
      showAt(index);
    }

    function pause() {
      clearTimer();
      clearPulse();
      hideSay();
      running = false;
    }

    let toastPlace = "start";

    /*
      sun/moon 토스트는 올라간 home 좌표에 고정.
      (튕김 애니 중 getBoundingClientRect 하면 위치가 매번 달라짐)
      햇님 home≈left 40%·top 1.2%·w 26% → 오른쪽
      달님 home≈left 60%·top 1.8%·w 22% → 왼쪽
    */
    function placeToast(mode) {
      if (!toast) return;
      toastPlace = mode || "start";
      toast.dataset.place = toastPlace;

      if (toastPlace === "sun") {
        toast.style.left = "55%";
        toast.style.top = "12%";
        return;
      }

      if (toastPlace === "moon") {
        toast.style.left = "47%";
        toast.style.top = "12%";
        return;
      }

      // 계절 등: 시작하기 바로 아래
      const phoneRect = cover.getBoundingClientRect();
      if (phoneRect.width < 1) return;
      const px = (v) => ((v - phoneRect.left) / phoneRect.width) * 100;
      const py = (v) => ((v - phoneRect.top) / phoneRect.height) * 100;
      const tw = Math.min(40, Math.max(14, (toast.offsetWidth / phoneRect.width) * 100 || 22));
      const btn = document.getElementById("startBtn");
      if (!btn) return;
      const br = btn.getBoundingClientRect();
      let left = px(br.left + br.width * 0.5);
      let top = py(br.bottom) + 1.1;
      left = Math.min(100 - tw * 0.4, Math.max(tw * 0.4, left));
      top = Math.min(96, Math.max(8, top));
      toast.style.left = `${left}%`;
      toast.style.top = `${top}%`;
    }

    function showToast(msg, mode) {
      if (!toast || !msg) return;
      toast.hidden = false;
      toast.textContent = msg;
      toast.classList.remove("is-on");
      placeToast(mode || "start");
      void toast.offsetWidth;
      requestAnimationFrame(() => {
        placeToast(mode || "start");
        toast.classList.add("is-on");
      });
      if (toastTimer) clearTimeout(toastTimer);
      toastTimer = setTimeout(() => {
        toast.classList.remove("is-on");
        setTimeout(() => {
          if (!toast.classList.contains("is-on")) {
            toast.hidden = true;
            toast.textContent = "";
          }
        }, 280);
      }, 2000);
    }

    window.addEventListener("resize", () => {
      if (activeEl && !say.hidden) schedulePlace(activeEl, steps[index]);
      if (toast && !toast.hidden) placeToast(toastPlace);
    });

    return {
      start,
      pause,
      onCharMoved() {},
      onCelestialTouch() {},
      onNightSnap(changed, next) {
        if (changed) {
          showToast(next >= 1 ? "밤이 됐어!" : "아침이야!", next >= 1 ? "moon" : "sun");
        }
      },
      onGinkgoTouch() {},
      onSeasonChange(changed, mode, reason) {
        if (changed && reason && reason !== "init") {
          const night = parseFloat(getComputedStyle(cover).getPropertyValue("--night")) || 0;
          const place = night >= 0.5 ? "moon" : "sun";
          showToast(mode === "fallen" ? "가을이야!" : "봄이야!", place);
        }
      },
    };
  }

  function setupCoverMenu(sfx, coach) {
    const cover = document.getElementById("cover");
    const menu = document.getElementById("coverMenu");
    const startBtn = document.getElementById("startBtn");
    const backdrop = document.getElementById("menuBackdrop");
    const panel = menu && menu.querySelector(".cover-menu-panel");
    if (!menu || !startBtn) return;
    const tap = createTapFeedback(sfx);

    function openMenu() {
      if (sfx) sfx.unlock();
      menu.hidden = false;
      if (cover) cover.classList.add("is-menu-open");
      startBtn.setAttribute("aria-expanded", "true");
      if (coach && coach.pause) coach.pause();
    }

    function closeMenu() {
      menu.hidden = true;
      if (cover) cover.classList.remove("is-menu-open");
      startBtn.setAttribute("aria-expanded", "false");
      startBtn.classList.remove("is-pressed");
      if (coach && coach.start) coach.start();
    }

    startBtn.setAttribute("aria-expanded", "false");
    startBtn.setAttribute("aria-controls", "coverMenu");
    bindPressFeedback(startBtn, tap);
    startBtn.addEventListener("click", (e) => {
      e.preventDefault();
      e.stopPropagation();
      if (sfx) sfx.unlock();
      openMenu();
    });
    if (panel) {
      panel.querySelectorAll(".cover-btn").forEach((btn) => {
        bindPressFeedback(btn, tap);
      });
    }
    if (backdrop) {
      backdrop.addEventListener("touchstart", () => tap.fire(), { passive: true });
      backdrop.addEventListener("pointerdown", (e) => {
        if (e.pointerType === "touch") return; // touchstart에서 이미 처리
        tap.fire();
      });
      backdrop.addEventListener("click", (e) => {
        e.preventDefault();
        closeMenu();
      });
    }
    window.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && !menu.hidden) closeMenu();
    });
  }

  function registerHomeScreenWorker() {
    if (!("serviceWorker" in navigator)) return;
    const swUrl = new URL("/sw.js", location.origin).href;
    navigator.serviceWorker.register(swUrl).catch(() => { /* ignore */ });
  }

  function setupShortcutInstall(sfx, coach) {
    const btn = document.getElementById("shortcutBtn");
    const sheet = document.getElementById("shortcutSheet");
    const backdrop = document.getElementById("shortcutBackdrop");
    const closeBtn = document.getElementById("shortcutClose");
    const action = document.getElementById("shortcutAction");
    const body = document.getElementById("shortcutBody");
    const steps = document.getElementById("shortcutSteps");
    const toast = document.getElementById("coverToast");
    if (!btn) return;

    /** @type {Event|null} */
    let deferred = null;
    const ua = navigator.userAgent || "";
    const isIos =
      /iPad|iPhone|iPod/.test(ua) ||
      (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
    const isStandalone =
      window.matchMedia("(display-mode: standalone)").matches ||
      window.navigator.standalone === true;
    const tap = createTapFeedback(sfx);

    registerHomeScreenWorker();

    function flashToast(msg) {
      if (!toast || !msg) return;
      toast.hidden = false;
      toast.textContent = msg;
      toast.classList.remove("is-on");
      void toast.offsetWidth;
      requestAnimationFrame(() => toast.classList.add("is-on"));
      window.setTimeout(() => {
        toast.classList.remove("is-on");
        window.setTimeout(() => {
          if (!toast.classList.contains("is-on")) {
            toast.hidden = true;
            toast.textContent = "";
          }
        }, 280);
      }, 2200);
    }

    function setHintMode(mode) {
      if (!sheet || !action || !body || !steps) return;
      steps.hidden = true;
      steps.innerHTML = "";
      action.hidden = false;
      if (mode === "ios") {
        body.textContent = "아이폰·아이패드는 아래 순서대로 해 주세요.";
        steps.hidden = false;
        steps.innerHTML =
          "<li>아래 공유 버튼(□↑)을 눌러요.</li>" +
          "<li>「홈 화면에 추가」를 골라요.</li>" +
          "<li>추가를 누르면 끝!</li>";
        action.textContent = "알겠어요";
        return;
      }
      body.textContent =
        "이 브라우저는 버튼만으로 바로 추가가 안 돼요. 메뉴에서 해 주세요.";
      steps.hidden = false;
      steps.innerHTML =
        "<li>주소창 옆 · 메뉴(⋮)를 열어요.</li>" +
        "<li>「앱 설치」또는 「홈 화면에 추가」를 고르면 돼요.</li>";
      action.textContent = "알겠어요";
    }

    function openSheet(mode) {
      if (!sheet) return;
      if (coach && coach.pause) coach.pause();
      setHintMode(mode);
      sheet.hidden = false;
      btn.setAttribute("aria-expanded", "true");
    }

    function closeSheet() {
      if (!sheet) return;
      sheet.hidden = true;
      btn.setAttribute("aria-expanded", "false");
      btn.classList.remove("is-pressed");
      if (coach && coach.start) coach.start();
    }

    async function promptInstall() {
      if (!deferred || typeof deferred.prompt !== "function") return false;
      try {
        deferred.prompt();
        if (deferred.userChoice) await deferred.userChoice;
      } catch (_) {
        return false;
      }
      deferred = null;
      return true;
    }

    window.addEventListener("beforeinstallprompt", (e) => {
      e.preventDefault();
      deferred = e;
    });

    window.addEventListener("appinstalled", () => {
      deferred = null;
      flashToast("홈 화면에 추가됐어!");
      closeSheet();
    });

    btn.setAttribute("aria-expanded", "false");
    if (sheet) btn.setAttribute("aria-controls", "shortcutSheet");
    bindPressFeedback(btn, tap);
    btn.addEventListener("click", async (e) => {
      e.preventDefault();
      e.stopPropagation();
      if (sfx) sfx.unlock();

      if (isStandalone) {
        flashToast("이미 홈 화면에 있어요!");
        return;
      }

      /* Chrome/Android 등: 네이티브 설치창을 바로 띄움 (안내 시트 없음) */
      if (deferred) {
        await promptInstall();
        return;
      }

      /* 설치 이벤트가 조금 늦게 오면 짧게 기다렸다가 재시도 */
      await new Promise((r) => setTimeout(r, 280));
      if (deferred) {
        await promptInstall();
        return;
      }

      /* iOS는 OS가 자동 추가 API를 막음 → 안내만 */
      if (isIos) {
        openSheet("ios");
        return;
      }

      openSheet("manual");
    });

    if (action) {
      action.addEventListener("click", (e) => {
        e.preventDefault();
        e.stopPropagation();
        if (sfx) sfx.unlock();
        closeSheet();
      });
    }
    if (backdrop) {
      backdrop.addEventListener("click", (e) => {
        e.preventDefault();
        closeSheet();
      });
    }
    if (closeBtn) {
      closeBtn.addEventListener("click", (e) => {
        e.preventDefault();
        closeSheet();
      });
    }
    window.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && sheet && !sheet.hidden) closeSheet();
    });
  }

  function markStandalone() {
    try {
      const on =
        window.matchMedia("(display-mode: standalone)").matches ||
        window.navigator.standalone === true;
      if (on) document.documentElement.classList.add("is-standalone");
    } catch (_) {
      /* ignore */
    }
  }

  /**
   * img 로드(+가능하면 decode) 대기. src 비어 있으면 즉시 통과.
   * @param {HTMLImageElement|null} img
   * @param {number} [timeoutMs]
   */
  function waitImageReady(img, timeoutMs) {
    return new Promise((resolve) => {
      if (!img) {
        resolve();
        return;
      }
      const src = img.getAttribute("src") || "";
      if (!src) {
        resolve();
        return;
      }
      let done = false;
      const finish = () => {
        if (done) return;
        done = true;
        resolve();
      };
      const afterLoad = () => {
        if (typeof img.decode === "function") {
          img.decode().then(finish, finish);
        } else {
          finish();
        }
      };
      if (img.complete && img.naturalWidth > 0) {
        afterLoad();
        return;
      }
      img.addEventListener("load", afterLoad, { once: true });
      img.addEventListener("error", finish, { once: true });
      window.setTimeout(finish, timeoutMs || 7000);
    });
  }

  /**
   * 표지 장면 이미지를 모은 뒤 한꺼번에 보여 준다.
   * @param {HTMLElement} phone
   * @returns {Promise<void>}
   */
  function revealCoverWhenReady(phone) {
    if (!phone) return Promise.resolve();
    phone.classList.add("is-booting");
    phone.classList.remove("is-ready");
    const skip = /favicon|icon-\d+/i;
    const imgs = Array.prototype.slice
      .call(phone.querySelectorAll("img"))
      .filter((img) => {
        const src = img.getAttribute("src") || "";
        return !!src && !skip.test(src);
      });
    return Promise.all(imgs.map((img) => waitImageReady(img, 7000))).then(() => {
      return new Promise((resolve) => {
        requestAnimationFrame(() => {
          phone.classList.add("is-revealing", "is-ready");
          phone.classList.remove("is-booting");
          window.setTimeout(() => phone.classList.remove("is-revealing"), 380);
          resolve();
        });
      });
    });
  }

  function init() {
    markStandalone();
    ensurePhoneFrame();
    const phone = document.getElementById("cover");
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
    const coach = setupCoverCoach();
    bindEarlyAudioUnlock(sfx);
    setupWorldState(sfx, coach);
    setupCharDrag(sfx, coach);
    setupCoverMenu(sfx, coach);
    setupShortcutInstall(sfx, coach);
    revealCoverWhenReady(phone).then(() => {
      // 장면이 한꺼번에 뜬 뒤 힌트
      window.setTimeout(() => coach.start(false), 420);
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
