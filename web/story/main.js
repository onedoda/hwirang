(() => {
  const FILTER_SVG = `
<svg class="svg-filters" aria-hidden="true" focusable="false">
  <defs>
    <filter id="crayonStroke" x="-25%" y="-25%" width="150%" height="150%" color-interpolation-filters="sRGB">
      <feTurbulence type="fractalNoise" baseFrequency="0.035" numOctaves="4" seed="2" result="noise"/>
      <feDisplacementMap in="SourceGraphic" in2="noise" scale="8" xChannelSelector="R" yChannelSelector="G"/>
    </filter>
    <filter id="crayonStrokeSoft" x="-20%" y="-20%" width="140%" height="140%" color-interpolation-filters="sRGB">
      <feTurbulence type="fractalNoise" baseFrequency="0.05" numOctaves="3" seed="9" result="noise"/>
      <feDisplacementMap in="SourceGraphic" in2="noise" scale="5.5" xChannelSelector="R" yChannelSelector="G"/>
    </filter>
    <filter id="crayonText" x="-8%" y="-8%" width="116%" height="116%" color-interpolation-filters="sRGB">
      <feTurbulence type="fractalNoise" baseFrequency="1.1" numOctaves="2" seed="5" result="noise"/>
      <feDisplacementMap in="SourceGraphic" in2="noise" scale="1.35" xChannelSelector="R" yChannelSelector="G"/>
    </filter>
  </defs>
</svg>`;

  if (!document.querySelector(".svg-filters")) {
    document.body.insertAdjacentHTML("afterbegin", FILTER_SVG);
  }

  const phone = document.querySelector(".phone");
  if (!phone) return;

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

  function bindMenuHaptics(root) {
    const tap = createTapFeedback();
    const nodes = root.querySelectorAll(
      "a.hub-card, a.back-link, a.play-btn, button.play-btn:not(:disabled), button.game-hit"
    );
    nodes.forEach((el) => {
      if (el.getAttribute("aria-disabled") === "true" || el.classList.contains("is-disabled")) return;
      bindPressFeedback(el, tap);
    });
    window.PlayTap = tap;
  }

  const fit = () => {
    const w = phone.offsetWidth;
    const h = phone.offsetHeight;
    if (w < 2 || h < 2) {
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const cs = getComputedStyle(document.documentElement);
      let width = parseFloat(cs.getPropertyValue("--phone-w"));
      let height = parseFloat(cs.getPropertyValue("--phone-h"));
      if (!(width >= 80 && height >= 120)) {
        const landscape = vw > vh;
        const tallPhone = !landscape && vw < 700 && vw / vh <= 10 / 16;
        const maxW = vw >= 1600 ? 720 : vw >= 1280 ? 660 : vw >= 900 || (landscape && vw >= 740) ? 580 : vw;
        const gutter = vw >= 700 || vw / vh >= 10 / 16 ? (vw >= 1280 ? 14 : vw >= 900 || (landscape && vw >= 740) ? 12 : 16) : 0;
        if (tallPhone) {
          width = Math.max(vw, (vh * 9) / 16);
          height = Math.max(vh, (vw * 16) / 9);
        } else {
          width = Math.min(vw - 2 * gutter, ((vh - 2 * gutter) * 9) / 16, maxW);
          height = (width * 16) / 9;
        }
      }
      phone.style.width = `${width}px`;
      phone.style.height = `${height}px`;
    }
  };

  fit();
  bindMenuHaptics(phone);
  window.addEventListener("resize", fit);
  window.visualViewport?.addEventListener("resize", fit);
})();
