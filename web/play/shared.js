(() => {
  function createTapFeedback() {
    let lastAt = 0;
    let audioCtx = null;

    function vibratePulse() {
      try {
        const vibrate = navigator.vibrate || navigator.webkitVibrate;
        if (typeof vibrate !== "function") return false;
        vibrate.call(navigator, 0);
        return !!vibrate.call(navigator, 45);
      } catch (_) {
        return false;
      }
    }

    function tickAudio() {
      try {
        if (window.PlaySfx) {
          window.PlaySfx.tap();
          return;
        }
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return;
        if (!audioCtx) audioCtx = new AC();
        if (audioCtx.state === "suspended") {
          const p = audioCtx.resume();
          if (p && typeof p.then === "function") p.catch(() => {});
        }
        const t0 = audioCtx.currentTime;
        const osc = audioCtx.createOscillator();
        const g = audioCtx.createGain();
        osc.type = "triangle";
        osc.frequency.setValueAtTime(240, t0);
        g.gain.setValueAtTime(0.0001, t0);
        g.gain.exponentialRampToValueAtTime(0.04, t0 + 0.008);
        g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.035);
        osc.connect(g);
        g.connect(audioCtx.destination);
        osc.start(t0);
        osc.stop(t0 + 0.045);
      } catch (_) { /* ignore */ }
    }

    function fire() {
      const now = typeof performance !== "undefined" ? performance.now() : Date.now();
      if (now - lastAt < 50) return;
      lastAt = now;
      const vibrated = vibratePulse();
      if (!vibrated) tickAudio();
      if (window.PlaySfx) window.PlaySfx.unlock();
    }

    return { fire };
  }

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
    el.addEventListener("touchstart", down, { passive: true });
    el.addEventListener("pointerdown", down);
    el.addEventListener("pointerup", up);
    el.addEventListener("pointercancel", up);
    el.addEventListener("pointerleave", up);
    el.addEventListener("lostpointercapture", up);
    el.addEventListener("touchend", up, { passive: true });
    el.addEventListener("touchcancel", up, { passive: true });
  }

  function bindMenuHaptics(root, selector) {
    const tap = createTapFeedback();
    const sel = selector || "a.hub-card, a.back-link, a.play-btn, button.play-btn:not(:disabled), button.game-hit";
    const nodes = root.querySelectorAll(sel);
    nodes.forEach((el) => {
      if (el.getAttribute("aria-disabled") === "true" || el.classList.contains("is-disabled")) return;
      bindPressFeedback(el, tap);
    });
    window.PlayTap = tap;
    return tap;
  }

  window.PlayShared = {
    createTapFeedback,
    bindPressFeedback,
    bindMenuHaptics,
  };
})();
