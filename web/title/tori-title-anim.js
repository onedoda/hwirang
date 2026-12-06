/**
 * 토리와 친구들 — 타이틀 애니 재사용 모듈
 *
 * 사용:
 *   const handle = ToriTitleAnim.mount(document.querySelector('#slot'), {
 *     assetBase: './assets/',   // 이미지 폴더 (끝 / 권장)
 *   });
 *   handle.destroy();
 */
(function (global) {
  const LAYOUT = {
    o: { l: 0.01960784, t: 0.62592593, w: 0.17948718, h: 0.25185185 },
    yoni: { l: 0.59276018, t: 0.62592593, w: 0.15233786, h: 0.27037037 },
    gems: { l: 0.33333333, t: 0.2037037, w: 0.15535445, h: 0.15925926 },
  };

  const TITLE_LOOP_MS = 4800;
  const T_MORPH_IN0 = 0.04;
  const T_MORPH_IN1 = 0.16;
  const T_HOLD_END = 0.66;
  const T_MORPH_OUT1 = 0.8;

  function joinUrl(base, file) {
    if (!base) return file;
    return base.endsWith("/") ? base + file : base + "/" + file;
  }

  function applyBox(el, box) {
    if (!el || !box) return;
    el.style.left = `${box.l * 100}%`;
    el.style.top = `${box.t * 100}%`;
    el.style.width = `${box.w * 100}%`;
    el.style.height = `${box.h * 100}%`;
  }

  function easeInOut(t) {
    return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
  }

  function smileAmount(cycleT) {
    if (cycleT < T_MORPH_IN0) return 0;
    if (cycleT < T_MORPH_IN1) {
      return easeInOut((cycleT - T_MORPH_IN0) / (T_MORPH_IN1 - T_MORPH_IN0));
    }
    if (cycleT < T_HOLD_END) return 1;
    if (cycleT < T_MORPH_OUT1) {
      return 1 - easeInOut((cycleT - T_HOLD_END) / (T_MORPH_OUT1 - T_HOLD_END));
    }
    return 0;
  }

  function loadImage(src) {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error("image load failed: " + src));
      img.src = src;
    });
  }

  function drawBentO(ctx, smile, progress, outW, outH) {
    const sw = smile.width;
    const sh = smile.height;
    const p = Math.min(1, Math.max(0, progress));
    const join = 36;
    const flatten = 1 - p;
    // 평평할 때 아래로 펴고, 미소일 때 끝획을 더 위로 올려 대비를 키움
    // (위쪽 ㅌ·ㄹ은 슬롯 overflow:hidden + join 이하만 이동으로 보호)
    const downAmp = sh * 0.22 * flatten;
    const upAmp = sh * 0.18 * p;

    ctx.imageSmoothingEnabled = true;
    ctx.clearRect(0, 0, Math.ceil(outW) + 2, Math.ceil(outH) + 2);

    if (downAmp < 0.5 && upAmp < 0.5) {
      ctx.drawImage(smile, 0, 0, outW, outH);
      return;
    }

    // 정수 열 이동만 사용 (서브픽셀 이중기록 → 검은/흰 잔상 방지)
    const upPad = Math.ceil(upAmp) + 2;
    const downPad = Math.ceil(downAmp) + 2;
    const off = document.createElement("canvas");
    off.width = sw;
    off.height = sh + upPad + downPad;
    const octx = off.getContext("2d", { willReadFrequently: true });
    octx.clearRect(0, 0, off.width, off.height);
    octx.drawImage(smile, 0, upPad);
    const src = octx.getImageData(0, upPad, sw, sh);
    const srcData = src.data;
    const dstImg = octx.createImageData(sw, off.height);
    const dst = dstImg.data;

    for (let x = 0; x < sw; x++) {
      const u = sw <= 1 ? 0 : (x / (sw - 1)) * 2 - 1;
      // 끝으로 갈수록 더 크게 (입꼬리 강조)
      const bend = Math.pow(Math.abs(u), 1.85);
      const shift = Math.round((downAmp - upAmp) * bend);
      for (let y = 0; y < sh; y++) {
        const si = (y * sw + x) * 4;
        if (srcData[si + 3] < 8) continue;
        let w = 0;
        if (y >= join) w = 1;
        else if (y >= join - 3) w = (y - (join - 3)) / 3;
        const yy = y + upPad + Math.round(shift * w);
        if (yy < 0 || yy >= off.height) continue;
        const di = (yy * sw + x) * 4;
        // 덮어쓰기(블렌드 없음) — 잔상/이중 외곽선 방지
        dst[di] = srcData[si];
        dst[di + 1] = srcData[si + 1];
        dst[di + 2] = srcData[si + 2];
        dst[di + 3] = srcData[si + 3];
      }
    }

    octx.clearRect(0, 0, off.width, off.height);
    octx.putImageData(dstImg, 0, 0);
    // 슬롯 높이에 맞춰 위는 고정, 위/아래 여분은 잘림(overflow:hidden)
    ctx.drawImage(off, 0, upPad, sw, sh, 0, 0, outW, outH);
  }

  function buildDom(assetBase) {
    const root = document.createElement("div");
    root.className = "tti-root";
    root.setAttribute("aria-label", "토리와 친구들");
    root.innerHTML = `
      <img class="tti-base" alt="토리와 친구들" draggable="false" />
      <div class="tti-part tti-o-slot">
        <canvas class="tti-o-morph" aria-hidden="true"></canvas>
      </div>
      <div class="tti-part tti-gems" aria-hidden="true">
        <span class="tti-spark s1"></span>
        <span class="tti-spark s2"></span>
        <span class="tti-spark s3"></span>
      </div>
      <img class="tti-part tti-yoni" alt="" draggable="false" />
    `;
    root.querySelector(".tti-base").src = joinUrl(assetBase, "title_base_holes.png") + "?v=hole5";
    root.querySelector(".tti-yoni").src = joinUrl(assetBase, "title_yoni_from_title.png");
    return root;
  }

  async function startMorph(root, assetBase) {
    const canvas = root.querySelector(".tti-o-morph");
    const slot = root.querySelector(".tti-o-slot");
    if (!canvas || !slot) return () => {};

    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const smile = await loadImage(joinUrl(assetBase, "title_o_from_title.png") + "?v=soft3");
    const ctx = canvas.getContext("2d", { alpha: true });
    let start = performance.now();
    let raf = 0;
    let alive = true;

    function resize() {
      const rect = slot.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const cssW = Math.max(1, rect.width);
      const cssH = Math.max(1, rect.height);
      canvas.width = Math.round(cssW * dpr);
      canvas.height = Math.round(cssH * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      return { cssW, cssH };
    }

    let metrics = resize();
    const onResize = () => { metrics = resize(); };
    window.addEventListener("resize", onResize);

    function frame(now) {
      if (!alive) return;
      const { cssW, cssH } = metrics;
      const t = reduce ? 1 : ((now - start) % TITLE_LOOP_MS) / TITLE_LOOP_MS;
      const amount = reduce ? 1 : smileAmount(t);
      drawBentO(ctx, smile, amount, cssW, cssH);
      if (!reduce) raf = requestAnimationFrame(frame);
    }

    raf = requestAnimationFrame(frame);

    return function stop() {
      alive = false;
      if (raf) cancelAnimationFrame(raf);
      window.removeEventListener("resize", onResize);
    };
  }

  /**
   * @param {Element|string} target 마운트할 요소 또는 선택자
   * @param {{ assetBase?: string, className?: string }} [options]
   * @returns {{ el: HTMLElement, destroy: Function, restart: Function }}
   */
  function mount(target, options) {
    const el = typeof target === "string" ? document.querySelector(target) : target;
    if (!el) throw new Error("ToriTitleAnim.mount: target not found");

    const opts = options || {};
    const assetBase = opts.assetBase != null ? opts.assetBase : "./assets/";

    const root = buildDom(assetBase);
    if (opts.className) root.classList.add(opts.className);

    // CSS에 있는 기본 좌표 + 인라인으로 한 번 더 고정 (file:// 안전)
    applyBox(root.querySelector(".tti-o-slot"), LAYOUT.o);
    applyBox(root.querySelector(".tti-yoni"), LAYOUT.yoni);
    applyBox(root.querySelector(".tti-gems"), LAYOUT.gems);

    el.innerHTML = "";
    el.appendChild(root);

    let stopMorph = () => {};
    let destroyed = false;

    const ready = startMorph(root, assetBase).then((stop) => {
      if (destroyed) {
        stop();
        return;
      }
      stopMorph = stop;
    }).catch((err) => {
      console.error("ToriTitleAnim morph failed", err);
    });

    return {
      el: root,
      ready,
      destroy() {
        destroyed = true;
        stopMorph();
        if (root.parentNode) root.parentNode.removeChild(root);
      },
      async restart() {
        stopMorph();
        stopMorph = await startMorph(root, assetBase);
      },
    };
  }

  global.ToriTitleAnim = { mount, LAYOUT, TITLE_LOOP_MS };
})(typeof window !== "undefined" ? window : globalThis);
