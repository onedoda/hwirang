/**
 * 햇님 ↔ 달님 연동 드래그 모듈
 *
 * 사용:
 *   const handle = ToriSunMoonAnim.mount({
 *     phone: '#cover',
 *     sun: '#charSun',
 *     moon: '#charMoon',
 *     sfx, // { unlock, pick, startDrag, stopDrag, drop }
 *   });
 *   handle.destroy();
 */
(function (global) {
  const DEFAULTS = {
    storageKey: "tori-cover-sunmoon-v1",
    snap: 0.55,
    sun: {
      home: { left: 40, top: 1.2 },
      // 왼쪽 두 나무 사이 · 덤불 위 빼꼼(지평선에 더 깊이)
      hide: { left: 24, top: 53.8 },
    },
    moon: {
      home: { left: 60, top: 1.8 },
      // 맨 오른쪽 초록 덤불 위 빼꼼
      hide: { left: 94, top: 52.4 },
    },
  };

  function el(ref) {
    if (!ref) return null;
    if (typeof ref === "string") return document.querySelector(ref);
    return ref;
  }

  function lerp(a, b, u) {
    return a + (b - a) * u;
  }

  function point(e) {
    if (e.touches && e.touches[0]) return { x: e.touches[0].clientX, y: e.touches[0].clientY };
    if (e.changedTouches && e.changedTouches[0]) {
      return { x: e.changedTouches[0].clientX, y: e.changedTouches[0].clientY };
    }
    return { x: e.clientX, y: e.clientY };
  }

  function mount(options) {
    const opts = options || {};
    const phone = el(opts.phone);
    const sun = el(opts.sun);
    const moon = el(opts.moon);
    const sfx = opts.sfx || {
      unlock() {},
      pick() {},
      startDrag() {},
      stopDrag() {},
      drop() {},
    };
    if (!phone || !sun || !moon) {
      return { destroy() {}, getT() { return 0; }, setT() {} };
    }

    const KEY = opts.storageKey || DEFAULTS.storageKey;
    const SUN = Object.assign({}, DEFAULTS.sun, opts.sunPath || {});
    if (opts.sunPath && opts.sunPath.home) SUN.home = opts.sunPath.home;
    if (opts.sunPath && opts.sunPath.hide) SUN.hide = opts.sunPath.hide;
    const MOON = Object.assign({}, DEFAULTS.moon, opts.moonPath || {});
    if (opts.moonPath && opts.moonPath.home) MOON.home = opts.moonPath.home;
    if (opts.moonPath && opts.moonPath.hide) MOON.hide = opts.moonPath.hide;
    const SNAP = opts.snap != null ? opts.snap : DEFAULTS.snap;

    let t = 0;
    try {
      const saved = parseFloat(localStorage.getItem(KEY));
      if (!Number.isNaN(saved)) t = Math.min(1, Math.max(0, saved));
    } catch (_) { /* ignore */ }

    let active = null;
    let startY = 0;
    let originT = 0;
    let bounceTimer = null;

    function applyT(u, bounce) {
      t = Math.min(1, Math.max(0, u));
      const sunLeft = lerp(SUN.home.left, SUN.hide.left, t);
      const sunTop = lerp(SUN.home.top, SUN.hide.top, t);
      const moonLeft = lerp(MOON.hide.left, MOON.home.left, t);
      const moonTop = lerp(MOON.hide.top, MOON.home.top, t);

      sun.classList.toggle("is-bouncing", !!bounce);
      moon.classList.toggle("is-bouncing", !!bounce);
      sun.style.left = `${sunLeft}%`;
      sun.style.top = `${sunTop}%`;
      sun.style.transform = "translateX(-50%)";
      moon.style.left = `${moonLeft}%`;
      moon.style.top = `${moonTop}%`;
      moon.style.transform = "translateX(-50%)";

      sun.classList.toggle("is-hiding", t >= SNAP);
      moon.classList.toggle("is-hiding", t <= 1 - SNAP);
      try { localStorage.setItem(KEY, String(t)); } catch (_) { /* ignore */ }
      if (typeof opts.onChange === "function") opts.onChange(t, { bounce: !!bounce });
    }

    function onPointerDown(kind) {
      return (e) => {
        const p = point(e);
        active = kind;
        startY = p.y;
        originT = t;
        sun.classList.remove("is-bouncing");
        moon.classList.remove("is-bouncing");
        const target = kind === "sun" ? sun : moon;
        target.classList.add("dragging");
        if (target.setPointerCapture && e.pointerId != null) {
          try { target.setPointerCapture(e.pointerId); } catch (_) { /* ignore */ }
        }
        sfx.unlock();
        sfx.pick(kind);
        sfx.startDrag(kind);
        e.preventDefault();
        e.stopPropagation();
      };
    }

    function onMove(e) {
      if (!active) return;
      const p = point(e);
      const rect = phone.getBoundingClientRect();
      if (rect.height < 1) return;
      const dyPct = ((p.y - startY) / rect.height) * 100;
      const span = SUN.hide.top - SUN.home.top;
      let next = originT;
      if (active === "sun") next = originT + dyPct / span;
      else next = originT - dyPct / span;
      applyT(next, false);
      e.preventDefault();
    }

    function onEnd() {
      if (!active) return;
      const kind = active;
      active = null;
      sun.classList.remove("dragging");
      moon.classList.remove("dragging");
      sfx.stopDrag();
      const started = originT >= SNAP ? 1 : 0;
      const before = t;
      const snapped = before >= SNAP ? 1 : 0;
      applyT(snapped, true);
      sfx.drop(kind);
      const moved = Math.abs(before - originT) > 0.001;
      if (moved && typeof opts.onSnap === "function") {
        opts.onSnap(snapped, kind, started);
      }
      if (bounceTimer) clearTimeout(bounceTimer);
      bounceTimer = setTimeout(() => {
        sun.classList.remove("is-bouncing");
        moon.classList.remove("is-bouncing");
      }, 600);
    }

    const onSunDown = onPointerDown("sun");
    const onMoonDown = onPointerDown("moon");
    sun.addEventListener("pointerdown", onSunDown);
    moon.addEventListener("pointerdown", onMoonDown);
    window.addEventListener("pointermove", onMove, { passive: false });
    window.addEventListener("pointerup", onEnd);
    window.addEventListener("pointercancel", onEnd);

    applyT(t, false);

    return {
      getT() { return t; },
      setT(u, bounce) { applyT(u, !!bounce); },
      destroy() {
        sun.removeEventListener("pointerdown", onSunDown);
        moon.removeEventListener("pointerdown", onMoonDown);
        window.removeEventListener("pointermove", onMove);
        window.removeEventListener("pointerup", onEnd);
        window.removeEventListener("pointercancel", onEnd);
        if (bounceTimer) clearTimeout(bounceTimer);
      },
    };
  }

  global.ToriSunMoonAnim = { mount, DEFAULTS };
})(typeof window !== "undefined" ? window : globalThis);
