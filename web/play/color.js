(() => {
  const MAX_BUF_W = 800;
  const MAX_UNDO = 3;
  const PAPER = [255, 252, 247, 255];
  const LINE_LUMA = 155;
  const COLORS = [
    { id: "coral", hex: "#ff6b6b", label: "빨강" },
    { id: "orange", hex: "#ff9f43", label: "주황" },
    { id: "yellow", hex: "#ffd56a", label: "노랑" },
    { id: "mint", hex: "#6fe3b0", label: "연두" },
    { id: "sky", hex: "#5ec4ff", label: "하늘" },
    { id: "pink", hex: "#ff8fab", label: "분홍" },
    { id: "purple", hex: "#c77dff", label: "보라" },
    { id: "brown", hex: "#c48a4a", label: "갈색" },
    { id: "cream", hex: "#fff0c2", label: "크림" },
    { id: "black", hex: "#2d1e16", label: "검정" },
  ];
  const SIZE_LABELS = ["가늘게", "보통", "굵게", "아주 굵게"];
  const SIZE_SCALE = [0.014, 0.03, 0.052, 0.086];

  const picker = document.getElementById("picker");
  const paintView = document.getElementById("paintView");
  const pageGrid = document.getElementById("pageGrid");
  const canvasWrap = document.getElementById("canvasWrap");
  const fillCanvas = document.getElementById("fillCanvas");
  const inkCanvas = document.getElementById("inkCanvas");
  const paletteEl = document.getElementById("palette");
  const paintTitle = document.getElementById("paintTitle");
  const paintStatus = document.getElementById("paintStatus");
  const backPicker = document.getElementById("backPicker");
  const undoBtn = document.getElementById("undoBtn");
  const clearBtn = document.getElementById("clearBtn");
  const modesEl = document.getElementById("modes");
  const drawRow = document.getElementById("drawRow");
  const sizesEl = document.getElementById("sizes");

  const fillCtx = fillCanvas.getContext("2d", { willReadFrequently: true });
  const inkCtx = inkCanvas.getContext("2d");

  let pages = [];
  let activePage = null;
  let barrier = null;
  let bufW = 0;
  let bufH = 0;
  let color = COLORS[5];
  let tool = "paint";
  let sizeIndex = 1;
  let undoStack = [];
  let busy = false;
  let stroking = false;
  let strokeX = 0;
  let strokeY = 0;

  function sfx(name) {
    if (!window.PlaySfx) return;
    if (typeof window.PlaySfx.unlock === "function") window.PlaySfx.unlock();
    if (typeof window.PlaySfx[name] === "function") window.PlaySfx[name]();
  }

  function hexToRgba(hex) {
    const h = hex.replace("#", "");
    const n = h.length === 3
      ? h.split("").map((c) => parseInt(c + c, 16))
      : [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
    return [n[0], n[1], n[2], 255];
  }

  function luma(r, g, b) {
    return 0.299 * r + 0.587 * g + 0.114 * b;
  }

  function loadImage(src) {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.decoding = "async";
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error(src));
      img.src = src;
    });
  }

  function wantsColorSpread() {
    const w = window.innerWidth || 0;
    const h = window.innerHeight || 0;
    if (w >= 1100) return true;
    return w > h;
  }

  function portraitFrame() {
    const vw = window.innerWidth || 360;
    const vh = window.innerHeight || 640;
    const landscapeWide = vw >= 900 || (vw > vh && vw >= 740);
    const gutter = vw >= 1280 ? 32 : landscapeWide ? 24 : (vw / Math.max(vh, 1) >= 10 / 16 || vw >= 700) ? 16 : 0;
    let maxW = Infinity;
    if (vw >= 1280) maxW = 520;
    else if (landscapeWide) maxW = 480;
    const innerW = Math.max(1, vw - gutter * 2);
    const innerH = Math.max(1, vh - gutter * 2);
    let phoneW = Math.min(innerW, innerH * 9 / 16, maxW);
    let phoneH = phoneW * 16 / 9;
    if (phoneH > innerH) {
      phoneH = innerH;
      phoneW = phoneH * 9 / 16;
    }
    return { phoneW, phoneH };
  }

  function layoutFrame() {
    const spread = wantsColorSpread() && !paintView.hidden;
    const game = document.getElementById("game");
    game.classList.toggle("is-color-spread", spread);
    if (!spread) {
      game.style.width = "";
      game.style.height = "";
      return;
    }
    const { phoneW, phoneH } = portraitFrame();
    const gap = 18;
    let width = phoneW * 2 + gap;
    let height = phoneH;
    const maxW = Math.max(320, (window.innerWidth || width) - 24);
    const maxH = Math.max(320, (window.innerHeight || height) - 24);
    if (width > maxW) {
      const scale = maxW / width;
      width = maxW;
      height *= scale;
    }
    if (height > maxH) {
      const scale = maxH / height;
      height *= scale;
      width *= scale;
    }
    game.style.width = `${Math.round(width)}px`;
    game.style.height = `${Math.round(height)}px`;
  }

  function showPicker() {
    activePage = null;
    barrier = null;
    undoStack = [];
    paintView.hidden = true;
    picker.hidden = false;
    paintStatus.textContent = statusText();
    layoutFrame();
  }

  function statusText() {
    if (tool === "crayon") return "색을 고르고, 그려!";
    if (tool === "eraser") return "지우고 싶은 곳을 문질러!";
    return "색을 고르고, 영역을 톡!";
  }

  function statusTextFor(page) {
    if (page && page.blank) {
      if (tool === "crayon") return "크래용으로 그려!";
      if (tool === "eraser") return "지우고 싶은 곳을 문질러!";
      return "그림 안에 톡! 또는 전체를 칠해!";
    }
    return statusText();
  }

  function showPaint(page) {
    picker.hidden = true;
    paintView.hidden = false;
    paintTitle.textContent = page.title;
    paintStatus.textContent = statusTextFor(page);
    layoutFrame();
  }

  function brushRadius() {
    const base = Math.min(bufW, bufH) || 240;
    return Math.max(5, Math.round(base * SIZE_SCALE[sizeIndex]));
  }

  function inkColor() {
    return tool === "eraser" ? "#fffcf7" : color.hex;
  }

  function setTool(next) {
    tool = next;
    paintView.classList.toggle("is-draw", tool !== "paint");
    // 크래용·지우개 선택 시 굵기 창 잠깐 표시 (고르면 닫힘)
    drawRow.hidden = tool === "paint";
    [...modesEl.children].forEach((btn) => {
      const on = btn.dataset.tool === tool;
      btn.classList.toggle("is-on", on);
      btn.setAttribute("aria-pressed", on ? "true" : "false");
    });
    if (activePage) paintStatus.textContent = statusTextFor(activePage);
    fitCanvasCss();
  }

  function renderSizes() {
    sizesEl.innerHTML = "";
    SIZE_LABELS.forEach((label, index) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "color-size-btn" + (index === sizeIndex ? " is-on" : "");
      btn.dataset.size = String(index);
      btn.setAttribute("aria-label", label);
      btn.setAttribute("aria-pressed", index === sizeIndex ? "true" : "false");
      btn.innerHTML = "<i></i>";
      btn.addEventListener("click", () => {
        sizeIndex = index;
        [...sizesEl.children].forEach((el) => {
          const on = el === btn;
          el.classList.toggle("is-on", on);
          el.setAttribute("aria-pressed", on ? "true" : "false");
        });
        drawRow.hidden = true;
        fitCanvasCss();
        sfx("tap");
      });
      sizesEl.appendChild(btn);
    });
  }

  function renderPalette() {
    paletteEl.innerHTML = "";
    COLORS.forEach((c) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "color-swatch";
      btn.style.setProperty("--swatch", c.hex);
      btn.setAttribute("role", "option");
      btn.setAttribute("aria-label", c.label);
      btn.setAttribute("aria-selected", c.id === color.id ? "true" : "false");
      if (c.id === color.id) btn.classList.add("is-on");
      btn.addEventListener("click", () => {
        color = c;
        [...paletteEl.children].forEach((el) => {
          el.classList.toggle("is-on", el === btn);
          el.setAttribute("aria-selected", el === btn ? "true" : "false");
        });
        sfx("tap");
      });
      paletteEl.appendChild(btn);
    });
  }

  function renderPageGrid() {
    pageGrid.innerHTML = "";
    pages.forEach((page) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "color-page-card" + (page.blank ? " is-blank" : "");
      btn.innerHTML =
        `<img src="${page.thumb}?v=c31" alt="" decoding="async" draggable="false" />` +
        `<span>${page.title}</span>`;
      btn.addEventListener("click", () => openPage(page));
      pageGrid.appendChild(btn);
    });
  }

  function emptyBarrier() {
    inkCtx.clearRect(0, 0, bufW, bufH);
    return new Uint8Array(bufW * bufH);
  }

  function sizeBuffers(img) {
    const wrapW = Math.max(120, canvasWrap.clientWidth || fillCanvas.parentElement.clientWidth);
    const wrapH = Math.max(160, canvasWrap.clientHeight || 320);
    const cssW = Math.min(wrapW, MAX_BUF_W);
    const cssH = Math.min(wrapH, (cssW * img.naturalHeight) / img.naturalWidth);
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    let w = Math.round(cssW * dpr);
    let h = Math.round(cssH * dpr);
    if (w > MAX_BUF_W) {
      const s = MAX_BUF_W / w;
      w = MAX_BUF_W;
      h = Math.round(h * s);
    }
    bufW = w;
    bufH = h;
    [fillCanvas, inkCanvas].forEach((c) => {
      c.width = w;
      c.height = h;
    });
    fitCanvasCss();
  }

  function fitCanvasCss() {
    if (!bufW || !bufH || paintView.hidden) return;
    const wrapW = canvasWrap.clientWidth;
    const wrapH = canvasWrap.clientHeight;
    if (!(wrapW > 0) || !(wrapH > 0)) return;
    const scale = Math.min(wrapW / bufW, wrapH / bufH);
    const cssW = Math.max(1, Math.floor(bufW * scale));
    const cssH = Math.max(1, Math.floor(bufH * scale));
    [fillCanvas, inkCanvas].forEach((c) => {
      c.style.width = `${cssW}px`;
      c.style.height = `${cssH}px`;
    });
  }

  function buildBarrierAndInk(img) {
    const tmp = document.createElement("canvas");
    tmp.width = bufW;
    tmp.height = bufH;
    const tctx = tmp.getContext("2d", { willReadFrequently: true });
    tctx.fillStyle = "#fffcf7";
    tctx.fillRect(0, 0, bufW, bufH);
    tctx.drawImage(img, 0, 0, bufW, bufH);
    const { data } = tctx.getImageData(0, 0, bufW, bufH);
    const raw = new Uint8Array(bufW * bufH);
    const ink = inkCtx.createImageData(bufW, bufH);
    for (let i = 0, p = 0; i < data.length; i += 4, p += 1) {
      const isLine = luma(data[i], data[i + 1], data[i + 2]) < LINE_LUMA;
      raw[p] = isLine ? 1 : 0;
      if (isLine) {
        ink.data[i] = 40;
        ink.data[i + 1] = 28;
        ink.data[i + 2] = 20;
        ink.data[i + 3] = 255;
      }
    }
    // 장벽 3px 팽창 — 스케치 미세 틈으로 색이 새는 것 완화
    const mask = new Uint8Array(bufW * bufH);
    for (let y = 0; y < bufH; y += 1) {
      for (let x = 0; x < bufW; x += 1) {
        let hit = 0;
        for (let dy = -3; dy <= 3 && !hit; dy += 1) {
          for (let dx = -3; dx <= 3; dx += 1) {
            const nx = x + dx;
            const ny = y + dy;
            if (nx < 0 || ny < 0 || nx >= bufW || ny >= bufH) continue;
            if (raw[ny * bufW + nx]) {
              hit = 1;
              break;
            }
          }
        }
        mask[y * bufW + x] = hit;
      }
    }
    inkCtx.clearRect(0, 0, bufW, bufH);
    inkCtx.putImageData(ink, 0, 0);
    return mask;
  }

  function paintPaper() {
    fillCtx.fillStyle = `rgba(${PAPER[0]},${PAPER[1]},${PAPER[2]},1)`;
    fillCtx.fillRect(0, 0, bufW, bufH);
  }

  function pushUndo() {
    try {
      const snap = fillCtx.getImageData(0, 0, bufW, bufH);
      undoStack.push(snap);
      if (undoStack.length > MAX_UNDO) undoStack.shift();
    } catch (_) {
      undoStack = [];
    }
  }

  function floodFill(sx, sy, rgba) {
    if (!barrier || sx < 0 || sy < 0 || sx >= bufW || sy >= bufH) return false;
    if (barrier[sy * bufW + sx]) return false;

    const img = fillCtx.getImageData(0, 0, bufW, bufH);
    const data = img.data;
    const i0 = (sy * bufW + sx) * 4;
    const tr = data[i0];
    const tg = data[i0 + 1];
    const tb = data[i0 + 2];
    const ta = data[i0 + 3];
    if (tr === rgba[0] && tg === rgba[1] && tb === rgba[2] && ta === rgba[3]) return false;

    const match = (idx) =>
      data[idx] === tr && data[idx + 1] === tg && data[idx + 2] === tb && data[idx + 3] === ta;

    const stack = [sx, sy];
    let painted = 0;
    const maxPaint = bufW * bufH;

    while (stack.length && painted < maxPaint) {
      const y = stack.pop();
      const x = stack.pop();
      if (x < 0 || y < 0 || x >= bufW || y >= bufH) continue;
      const p = y * bufW + x;
      if (barrier[p]) continue;
      const idx = p * 4;
      if (!match(idx)) continue;
      data[idx] = rgba[0];
      data[idx + 1] = rgba[1];
      data[idx + 2] = rgba[2];
      data[idx + 3] = rgba[3];
      painted += 1;
      stack.push(x + 1, y, x - 1, y, x, y + 1, x, y - 1);
    }

    if (painted > 0) fillCtx.putImageData(img, 0, 0);
    return painted > 0;
  }

  async function openPage(page) {
    if (busy) return;
    busy = true;
    sfx("tap");
    paintStatus.textContent = "그림 불러오는 중…";
    showPaint(page);
    try {
      const img = await loadImage(`${page.sketch}?v=c31`);
      activePage = page;
      sizeBuffers(img);
      if (page.blank) {
        barrier = emptyBarrier();
        setTool("crayon");
      } else {
        barrier = buildBarrierAndInk(img);
        setTool("paint");
      }
      paintPaper();
      undoStack = [];
      paintStatus.textContent = statusTextFor(page);
    } catch (_) {
      paintStatus.textContent = "그림을 불러오지 못했어요.";
      showPicker();
    }
    busy = false;
  }

  function eventToBuf(e, rounded) {
    const rect = fillCanvas.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / Math.max(rect.width, 1)) * bufW;
    const y = ((e.clientY - rect.top) / Math.max(rect.height, 1)) * bufH;
    if (rounded) return { x: Math.floor(x), y: Math.floor(y) };
    return { x, y };
  }

  function dab(x, y) {
    const radius = brushRadius();
    fillCtx.save();
    fillCtx.fillStyle = inkColor();
    fillCtx.beginPath();
    fillCtx.arc(x, y, radius, 0, Math.PI * 2);
    fillCtx.fill();
    fillCtx.restore();
  }

  function drawSegment(x0, y0, x1, y1) {
    fillCtx.save();
    fillCtx.lineCap = "round";
    fillCtx.lineJoin = "round";
    fillCtx.strokeStyle = inkColor();
    fillCtx.lineWidth = brushRadius() * 2;
    fillCtx.beginPath();
    fillCtx.moveTo(x0, y0);
    fillCtx.lineTo(x1, y1);
    fillCtx.stroke();
    fillCtx.restore();
  }

  function onPointerDown(e) {
    if (!activePage || busy || !barrier) return;
    if (e.button != null && e.button !== 0) return;
    e.preventDefault();
    try { fillCanvas.setPointerCapture(e.pointerId); } catch (_) { /* ignore */ }
    if (tool === "paint") {
      const { x, y } = eventToBuf(e, true);
      pushUndo();
      const ok = floodFill(x, y, hexToRgba(color.hex));
      if (ok) sfx("tap");
      else if (undoStack.length) undoStack.pop();
      return;
    }
    const pt = eventToBuf(e, false);
    pushUndo();
    stroking = true;
    strokeX = pt.x;
    strokeY = pt.y;
    dab(pt.x, pt.y);
    sfx("tap");
  }

  function onPointerMove(e) {
    if (!stroking || tool === "paint") return;
    e.preventDefault();
    const list = typeof e.getCoalescedEvents === "function" ? e.getCoalescedEvents() : null;
    const events = list && list.length ? list : [e];
    events.forEach((ev) => {
      const pt = eventToBuf(ev, false);
      drawSegment(strokeX, strokeY, pt.x, pt.y);
      strokeX = pt.x;
      strokeY = pt.y;
    });
  }

  function onPointerUp(e) {
    if (!stroking) return;
    stroking = false;
    try { fillCanvas.releasePointerCapture(e.pointerId); } catch (_) { /* ignore */ }
  }

  fillCanvas.addEventListener("pointerdown", onPointerDown);
  fillCanvas.addEventListener("pointermove", onPointerMove);
  fillCanvas.addEventListener("pointerup", onPointerUp);
  fillCanvas.addEventListener("pointercancel", onPointerUp);

  modesEl.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-tool]");
    if (!btn) return;
    const next = btn.dataset.tool;
    if (stroking) stroking = false;
    // 같은 크래용·지우개 다시 탭 → 굵기 창만 다시 열기
    if (next === tool) {
      if (tool !== "paint") {
        drawRow.hidden = !drawRow.hidden;
        fitCanvasCss();
        sfx("tap");
      }
      return;
    }
    setTool(next);
    sfx("tap");
  });

  backPicker.addEventListener("click", () => {
    sfx("tap");
    showPicker();
  });

  undoBtn.addEventListener("click", () => {
    if (!undoStack.length) return;
    const snap = undoStack.pop();
    fillCtx.putImageData(snap, 0, 0);
    sfx("tap");
  });

  clearBtn.addEventListener("click", () => {
    if (!activePage) return;
    pushUndo();
    paintPaper();
    sfx("tap");
  });

  window.addEventListener("resize", () => {
    layoutFrame();
    if (!activePage || busy) return;
    fitCanvasCss();
  });

  async function init() {
    renderPalette();
    renderSizes();
    setTool("paint");
    try {
      const res = await fetch(`./coloring/catalog.json?v=c31`);
      const data = await res.json();
      pages = Array.isArray(data.pages) ? data.pages : [];
    } catch (_) {
      pages = [];
    }
    renderPageGrid();
    if (window.PlayShared && typeof window.PlayShared.bindMenuHaptics === "function") {
      window.PlayShared.bindMenuHaptics(document.getElementById("game"), "a.back-link, button.back-link, button.color-page-card, button.color-swatch, button.color-tool-btn, button.color-mode-btn, button.color-size-btn");
    }
  }

  init();
})();
