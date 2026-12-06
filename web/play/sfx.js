(() => {
  const PlaySfx = (() => {
    let ctx = null;

    function ac() {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      if (!ctx) ctx = new AC();
      if (ctx.state === "suspended") {
        const p = ctx.resume();
        if (p && typeof p.then === "function") p.catch(() => {});
      }
      return ctx;
    }

    function tone(freq, dur, type, vol, slideTo) {
      const a = ac();
      if (!a) return;
      const t0 = a.currentTime;
      const osc = a.createOscillator();
      const g = a.createGain();
      osc.type = type || "sine";
      osc.frequency.setValueAtTime(freq, t0);
      if (slideTo != null) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(vol || 0.06, t0 + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      osc.connect(g);
      g.connect(a.destination);
      osc.start(t0);
      osc.stop(t0 + dur + 0.02);
    }

    function noiseBurst(dur, vol) {
      const a = ac();
      if (!a) return;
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
    }

    return {
      unlock() { ac(); },
      tap() { tone(240, 0.045, "triangle", 0.04); },
      banguli() { tone(880, 0.12, "sine", 0.05, 1320); setTimeout(() => tone(1180, 0.1, "sine", 0.035), 70); },
      tori() { tone(220, 0.08, "triangle", 0.055); setTimeout(() => tone(180, 0.1, "triangle", 0.04), 60); },
      yoni() { tone(320, 0.16, "sine", 0.045, 260); noiseBurst(0.08, 0.02); },
      ok() { tone(523, 0.1, "sine", 0.05); setTimeout(() => tone(659, 0.12, "sine", 0.05), 90); setTimeout(() => tone(784, 0.16, "sine", 0.045), 180); },
      oops() { tone(260, 0.14, "triangle", 0.04, 180); },
      win() {
        [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => tone(f, 0.18, "sine", 0.05), i * 110));
      },
      soft() { tone(440, 0.08, "sine", 0.025); },
    };
  })();

  window.PlaySfx = PlaySfx;
})();
