(() => {
  /* 북·나레이션 자산 버전 — index.html ?v= 와 동일하게 유지 */
  const CACHE_BUST = "b40";
  const STORY_HUB = "/web/story/";
  const COVER_HOME = "/";
  const TURN_MS = 1320;
  const SETTLE_MS = 220;

  /* 이전(b34) 질감 복귀 + 채움만 조금 더 */
  const CRAYON_FILTER_SVG = `
<svg class="svg-filters" aria-hidden="true" focusable="false" width="0" height="0" style="position:absolute;overflow:hidden">
  <defs>
    <filter id="crayonText" x="-10%" y="-10%" width="120%" height="120%" color-interpolation-filters="sRGB">
      <feTurbulence type="fractalNoise" baseFrequency="2.1 2.6" numOctaves="2" seed="41" stitchTiles="noStitch" result="jit"/>
      <feDisplacementMap in="SourceGraphic" in2="jit" scale="0.55" xChannelSelector="R" yChannelSelector="B" result="base"/>

      <feTurbulence type="turbulence" baseFrequency="0.9 1.4" numOctaves="3" seed="67" stitchTiles="noStitch" result="blob"/>
      <feTurbulence type="fractalNoise" baseFrequency="2.0 0.9" numOctaves="2" seed="13" stitchTiles="noStitch" result="grain"/>
      <feBlend in="blob" in2="grain" mode="multiply" result="mix"/>
      <feColorMatrix in="mix" type="luminanceToAlpha" result="mixA"/>
      <feComponentTransfer in="mixA" result="cover">
        <feFuncA type="gamma" amplitude="1.02" exponent="0.72" offset="0.4"/>
      </feComponentTransfer>
      <feComposite in="base" in2="cover" operator="in" result="patched"/>

      <feTurbulence type="fractalNoise" baseFrequency="2.8 0.4" numOctaves="2" seed="88" stitchTiles="noStitch" result="scratch"/>
      <feColorMatrix in="scratch" type="luminanceToAlpha" result="scratchA"/>
      <feComponentTransfer in="scratchA" result="scratchMask">
        <feFuncA type="gamma" amplitude="1" exponent="0.48" offset="0.52"/>
      </feComponentTransfer>
      <feComposite in="patched" in2="scratchMask" operator="in" result="crayon"/>

      <feComponentTransfer in="crayon">
        <feFuncA type="linear" slope="1.32" intercept="0"/>
      </feComponentTransfer>
    </filter>
  </defs>
</svg>`;

  function ensureCrayonFilter() {
    document.querySelectorAll(".svg-filters").forEach((node) => node.remove());
    document.body.insertAdjacentHTML("afterbegin", CRAYON_FILTER_SVG);
  }

  /** @typedef {{ id: string, kind: "custom"|"scene", title?: string, url?: string, text?: string, prev?: string|null, next?: string|null, assetBase?: string, layers?: Array<any>, caption?: any, blank?: boolean }} BookPage */

  function qs(name) {
    return new URLSearchParams(location.search).get(name);
  }

  function resolveBase() {
    const scripts = document.getElementsByTagName("script");
    for (let i = scripts.length - 1; i >= 0; i--) {
      const src = scripts[i].src || "";
      if (/book\.js(\?|$)/.test(src)) {
        return src.replace(/engine\/book\.js(\?.*)?$/, "");
      }
    }
    return new URL("./", location.href).href.replace(/\/?$/, "/");
  }

  const BOOK_BASE = resolveBase();

  async function fetchJson(url) {
    const res = await fetch(url, { cache: "no-store" });
    if (!res.ok) throw new Error(`fetch failed: ${url} (${res.status})`);
    return res.json();
  }

  function pageUrl(id) {
    return `${BOOK_BASE}pages/${id}.json?v=${CACHE_BUST}`;
  }

  function assetUrl(page, src) {
    if (!src) return "";
    if (/^(https?:)?\/\//.test(src) || src.startsWith("/")) return src;
    const base = page.assetBase
      ? new URL(page.assetBase, BOOK_BASE).href
      : `${BOOK_BASE}assets/${page.id}/`;
    const joined = new URL(src.replace(/^\.\//, ""), base.endsWith("/") ? base : `${base}/`).href;
    return `${joined}${joined.includes("?") ? "&" : "?"}v=${CACHE_BUST}`;
  }

  function packAsset(pack, file) {
    const base = new URL(`${pack}/assets/`, new URL("../anims/", BOOK_BASE).href).href;
    const joined = new URL(file, base).href;
    return `${joined}${joined.includes("?") ? "&" : "?"}v=${CACHE_BUST}`;
  }

  function applyPos(el, pos) {
    if (!pos) return;
    if (pos.left != null) el.style.left = `${pos.left}%`;
    if (pos.top != null) el.style.top = `${pos.top}%`;
    if (pos.width != null) el.style.width = `${pos.width}%`;
    if (pos.height != null) el.style.height = `${pos.height}%`;
  }

  function renderToriPack(layer) {
    const wrap = document.createElement("div");
    wrap.className = "book-layer book-pack book-pack-tori";
    wrap.dataset.role = layer.role || "char";
    wrap.dataset.layerId = layer.id || "tori";
    wrap.style.zIndex = String(layer.z || 2);
    applyPos(wrap, layer.pos);

    const root = document.createElement("div");
    root.className = "tori";

    const earL = document.createElement("img");
    earL.className = "tori-ear tori-ear-l";
    earL.alt = "";
    earL.draggable = false;
    earL.decoding = "async";
    earL.src = packAsset("tori", "layer_tori_ear_l.png");

    const earR = document.createElement("img");
    earR.className = "tori-ear tori-ear-r";
    earR.alt = "";
    earR.draggable = false;
    earR.decoding = "async";
    earR.src = packAsset("tori", "layer_tori_ear_r.png");

    const face = document.createElement("img");
    face.className = "tori-face";
    face.alt = layer.alt || "토리";
    face.draggable = false;
    face.decoding = "async";
    face.src = packAsset("tori", "layer_tori.png");

    root.append(earL, earR, face);
    wrap.appendChild(root);
    return wrap;
  }

  function renderYeppeuniPack(layer) {
    const wrap = document.createElement("div");
    wrap.className = "book-layer book-pack book-pack-yeppeuni";
    wrap.dataset.role = layer.role || "char";
    wrap.dataset.layerId = layer.id || "yeppeuni";
    wrap.style.zIndex = String(layer.z || 2);
    applyPos(wrap, layer.pos);

    const root = document.createElement("div");
    root.className = "yeppeuni";

    const face = document.createElement("img");
    face.className = "yeppeuni-face";
    face.alt = layer.alt || "예쁜이";
    face.draggable = false;
    face.decoding = "async";
    face.src = packAsset("yeppeuni", "layer_yeppeuni.png");

    root.appendChild(face);
    wrap.appendChild(root);
    return wrap;
  }

  function renderLayer(page, layer, opts) {
    if (layer.pack === "tori") {
      const el = renderToriPack(layer);
      if (opts.interactive && layer.draggable && opts.phone) {
        el.dataset.draggable = "true";
        setupDrag(el, opts.phone);
      }
      return el;
    }
    if (layer.pack === "yeppeuni") {
      const el = renderYeppeuniPack(layer);
      if (opts.interactive && layer.draggable && opts.phone) {
        el.dataset.draggable = "true";
        setupDrag(el, opts.phone);
      }
      return el;
    }

    const role = layer.role || (layer.id === "bg" ? "bg" : "prop");
    const el = document.createElement("img");
    el.className = "book-layer";
    el.dataset.role = role;
    el.dataset.layerId = layer.id || "";
    el.alt = layer.alt || "";
    el.draggable = false;
    el.decoding = "async";
    el.src = assetUrl(page, layer.src);
    el.style.zIndex = String(layer.z || 0);
    if (role !== "bg") applyPos(el, layer.pos);
    applyAnims(el, layer.anims);
    if (opts.interactive && layer.draggable && opts.phone) {
      el.dataset.draggable = "true";
      setupDrag(el, opts.phone);
    }
    return el;
  }

  function renderHeading(heading) {
    if (!heading) return null;
    const box = document.createElement("div");
    box.className = "book-heading";
    if (typeof heading === "string") {
      const title = document.createElement("h1");
      title.className = "book-heading-title";
      title.textContent = heading;
      box.appendChild(title);
      return box;
    }
    if (heading.eyebrow) {
      const ep = document.createElement("p");
      ep.className = "book-heading-ep";
      ep.textContent = heading.eyebrow;
      box.appendChild(ep);
    }
    const lines = Array.isArray(heading.lines)
      ? heading.lines
      : Array.isArray(heading.title)
        ? heading.title
        : heading.title
          ? [heading.title]
          : [];
    if (lines.length) {
      const title = document.createElement("h1");
      title.className = "book-heading-title";
      lines.forEach((line, index) => {
        const row = document.createElement("span");
        row.className = `book-heading-line book-heading-line-${index + 1}${
          index === lines.length - 1 ? " is-emphasis" : ""
        }`;
        row.textContent = line;
        title.appendChild(row);
      });
      box.appendChild(title);
    }
    return box;
  }

  function hrefFor(id) {
    if (!id) return null;
    if (id === "cover") return "/";
    if (id === "story" || id === "story-hub") return STORY_HUB;
    return `./?p=${encodeURIComponent(id)}`;
  }

  function applyAnims(el, anims) {
    if (!anims || !anims.length) return;
    anims.forEach((name) => {
      if (!name) return;
      el.classList.add(`anim-${name}`);
    });
  }

  function setupDrag(el, phone) {
    let active = false;
    let startX = 0;
    let startY = 0;
    let originLeft = 0;
    let originTop = 0;

    function point(e) {
      if (e.touches && e.touches[0]) return { x: e.touches[0].clientX, y: e.touches[0].clientY };
      return { x: e.clientX, y: e.clientY };
    }

    el.addEventListener("pointerdown", (e) => {
      active = true;
      el.classList.add("dragging");
      const p = point(e);
      startX = p.x;
      startY = p.y;
      originLeft = parseFloat(el.style.left) || 0;
      originTop = parseFloat(el.style.top) || 0;
      try { el.setPointerCapture(e.pointerId); } catch (_) { /* ignore */ }
      e.preventDefault();
      e.stopPropagation();
    });

    el.addEventListener("pointermove", (e) => {
      if (!active) return;
      const p = point(e);
      const rect = phone.getBoundingClientRect();
      if (rect.width < 1 || rect.height < 1) return;
      const left = originLeft + ((p.x - startX) / rect.width) * 100;
      const top = originTop + ((p.y - startY) / rect.height) * 100;
      el.style.left = `${Math.min(88, Math.max(-8, left))}%`;
      el.style.top = `${Math.min(88, Math.max(-8, top))}%`;
      e.preventDefault();
    });

    const end = () => {
      if (!active) return;
      active = false;
      el.classList.remove("dragging");
    };
    el.addEventListener("pointerup", end);
    el.addEventListener("pointercancel", end);
  }

  function showError(phone, message, linkHref, linkLabel) {
    phone.innerHTML = "";
    const box = document.createElement("div");
    box.className = "book-empty";
    box.innerHTML = `<div><p>${message}</p>${
      linkHref ? `<p style="margin-top:0.8rem"><a href="${linkHref}">${linkLabel || "돌아가기"}</a></p>` : ""
    }</div>`;
    phone.appendChild(box);
  }

  function goCustom(page) {
    location.replace(page.url || "/");
  }

  /**
   * PC·태블릿 = 펼친 책. 세로가 짧은 폰 가로는 한 페이지.
   * @returns {boolean}
   */
  function wantsSpread() {
    const w = window.innerWidth || 0;
    const h = window.innerHeight || 0;
    if (w >= 1100 && h >= 640) return true;
    return w >= 768 && h >= 700;
  }

  function storyIndexOf(pages, id) {
    return pages.findIndex((page) => page.id === id);
  }

  function spreadStart(index) {
    return index - (index % 2);
  }

  function stepIndex(index, dir, spread, length) {
    if (spread) {
      const start = spreadStart(index);
      return dir > 0 ? start + 2 : start - 2;
    }
    const next = index + (dir > 0 ? 1 : -1);
    if (next >= length) return length;
    return next;
  }

  /**
   * @param {BookPage|null} page
   * @param {{ folio?: number|null, interactive?: boolean, phone?: HTMLElement }} opts
   */
  function renderPaper(page, opts) {
    const paper = document.createElement("div");
    paper.className = "book-paper";
    if (!page) {
      paper.classList.add("is-endpaper");
      return paper;
    }
    if (page.blank || (!page.text && !(page.layers && page.layers.length))) {
      paper.classList.add("is-blank");
    }

    const layers = Array.isArray(page.layers) ? page.layers.slice() : [];
    layers.sort((a, b) => (a.z || 0) - (b.z || 0));
    if (layers.length) {
      const stage = document.createElement("div");
      stage.className = "book-stage";
      layers.forEach((layer) => {
        stage.appendChild(renderLayer(page, layer, {
          interactive: !!opts.interactive,
          phone: opts.phone,
        }));
      });
      paper.appendChild(stage);
    }

    const heading = renderHeading(page.heading);
    if (heading) paper.appendChild(heading);

    if (page.text) {
      const cap = document.createElement("p");
      cap.className = "book-caption";
      cap.textContent = page.text;
      paper.appendChild(cap);
    }

    if (opts.folio) {
      const folio = document.createElement("span");
      folio.className = `book-folio ${opts.side === "left" ? "is-folio-left" : "is-folio-right"}`;
      folio.textContent = String(opts.folio);
      paper.appendChild(folio);
    }
    return paper;
  }

  function paintSlot(slot, page, folio, interactive, phone) {
    const side = slot.classList.contains("book-page-left") ? "left" : "right";
    slot.replaceChildren(renderPaper(page, { folio, interactive, phone, side }));
    if (page) slot.dataset.pageId = page.id;
    else delete slot.dataset.pageId;
  }

  /**
   * @param {BookPage[]} story
   * @param {number} focus
   * @param {string} pageId
   * @param {boolean} spreadMode
   */
  function visibleCovers(story, focus, pageId, spreadMode) {
    if (!spreadMode) return !!(story[focus] && story[focus].id === pageId);
    const start = spreadStart(focus);
    const left = story[start];
    const right = story[start + 1];
    return (left && left.id === pageId) || (right && right.id === pageId);
  }

  /**
   * @param {HTMLElement} phone
   * @param {BookPage[]} story
   * @param {number} startIndex
   * @param {{ audio?: { src?: string, cues?: Array<{ t: number, page: string }> }|null }} [opts]
   */
  function mountStory(phone, story, startIndex, opts) {
    let focus = startIndex;
    let busy = false;
    let suppressClick = false;
    let cueNav = false;
    /** @type {{ x: number, y: number, id: number }|null} */
    let swipe = null;

    phone.innerHTML = "";
    phone.classList.add("is-book");
    phone.dataset.page = story[focus].id;

    const shell = document.createElement("div");
    shell.className = "book-shell";
    const board = document.createElement("div");
    board.className = "book-board";
    const spread = document.createElement("div");
    spread.className = "book-spread";

    const slotLeft = document.createElement("article");
    slotLeft.className = "book-page book-page-left";
    const slotRight = document.createElement("article");
    slotRight.className = "book-page book-page-right";
    const spine = document.createElement("div");
    spine.className = "book-spine";
    spine.setAttribute("aria-hidden", "true");

    const live = document.createElement("p");
    live.className = "book-live";
    live.setAttribute("aria-live", "polite");

    const edgePrev = document.createElement("button");
    edgePrev.type = "button";
    edgePrev.className = "book-edge book-edge-prev";
    edgePrev.setAttribute("aria-label", "이전 장");
    const edgeNext = document.createElement("button");
    edgeNext.type = "button";
    edgeNext.className = "book-edge book-edge-next";
    edgeNext.setAttribute("aria-label", "다음 장");

    spread.append(slotLeft, slotRight, spine);
    board.append(spread, edgePrev, edgeNext);
    shell.append(board, live);
    phone.appendChild(shell);

    const home = document.createElement("a");
    home.className = "book-home";
    home.href = COVER_HOME;
    home.setAttribute("aria-label", "표지로");
    home.innerHTML = '<span class="book-home-icon" aria-hidden="true"></span>';
    shell.appendChild(home);

    /** @type {ReturnType<typeof window.ToriNarration.create>|null} */
    let narration = null;
    if (window.ToriNarration && typeof window.ToriNarration.create === "function") {
      narration = window.ToriNarration.create({
        bookBase: BOOK_BASE,
        audio: opts && opts.audio ? opts.audio : null,
        onPageCue: (pageId) => {
          if (busy || cueNav) return false;
          const index = storyIndexOf(story, pageId);
          if (index < 0) return false;
          if (visibleCovers(story, focus, pageId, spreadOn())) return true;
          cueNav = true;
          goToIndex(index, { fromCue: true }).finally(() => {
            cueNav = false;
          });
          return true;
        },
      });
      narration.mountControls(shell);
    }

    home.addEventListener("click", () => {
      if (narration) narration.pause();
    });

    function spreadOn() {
      return phone.classList.contains("is-book-spread");
    }

    function layoutFrame() {
      const on = wantsSpread();
      const was = spreadOn();
      phone.classList.toggle("is-book-spread", on);
      if (on) {
        const gutter = 28;
        const ratio = 1.22;
        const vw = window.innerWidth || 1024;
        const vh = window.innerHeight || 768;
        let height = Math.max(320, vh - gutter * 2);
        let width = height * ratio;
        const maxW = Math.max(480, vw - gutter * 2);
        if (width > maxW) {
          width = maxW;
          height = width / ratio;
        }
        phone.style.width = `${Math.round(width)}px`;
        phone.style.height = `${Math.round(height)}px`;
      } else {
        phone.style.width = "";
        phone.style.height = "";
        const r = phone.getBoundingClientRect();
        if (r.width < 80 || r.height < 120) {
          const vw = window.innerWidth || 360;
          const vh = window.innerHeight || 640;
          const w = Math.min(vw, (vh * 9) / 16);
          phone.style.width = `${Math.max(w, 1)}px`;
          phone.style.height = `${Math.max((w * 16) / 9, 1)}px`;
        }
      }
      return was !== on;
    }

    function pagesFor(index) {
      const on = spreadOn();
      if (!on) {
        const page = story[index] || null;
        return {
          left: null,
          right: page,
          leftFolio: null,
          rightFolio: page ? index + 1 : null,
        };
      }
      const start = spreadStart(Math.max(0, index));
      const left = story[start] || null;
      const right = story[start + 1] || null;
      return {
        left,
        right,
        leftFolio: left ? start + 1 : null,
        rightFolio: right ? start + 2 : null,
      };
    }

    function paintStatic(index) {
      const view = pagesFor(index);
      paintSlot(slotLeft, view.left, view.leftFolio, true, phone);
      paintSlot(slotRight, view.right, view.rightFolio, true, phone);
      const shown = view.right || view.left;
      phone.dataset.page = shown ? shown.id : "";
    }

    function announce(index) {
      const view = pagesFor(index);
      if (spreadOn()) {
        const bits = [];
        if (view.leftFolio) bits.push(`${view.leftFolio}쪽`);
        if (view.rightFolio) bits.push(`${view.rightFolio}쪽`);
        live.textContent = bits.join(", ");
      } else if (view.rightFolio) {
        live.textContent = `${view.rightFolio}쪽`;
      } else {
        live.textContent = "";
      }
    }

    function syncEdges() {
      const prevOk = stepIndex(focus, -1, spreadOn(), story.length) >= 0 || focus <= (spreadOn() ? 1 : 0);
      const nextOk = stepIndex(focus, 1, spreadOn(), story.length) < story.length;
      edgePrev.disabled = busy || !prevOk;
      edgeNext.disabled = busy || !nextOk;
    }

    function setUrl(id) {
      const url = `./?p=${encodeURIComponent(id)}`;
      if (qs("p") === id) {
        history.replaceState({ p: id }, "", url);
      } else {
        history.pushState({ p: id }, "", url);
      }
    }

    function commit(index, navOpts) {
      focus = index;
      paintStatic(focus);
      announce(focus);
      const id = story[focus].id;
      setUrl(id);
      document.title = "토리와 친구들 — 토리 이야기";
      if (narration && !(navOpts && navOpts.fromCue)) {
        narration.syncToPage(id);
      }
    }

    /**
     * @param {number} index
     * @param {{ fromCue?: boolean }} [navOpts]
     */
    async function goToIndex(index, navOpts) {
      if (busy) return;
      if (index < 0 || index >= story.length) return;
      if (index === focus) {
        if (narration && !(navOpts && navOpts.fromCue)) narration.syncToPage(story[focus].id);
        return;
      }
      const spreadMode = spreadOn();
      const fromStart = spreadMode ? spreadStart(focus) : focus;
      const toStart = spreadMode ? spreadStart(index) : index;
      const delta = toStart - fromStart;
      const step = spreadMode ? 2 : 1;
      if (Math.abs(delta) === step) {
        await turn(delta > 0 ? 1 : -1, navOpts);
        return;
      }
      busy = true;
      syncEdges();
      commit(index, navOpts);
      busy = false;
      syncEdges();
    }

    function face(page, folio, side) {
      const el = document.createElement("div");
      el.className = "book-turn-face";
      el.appendChild(renderPaper(page, { folio, interactive: false, side }));
      return el;
    }

    function waitTurn(el) {
      return new Promise((resolve) => {
        let done = false;
        const finish = () => {
          if (done) return;
          done = true;
          el.removeEventListener("transitionend", onEnd);
          resolve();
        };
        const onEnd = (e) => {
          if (e.target !== el || e.propertyName !== "transform") return;
          finish();
        };
        el.addEventListener("transitionend", onEnd);
        window.setTimeout(finish, TURN_MS + 220);
      });
    }

    /**
     * @param {1|-1} dir
     * @param {{ fromCue?: boolean }} [navOpts]
     */
    async function turn(dir, navOpts) {
      if (busy) return;
      const spreadMode = spreadOn();
      const next = stepIndex(focus, dir, spreadMode, story.length);
      if (dir < 0 && next < 0) {
        if (narration) narration.pause();
        location.assign(STORY_HUB);
        return;
      }
      if (dir > 0 && next >= story.length) return;
      if (next < 0 || next >= story.length) return;

      busy = true;
      phone.classList.toggle("is-turning-forward", dir > 0);
      phone.classList.toggle("is-turning-backward", dir < 0);
      syncEdges();
      const from = pagesFor(focus);
      const to = pagesFor(next);

      if (spreadMode) {
        if (dir > 0) paintSlot(slotRight, to.right, to.rightFolio, false, phone);
        else paintSlot(slotLeft, to.left, to.leftFolio, false, phone);
      } else if (dir > 0) {
        paintSlot(slotRight, to.right, to.rightFolio, false, phone);
      }

      const sheet = document.createElement("div");
      sheet.className = `book-turn ${dir > 0 ? "is-forward" : "is-backward"}`;
      sheet.setAttribute("aria-hidden", "true");
      sheet.style.transition = "none";

      const front = face(
        dir > 0 ? from.right : (spreadMode ? from.left : story[next]),
        dir > 0 ? from.rightFolio : (spreadMode ? from.leftFolio : next + 1),
        dir > 0 || !spreadMode ? "right" : "left"
      );
      front.classList.add("is-front");

      let backPage;
      let backFolio;
      let backSide = "right";
      if (dir > 0) {
        backPage = spreadMode ? to.left : to.right;
        backFolio = spreadMode ? to.leftFolio : to.rightFolio;
        backSide = spreadMode ? "left" : "right";
      } else if (spreadMode) {
        backPage = to.right;
        backFolio = to.rightFolio;
        backSide = "right";
      } else {
        backPage = story[next];
        backFolio = next + 1;
      }
      const back = face(backPage, backFolio, backSide);
      back.classList.add("is-back");
      sheet.append(front, back);
      spread.appendChild(sheet);
      void sheet.offsetWidth;
      sheet.style.transition = "";

      await new Promise((resolve) => {
        requestAnimationFrame(() => {
          requestAnimationFrame(() => {
            sheet.classList.add("is-go");
            resolve();
          });
        });
      });
      await waitTurn(sheet);
      // 최종 쪽을 먼저 깔고, 음영·장 오버레이를 짧게 페이드아웃한 뒤 제거
      commit(next, navOpts);
      sheet.classList.add("is-settle");
      phone.classList.add("is-turn-settle");
      await new Promise((resolve) => window.setTimeout(resolve, SETTLE_MS));
      sheet.remove();
      phone.classList.remove("is-turning-forward", "is-turning-backward", "is-turn-settle");
      busy = false;
      syncEdges();
    }

    function onEdgeClick(dir) {
      return (e) => {
        e.preventDefault();
        e.stopPropagation();
        if (suppressClick) {
          suppressClick = false;
          return;
        }
        turn(dir);
      };
    }
    edgePrev.addEventListener("click", onEdgeClick(-1));
    edgeNext.addEventListener("click", onEdgeClick(1));

    board.addEventListener("pointerdown", (e) => {
      suppressClick = false;
      if (busy) return;
      if (e.target.closest && e.target.closest("[data-draggable='true']")) return;
      swipe = { x: e.clientX, y: e.clientY, id: e.pointerId };
    });

    board.addEventListener("pointerup", (e) => {
      if (!swipe || swipe.id !== e.pointerId) return;
      const dx = e.clientX - swipe.x;
      const dy = e.clientY - swipe.y;
      swipe = null;
      if (Math.abs(dx) < 52 || Math.abs(dx) < Math.abs(dy) * 1.15) return;
      suppressClick = true;
      window.setTimeout(() => { suppressClick = false; }, 0);
      turn(dx < 0 ? 1 : -1);
    });

    board.addEventListener("pointercancel", () => { swipe = null; });

    window.addEventListener("keydown", (e) => {
      if (busy) return;
      if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
      if (e.target && e.target.closest && e.target.closest("input, textarea")) return;
      e.preventDefault();
      turn(e.key === "ArrowRight" ? 1 : -1);
    });

    window.addEventListener("popstate", () => {
      const id = qs("p");
      const index = storyIndexOf(story, id || "");
      if (index < 0 || busy) return;
      focus = index;
      paintStatic(focus);
      announce(focus);
      syncEdges();
      if (narration) narration.syncToPage(story[focus].id);
    });

    const onResize = () => {
      if (busy) return;
      const modeChanged = layoutFrame();
      if (modeChanged) {
        paintStatic(focus);
        announce(focus);
      }
      syncEdges();
    };
    window.addEventListener("resize", onResize);
    window.addEventListener("orientationchange", () => setTimeout(onResize, 60));

    layoutFrame();
    paintStatic(focus);
    announce(focus);
    syncEdges();
    setUrl(story[focus].id);
    document.title = "토리와 친구들 — 토리 이야기";
    if (narration) narration.syncToPage(story[focus].id);
  }

  /**
   * @param {{ episodes?: Array<{ story?: string[], audio?: any, ready?: boolean }>, story?: string[] }} manifest
   * @param {string[]} storyIds
   */
  function episodeAudioForStory(manifest, storyIds) {
    const episodes = Array.isArray(manifest.episodes) ? manifest.episodes : [];
    const first = storyIds[0];
    for (let i = 0; i < episodes.length; i++) {
      const ep = episodes[i];
      const pages = Array.isArray(ep.story) ? ep.story : [];
      if (first && pages.includes(first)) return ep.audio || null;
      if (
        storyIds.length &&
        pages.length === storyIds.length &&
        pages.every((id, idx) => id === storyIds[idx])
      ) {
        return ep.audio || null;
      }
    }
    return null;
  }

  function setupPageSwipe(phone, page) {
    let tracking = false;
    let startX = 0;
    let startY = 0;
    phone.addEventListener("pointerdown", (e) => {
      if (e.target.closest && e.target.closest("[data-draggable='true']")) return;
      tracking = true;
      startX = e.clientX;
      startY = e.clientY;
    });
    phone.addEventListener("pointerup", (e) => {
      if (!tracking) return;
      tracking = false;
      const dx = e.clientX - startX;
      const dy = e.clientY - startY;
      if (Math.abs(dx) < 56 || Math.abs(dx) < Math.abs(dy) * 1.2) return;
      if (dx < 0 && page.next) location.href = hrefFor(page.next);
      else if (dx > 0 && page.prev) location.href = hrefFor(page.prev);
    });
    phone.addEventListener("pointercancel", () => { tracking = false; });
  }

  function renderScene(phone, page) {
    phone.innerHTML = "";
    phone.dataset.page = page.id;
    const paper = renderPaper(page, { interactive: true, phone, folio: null, side: "right" });
    phone.appendChild(paper);
    const home = document.createElement("a");
    home.className = "book-home";
    home.href = COVER_HOME;
    home.setAttribute("aria-label", "표지로");
    home.innerHTML = '<span class="book-home-icon" aria-hidden="true"></span>';
    phone.appendChild(home);
    setupPageSwipe(phone, page);
  }

  async function loadPage(id) {
    return fetchJson(pageUrl(id));
  }

  async function init() {
    const phone = document.getElementById("book");
    if (!phone) return;
    ensureCrayonFilter();
    phone.classList.add("is-book");

    let manifest;
    try {
      manifest = await fetchJson(`${BOOK_BASE}manifest.json?v=${CACHE_BUST}`);
    } catch (err) {
      console.error(err);
      showError(phone, "책 목록을 불러오지 못했어요.", STORY_HUB, "이야기 목록으로");
      return;
    }

    const storyIds = Array.isArray(manifest.story) ? manifest.story : [];
    const requested = qs("p") || (storyIds[0] || manifest.entry || "cover");

    if (storyIds.includes(requested)) {
      try {
        const story = await Promise.all(storyIds.map((id) => loadPage(id)));
        const index = Math.max(0, story.findIndex((page) => page.id === requested));
        const audio = episodeAudioForStory(manifest, storyIds);
        mountStory(phone, story, index, { audio });
      } catch (err) {
        console.error(err);
        showError(phone, "이야기 페이지를 불러오지 못했어요.", STORY_HUB, "이야기 목록으로");
      }
      return;
    }

    let page;
    try {
      page = await loadPage(requested);
    } catch (err) {
      console.error(err);
      showError(phone, `「${requested}」 페이지가 아직 없어요.`, STORY_HUB, "이야기 목록으로");
      return;
    }

    document.title = page.title ? `토리와 친구들 — ${page.title}` : "토리와 친구들";
    if (page.kind === "custom") {
      goCustom(page);
      return;
    }
    if (page.kind !== "scene") {
      showError(phone, "알 수 없는 페이지 형식이에요.", STORY_HUB, "이야기 목록으로");
      return;
    }
    renderScene(phone, page);
  }

  window.ToriBook = { init, loadPage, hrefFor, CACHE_BUST, wantsSpread };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
