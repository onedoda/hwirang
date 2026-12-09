(() => {
  const SILENT_WAV =
    "data:audio/wav;base64,UklGRigAAABXQVZFZm10IBAAAAABAAEAESsAACJWAAACABAAZGF0YQQAAAAAAA==";

  const PlaySfx = (() => {
    let ctx = null;
    let htmlSilent = null;
    let unlockPromise = null;

    function ensureCtx() {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      if (ctx && ctx.state === "closed") ctx = null;
      if (!ctx) {
        try {
          ctx = new AC();
        } catch (_) {
          return null;
        }
      }
      return ctx;
    }

    function kickOutput(a) {
      if (!a) return;
      try {
        const buf = a.createBuffer(1, 1, 22050);
        const src = a.createBufferSource();
        src.buffer = buf;
        src.connect(a.destination);
        src.start(0);
      } catch (_) { /* ignore */ }
      try {
        const osc = a.createOscillator();
        const g = a.createGain();
        g.gain.value = 0.0001;
        osc.connect(g);
        g.connect(a.destination);
        osc.start(0);
        osc.stop(0.02);
      } catch (_) { /* ignore */ }
    }

    function unlockHtmlAudio() {
      try {
        if (!htmlSilent) {
          const a = new Audio();
          a.src = SILENT_WAV;
          a.preload = "auto";
          a.loop = true;
          a.volume = 0.01;
          a.setAttribute("playsinline", "");
          a.setAttribute("webkit-playsinline", "");
          htmlSilent = a;
        }
        const p = htmlSilent.play();
        if (p && typeof p.then === "function") p.catch(() => {});
      } catch (_) { /* ignore */ }
    }

    /** 제스처 안에서 동기 resume — iOS/Chrome 공통 */
    function unlock() {
      const a = ensureCtx();
      if (!a) return Promise.resolve();
      try {
        void a.resume();
      } catch (_) { /* ignore */ }
      kickOutput(a);
      unlockHtmlAudio();
      if (a.state === "running") return Promise.resolve();
      if (!unlockPromise) {
        unlockPromise = Promise.resolve(a.resume())
          .then(() => {
            kickOutput(a);
            unlockHtmlAudio();
          })
          .catch(() => {})
          .then(() => {
            unlockPromise = null;
          });
      }
      return unlockPromise || Promise.resolve();
    }

    function ac() {
      const a = ensureCtx();
      if (!a) return null;
      if (a.state === "suspended") {
        try {
          void a.resume();
        } catch (_) { /* ignore */ }
      }
      return a.state === "closed" ? null : a;
    }

    function playTone(a, freq, dur, type, vol, slideTo) {
      try {
        const t0 = a.currentTime;
        const osc = a.createOscillator();
        const g = a.createGain();
        osc.type = type || "sine";
        osc.frequency.setValueAtTime(freq, t0);
        if (slideTo != null) {
          osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
        }
        g.gain.setValueAtTime(0.0001, t0);
        g.gain.exponentialRampToValueAtTime(vol || 0.06, t0 + 0.012);
        g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
        osc.connect(g);
        g.connect(a.destination);
        osc.start(t0);
        osc.stop(t0 + dur + 0.02);
      } catch (_) { /* ignore */ }
    }

    function tone(freq, dur, type, vol, slideTo) {
      unlock();
      const a = ac();
      if (!a) return;
      if (a.state === "running") {
        playTone(a, freq, dur, type, vol, slideTo);
        return;
      }
      Promise.resolve(a.resume())
        .then(() => {
          kickOutput(a);
          if (a.state === "running") playTone(a, freq, dur, type, vol, slideTo);
        })
        .catch(() => {});
    }

    function playNoise(a, dur, vol) {
      try {
        const n = Math.floor(a.sampleRate * dur);
        const buf = a.createBuffer(1, n, a.sampleRate);
        const data = buf.getChannelData(0);
        for (let i = 0; i < n; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / n);
        const src = a.createBufferSource();
        const g = a.createGain();
        const f = a.createBiquadFilter();
        src.buffer = buf;
        f.type = "bandpass";
        f.frequency.value = 900;
        g.gain.value = vol || 0.04;
        src.connect(f);
        f.connect(g);
        g.connect(a.destination);
        src.start();
      } catch (_) { /* ignore */ }
    }

    function noiseBurst(dur, vol) {
      unlock();
      const a = ac();
      if (!a) return;
      if (a.state === "running") {
        playNoise(a, dur, vol);
        return;
      }
      Promise.resolve(a.resume())
        .then(() => {
          kickOutput(a);
          if (a.state === "running") playNoise(a, dur, vol);
        })
        .catch(() => {});
    }

    return {
      unlock,
      tap() {
        tone(240, 0.045, "triangle", 0.04);
      },
      banguli() {
        tone(880, 0.12, "sine", 0.05, 1320);
        setTimeout(() => tone(1180, 0.1, "sine", 0.035), 70);
      },
      tori() {
        tone(220, 0.08, "triangle", 0.055);
        setTimeout(() => tone(180, 0.1, "triangle", 0.04), 60);
      },
      yoni() {
        tone(320, 0.16, "sine", 0.045, 260);
        noiseBurst(0.08, 0.02);
      },
      ok() {
        tone(523, 0.1, "sine", 0.05);
        setTimeout(() => tone(659, 0.12, "sine", 0.05), 90);
        setTimeout(() => tone(784, 0.16, "sine", 0.045), 180);
      },
      oops() {
        tone(260, 0.14, "triangle", 0.04, 180);
      },
      win() {
        [523, 659, 784, 1046].forEach((f, i) =>
          setTimeout(() => tone(f, 0.18, "sine", 0.05), i * 110)
        );
      },
      soft() {
        tone(440, 0.08, "sine", 0.025);
      },
    };
  })();

  window.PlaySfx = PlaySfx;

  /* 페이지 진입 직후 제스처에서 오디오 열어 두기 */
  function prime() {
    if (window.PlaySfx) window.PlaySfx.unlock();
  }
  ["pointerdown", "touchstart", "keydown", "click"].forEach((type) => {
    document.addEventListener(type, prime, { capture: true, passive: true });
  });
})();
