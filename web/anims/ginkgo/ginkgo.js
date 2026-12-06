/**
 * 은행잎 — 나무에 달아 흔들기 · 잔디로 떨어뜨리기 · 다시 달기
 *
 *   const handle = ToriGinkgoAnim.mount({
 *     phone: '#cover',
 *     leaf: '#ginkgoLeaf',
 *     sfx, // { unlock, pick, startDrag, stopDrag, drop }
 *   });
 */
(function (global) {
  const DEFAULTS = {
    storageKey: "tori-cover-ginkgo-v3",
    hang: { left: 90, top: 48 },
    hangZone: { leftMin: 72, leftMax: 99, topMin: 32, topMax: 58 },
    // 떨어지면 오른쪽 나무 아래 잔디로 고정
    fall: { left: 84, top: 72 },
  };

  function el(ref) {
    if (!ref) return null;
    if (typeof ref === "string") return document.querySelector(ref);
    return ref;
  }

  function point(e) {
    if (e.touches && e.touches[0]) return { x: e.touches[0].clientX, y: e.touches[0].clientY };
    if (e.changedTouches && e.changedTouches[0]) {
      return { x: e.changedTouches[0].clientX, y: e.changedTouches[0].clientY };
    }
    return { x: e.clientX, y: e.clientY };
  }

  function inHangZone(left, top, zone) {
    return left >= zone.leftMin && left <= zone.leftMax
      && top >= zone.topMin && top <= zone.topMax;
  }

  function mount(options) {
    const opts = options || {};
    const phone = el(opts.phone);
    const leaf = el(opts.leaf);
    const sfx = opts.sfx || {
      unlock() {},
      pick() {},
      startDrag() {},
      stopDrag() {},
      drop() {},
    };
    if (!phone || !leaf) {
      return { destroy() {}, hang() {}, getState() { return null; } };
    }

    const KEY = opts.storageKey || DEFAULTS.storageKey;
    const HANG = Object.assign({}, DEFAULTS.hang, opts.hang || {});
    const FALL = Object.assign({}, DEFAULTS.fall, opts.fall || {});
    const ZONE = Object.assign({}, DEFAULTS.hangZone, opts.hangZone || {});

    let state = { mode: "hung", left: HANG.left, top: HANG.top };
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) {
        const saved = JSON.parse(raw);
        if (saved && (saved.mode === "hung" || saved.mode === "fallen")) {
          state = {
            mode: saved.mode,
            left: typeof saved.left === "number" ? saved.left : HANG.left,
            top: typeof saved.top === "number" ? saved.top : HANG.top,
          };
        }
      }
    } catch (_) { /* ignore */ }

    let active = false;
    let startX = 0;
    let startY = 0;
    let originLeft = 0;
    let originTop = 0;
    let snapTimer = null;

    function persist() {
      try {
        localStorage.setItem(KEY, JSON.stringify(state));
      } catch (_) { /* ignore */ }
    }

    function applyVisual() {
      leaf.classList.toggle("is-hung", state.mode === "hung");
      leaf.classList.toggle("is-fallen", state.mode === "fallen");
      leaf.style.left = `${state.left}%`;
      leaf.style.top = `${state.top}%`;
      if (state.mode === "hung") {
        leaf.style.transform = "";
      } else {
        leaf.style.transform = "translateX(-50%)";
      }
    }

    function emitChange(reason) {
      if (typeof opts.onChange === "function") {
        opts.onChange({ ...state }, reason || "change");
      }
    }

    function hang() {
      state = { mode: "hung", left: HANG.left, top: HANG.top };
      applyVisual();
      persist();
      emitChange("hang");
    }

    function onDown(e) {
      const p = point(e);
      active = true;
      startX = p.x;
      startY = p.y;
      originLeft = parseFloat(leaf.style.left) || state.left;
      originTop = parseFloat(leaf.style.top) || state.top;
      leaf.classList.remove("is-snapping", "is-falling");
      leaf.classList.add("dragging");
      leaf.classList.remove("is-hung");
      leaf.style.transform = "translateX(-50%)";
      if (leaf.setPointerCapture && e.pointerId != null) {
        try { leaf.setPointerCapture(e.pointerId); } catch (_) { /* ignore */ }
      }
      sfx.unlock();
      sfx.pick("ginkgo");
      sfx.startDrag("ginkgo");
      e.preventDefault();
      e.stopPropagation();
    }

    function onMove(e) {
      if (!active) return;
      const p = point(e);
      const rect = phone.getBoundingClientRect();
      if (rect.width < 1 || rect.height < 1) return;
      const dxPct = ((p.x - startX) / rect.width) * 100;
      const dyPct = ((p.y - startY) / rect.height) * 100;
      let left = originLeft + dxPct;
      let top = originTop + dyPct;
      left = Math.min(98, Math.max(2, left));
      top = Math.min(90, Math.max(8, top));
      leaf.style.left = `${left}%`;
      leaf.style.top = `${top}%`;
      e.preventDefault();
    }

    function onEnd() {
      if (!active) return;
      active = false;
      leaf.classList.remove("dragging");
      sfx.stopDrag();

      const left = parseFloat(leaf.style.left);
      const top = parseFloat(leaf.style.top);

      if (snapTimer) clearTimeout(snapTimer);

      const prevMode = state.mode;
      if (inHangZone(left, top, ZONE)) {
        leaf.classList.add("is-snapping");
        state = { mode: "hung", left: HANG.left, top: HANG.top };
        leaf.style.left = `${HANG.left}%`;
        leaf.style.top = `${HANG.top}%`;
        leaf.classList.add("is-hung");
        leaf.classList.remove("is-fallen");
        sfx.drop("ginkgo");
        snapTimer = setTimeout(() => {
          leaf.classList.remove("is-snapping");
          applyVisual();
        }, 420);
      } else {
        // 나무에 안 걸리면 오른쪽 나무 아래 잔디 고정 위치로
        leaf.classList.add("is-falling");
        state = { mode: "fallen", left: FALL.left, top: FALL.top };
        leaf.style.left = `${FALL.left}%`;
        leaf.style.top = `${FALL.top}%`;
        leaf.classList.remove("is-hung");
        leaf.classList.add("is-fallen");
        leaf.style.transform = "translateX(-50%)";
        sfx.drop("ginkgo");
        snapTimer = setTimeout(() => {
          leaf.classList.remove("is-falling", "is-snapping");
          applyVisual();
        }, 450);
      }
      persist();
      emitChange(prevMode === state.mode ? "move" : state.mode);
    }

    leaf.addEventListener("pointerdown", onDown);
    window.addEventListener("pointermove", onMove, { passive: false });
    window.addEventListener("pointerup", onEnd);
    window.addEventListener("pointercancel", onEnd);

    applyVisual();
    emitChange("init");

    return {
      hang,
      getState() { return { ...state }; },
      destroy() {
        leaf.removeEventListener("pointerdown", onDown);
        window.removeEventListener("pointermove", onMove);
        window.removeEventListener("pointerup", onEnd);
        window.removeEventListener("pointercancel", onEnd);
        if (snapTimer) clearTimeout(snapTimer);
      },
    };
  }

  global.ToriGinkgoAnim = { mount, DEFAULTS };
})(typeof window !== "undefined" ? window : globalThis);
