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

  const phone = document.getElementById("intro");
  if (!phone) return;

  /** 메뉴·카드 탭 인지용 짧은 햅틱 (Android 등) */
  function tapHaptic(ms) {
    try {
      if (typeof navigator !== "undefined" && typeof navigator.vibrate === "function") {
        navigator.vibrate(ms == null ? 12 : ms);
      }
    } catch (_) { /* ignore */ }
  }

  function bindPressFeedback(el) {
    if (!el) return;
    if (el.disabled || el.getAttribute("aria-disabled") === "true" || el.classList.contains("is-disabled")) {
      return;
    }
    const down = () => { el.classList.add("is-pressed"); };
    const up = () => { el.classList.remove("is-pressed"); };
    el.addEventListener("pointerdown", down);
    el.addEventListener("pointerup", up);
    el.addEventListener("pointercancel", up);
    el.addEventListener("pointerleave", up);
    el.addEventListener("lostpointercapture", up);
  }

  function bindMenuHaptics(root) {
    const nodes = root.querySelectorAll(
      "a.hub-card, a.back-link, .friend-nav a, a.cover-btn, button.cover-btn:not(:disabled)"
    );
    nodes.forEach((el) => {
      if (el.getAttribute("aria-disabled") === "true" || el.classList.contains("is-disabled")) return;
      bindPressFeedback(el);
      el.addEventListener("pointerdown", () => tapHaptic(12), { passive: true });
    });
  }

  const fit = () => {
    const w = phone.offsetWidth;
    const h = phone.offsetHeight;
    if (w < 2 || h < 2) {
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const width = Math.min(vw, (vh * 9) / 16);
      const height = (width * 16) / 9;
      phone.style.width = `${width}px`;
      phone.style.height = `${Math.min(height, vh)}px`;
    }
  };

  fit();
  bindMenuHaptics(phone);
  window.addEventListener("resize", fit);
  window.visualViewport?.addEventListener("resize", fit);
})();
