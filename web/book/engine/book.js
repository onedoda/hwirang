(() => {
  /* 북·나레이션 자산 버전 — index.html ?v= 와 동일하게 유지 */
  const CACHE_BUST = "b227";
  const STORY_HUB = "/web/story/";
  const COVER_HOME = "/";
  const TURN_MS = 1320;
  const SETTLE_MS = 220;
  const LANG_STORAGE_KEY = "tori-book-lang";
  /** @type {Set<string>} */
  const warmedUrls = new Set();

  /** @type {"ko"|"en"} */
  let bookLang = loadBookLang();

  function loadBookLang() {
    try {
      const raw = localStorage.getItem(LANG_STORAGE_KEY);
      if (raw === "en" || raw === "ko") return raw;
    } catch (_) { /* ignore */ }
    return "ko";
  }

  function saveBookLang(lang) {
    try {
      localStorage.setItem(LANG_STORAGE_KEY, lang === "en" ? "en" : "ko");
    } catch (_) { /* ignore */ }
  }

  function setBookLang(lang) {
    bookLang = lang === "en" ? "en" : "ko";
    saveBookLang(bookLang);
    try {
      document.documentElement.lang = bookLang === "en" ? "en" : "ko";
    } catch (_) { /* ignore */ }
  }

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

  /** @typedef {{ id: string, kind: "custom"|"scene", title?: string, text?: string, textEn?: string, prev?: string|null, next?: string|null, assetBase?: string, layers?: Array<any>, caption?: any, heading?: any, blank?: boolean }} BookPage */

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

  /**
   * 페이지 레이어가 쓸 이미지 URL 목록 (렌더와 동일 규칙, 화질 변경 없음).
   * @param {BookPage|null|undefined} page
   * @returns {string[]}
   */
  function collectPageImageUrls(page) {
    if (!page || !Array.isArray(page.layers)) return [];
    /** @type {string[]} */
    const urls = [];
    const add = (url) => {
      if (url) urls.push(url);
    };

    page.layers.forEach((layer) => {
      if (!layer || layer.effect === "spike-burst") return;

      if (layer.pack === "tori") {
        const variant = layer.variant || layer.pose || null;
        add(toriFaceSrc(layer, page, variant));
        add(packAsset("tori", "layer_tori_ear_l.png"));
        add(packAsset("tori", "layer_tori_ear_r.png"));
        return;
      }
      if (layer.pack === "banguli") {
        add(packAsset("banguli", "layer_banguli.png"));
        add(packAsset("banguli", "layer_banguli_crown.png"));
        return;
      }
      if (layer.pack === "yeppeuni") {
        const variant = layer.variant || layer.pose || null;
        if (variant === "dance") {
          add(packAsset("yeppeuni", "layer_yeppeuni_dance.png"));
          add(packAsset("yeppeuni", "layer_yeppeuni_sparkle.png"));
        } else if (variant) {
          add(packAsset("yeppeuni-expr", `layer_yeppeuni_${variant}.png`));
        } else {
          add(packAsset("yeppeuni", "layer_yeppeuni.png"));
        }
        return;
      }
      if (layer.pack === "yoni") {
        add(packAsset("yoni", "layer_yoni.png"));
        add(packAsset("yoni", "layer_yoni_wink.png"));
        return;
      }
      if (layer.src) add(assetUrl(page, layer.src));
    });

    return urls;
  }

  /** @param {string} url */
  function warmUrl(url) {
    if (!url || warmedUrls.has(url)) return;
    warmedUrls.add(url);
    const img = new Image();
    img.decoding = "async";
    img.src = url;
  }

  /**
   * 이웃 쪽 이미지를 idle에 미리 받아 넘김 체감을 줄인다.
   * @param {BookPage[]} story
   * @param {number} index
   */
  function prefetchNeighborPages(story, index) {
    if (!Array.isArray(story) || !story.length) return;
    const run = () => {
      [index + 1, index - 1, index + 2].forEach((i) => {
        if (i < 0 || i >= story.length) return;
        collectPageImageUrls(story[i]).forEach(warmUrl);
      });
    };
    if (typeof requestIdleCallback === "function") {
      requestIdleCallback(run, { timeout: 1800 });
    } else {
      window.setTimeout(run, 280);
    }
  }

  function applyPos(el, pos) {
    if (!pos) return;
    if (pos.left != null) el.style.left = `${pos.left}%`;
    if (pos.top != null) el.style.top = `${pos.top}%`;
    if (pos.width != null) el.style.width = `${pos.width}%`;
    if (pos.height != null) el.style.height = `${pos.height}%`;
  }

  function toriFaceSrc(layer, page, variant) {
    if (layer.face) return assetUrl(page, layer.face);
    if (variant) return packAsset("tori-expr", `layer_tori_${variant}.png`);
    return packAsset("tori", "layer_tori.png");
  }

  function makeToriEar(side) {
    const ear = document.createElement("img");
    ear.className = `tori-ear tori-ear-${side}`;
    ear.alt = "";
    ear.draggable = false;
    ear.decoding = "async";
    ear.src = packAsset("tori", `layer_tori_ear_${side}.png`);
    return ear;
  }

  function renderToriPack(layer, page) {
    const variant = layer.variant || layer.pose || null;
    const faceSrc = toriFaceSrc(layer, page, variant);
    const zBody = layer.z || 2;

    /* 뒷모습: 귀만 본체보다 낮은 z — 너머 캐릭터를 귀가 가리지 않음 */
    if (variant === "back") {
      const frag = document.createDocumentFragment();
      const zEars = layer.earsZ != null ? layer.earsZ : Math.max(0, zBody - 1);

      const earWrap = document.createElement("div");
      earWrap.className = "book-layer book-pack book-pack-tori is-tori-ears";
      earWrap.dataset.role = "prop";
      earWrap.dataset.layerId = `${layer.id || "tori"}-ears`;
      earWrap.style.zIndex = String(zEars);
      applyPos(earWrap, layer.pos);
      const earRoot = document.createElement("div");
      earRoot.className = "tori is-back";
      const sizer = document.createElement("img");
      sizer.className = "tori-face";
      sizer.alt = "";
      sizer.draggable = false;
      sizer.decoding = "async";
      sizer.src = faceSrc;
      sizer.style.visibility = "hidden";
      earRoot.append(makeToriEar("l"), makeToriEar("r"), sizer);
      earWrap.appendChild(earRoot);
      frag.appendChild(earWrap);

      const bodyWrap = document.createElement("div");
      bodyWrap.className = "book-layer book-pack book-pack-tori";
      bodyWrap.dataset.role = layer.role || "char";
      bodyWrap.dataset.layerId = layer.id || "tori";
      bodyWrap.style.zIndex = String(zBody);
      applyPos(bodyWrap, layer.pos);
      const bodyRoot = document.createElement("div");
      bodyRoot.className = "tori is-back";
      const face = document.createElement("img");
      face.className = "tori-face";
      face.alt = layer.alt || "토리";
      face.draggable = false;
      face.decoding = "async";
      face.src = faceSrc;
      bodyRoot.appendChild(face);
      bodyWrap.appendChild(bodyRoot);
      applyAnims(bodyWrap, layer.anims);
      frag.appendChild(bodyWrap);
      return frag;
    }

    const wrap = document.createElement("div");
    wrap.className = "book-layer book-pack book-pack-tori";
    wrap.dataset.role = layer.role || "char";
    wrap.dataset.layerId = layer.id || "tori";
    wrap.style.zIndex = String(zBody);
    applyPos(wrap, layer.pos);

    const root = document.createElement("div");
    root.className = variant ? `tori is-${variant}` : "tori";

    const face = document.createElement("img");
    face.className = "tori-face";
    face.alt = layer.alt || "토리";
    face.draggable = false;
    face.decoding = "async";
    face.src = faceSrc;

    /* 귀 애니 레이어는 얼굴/몸 뒤 */
    root.append(makeToriEar("l"), makeToriEar("r"), face);
    wrap.appendChild(root);
    applyAnims(wrap, layer.anims);
    return wrap;
  }

  function renderBanguliPack(layer) {
    const wrap = document.createElement("div");
    wrap.className = "book-layer book-pack book-pack-banguli";
    wrap.dataset.role = layer.role || "char";
    wrap.dataset.layerId = layer.id || "banguli";
    wrap.style.zIndex = String(layer.z || 2);
    applyPos(wrap, layer.pos);

    const root = document.createElement("div");
    root.className = "banguli";

    const body = document.createElement("img");
    body.className = "banguli-body";
    body.alt = layer.alt || "방울이";
    body.draggable = false;
    body.decoding = "async";
    body.src = packAsset("banguli", "layer_banguli.png");

    const crown = document.createElement("img");
    crown.className = "banguli-crown";
    crown.alt = "";
    crown.draggable = false;
    crown.decoding = "async";
    crown.src = packAsset("banguli", "layer_banguli_crown.png");

    root.append(body, crown);
    wrap.appendChild(root);
    applyAnims(wrap, layer.anims);
    return wrap;
  }

  function renderYeppeuniPack(layer) {
    const wrap = document.createElement("div");
    wrap.className = "book-layer book-pack book-pack-yeppeuni";
    wrap.dataset.role = layer.role || "char";
    wrap.dataset.layerId = layer.id || "yeppeuni";
    wrap.style.zIndex = String(layer.z || 2);
    applyPos(wrap, layer.pos);

    const variant = layer.variant || layer.pose || null;
    const dance = variant === "dance";
    const root = document.createElement("div");
    root.className = dance ? "yeppeuni is-dance" : (variant ? `yeppeuni is-${variant}` : "yeppeuni");

    const face = document.createElement("img");
    face.className = "yeppeuni-face";
    face.alt = layer.alt || "예쁜이";
    face.draggable = false;
    face.decoding = "async";
    if (dance) {
      face.src = packAsset("yeppeuni", "layer_yeppeuni_dance.png");
    } else if (variant) {
      face.src = packAsset("yeppeuni-expr", `layer_yeppeuni_${variant}.png`);
    } else {
      face.src = packAsset("yeppeuni", "layer_yeppeuni.png");
    }

    if (dance) {
      const sparkle = document.createElement("img");
      sparkle.className = "yeppeuni-sparkle";
      sparkle.alt = "";
      sparkle.draggable = false;
      sparkle.decoding = "async";
      sparkle.src = packAsset("yeppeuni", "layer_yeppeuni_sparkle.png");
      root.appendChild(sparkle);
    }
    root.appendChild(face);
    wrap.appendChild(root);
    applyAnims(wrap, layer.anims);
    return wrap;
  }

  function renderYoniPack(layer) {
    const wrap = document.createElement("div");
    wrap.className = "book-layer book-pack book-pack-yoni";
    wrap.dataset.role = layer.role || "char";
    wrap.dataset.layerId = layer.id || "yoni";
    wrap.style.zIndex = String(layer.z || 2);
    applyPos(wrap, layer.pos);

    const root = document.createElement("div");
    root.className = "yoni";
    if (layer.variant === "wink" || layer.wink === true) {
      wrap.classList.add("is-wink");
    }

    const face = document.createElement("img");
    face.className = "yoni-face";
    face.alt = layer.alt || "요니";
    face.draggable = false;
    face.decoding = "async";
    face.src = packAsset("yoni", "layer_yoni.png");

    const wink = document.createElement("img");
    wink.className = "yoni-wink";
    wink.alt = "";
    wink.draggable = false;
    wink.decoding = "async";
    wink.src = packAsset("yoni", "layer_yoni_wink.png");

    root.append(face, wink);
    wrap.appendChild(root);
    applyAnims(wrap, layer.anims);
    return wrap;
  }

  /** 만화 폭발형 뾰족 버스트 — 불투명 다색 겹침이 뒤로 확산 */
  function makeStarburstPath(spikes, outerR, innerR, wobble) {
    const cx = 50;
    const cy = 50;
    const pts = [];
    const n = spikes * 2;
    for (let i = 0; i < n; i += 1) {
      const a = (Math.PI * 2 * i) / n - Math.PI / 2;
      const tip = i % 2 === 0;
      const wob = 1 + Math.sin(i * 1.7 + spikes) * wobble;
      const r = (tip ? outerR : innerR) * wob;
      pts.push(`${(cx + Math.cos(a) * r).toFixed(2)} ${(cy + Math.sin(a) * r).toFixed(2)}`);
    }
    return `M${pts.join("L")}Z`;
  }

  function renderSpikeBurst(layer) {
    const wrap = document.createElement("div");
    wrap.className = "book-layer book-spike-burst";
    wrap.dataset.role = layer.role || "prop";
    wrap.dataset.layerId = layer.id || "";
    wrap.setAttribute("aria-hidden", layer.alt ? "false" : "true");
    if (layer.alt) wrap.setAttribute("aria-label", layer.alt);
    wrap.style.zIndex = String(layer.z || 0);
    applyPos(wrap, layer.pos);

    /* 참고 이미지(빨강·노랑)와 다른 배합 — 핑크·하늘·민트·크림 */
    const colors = Array.isArray(layer.colors) && layer.colors.length
      ? layer.colors.slice(0, 4)
      : ["#ff6b9d", "#5ec4ff", "#6fe3b0", "#fff0c2"];

    const shapes = [
      { spikes: 16, outer: 48, inner: 27, wobble: 0.07 },
      { spikes: 14, outer: 44, inner: 26, wobble: 0.08 },
      { spikes: 12, outer: 40, inner: 25, wobble: 0.06 },
      { spikes: 11, outer: 36, inner: 24, wobble: 0.09 },
    ];

    colors.forEach((color, index) => {
      const shape = shapes[index] || shapes[shapes.length - 1];
      const cloud = document.createElement("div");
      cloud.className = `book-spike-cloud book-spike-cloud-${index + 1}`;
      cloud.style.setProperty("--spike-fill", color);
      const d = makeStarburstPath(shape.spikes, shape.outer, shape.inner, shape.wobble);
      cloud.innerHTML =
        `<svg viewBox="0 0 100 100" preserveAspectRatio="xMidYMid meet" aria-hidden="true">` +
        `<path d="${d}" fill="var(--spike-fill)" stroke="#3d2a1c" stroke-width="1.15" ` +
        `stroke-linejoin="round" paint-order="stroke fill"/></svg>`;
      wrap.appendChild(cloud);
    });

    applyAnims(wrap, layer.anims);
    return wrap;
  }

  function renderLayer(page, layer, opts) {
    if (layer.effect === "spike-burst") {
      return renderSpikeBurst(layer);
    }
    if (layer.pack === "tori") {
      const el = renderToriPack(layer, page);
      armLayerDrag(el, layer, opts);
      return el;
    }
    if (layer.pack === "banguli") {
      const el = renderBanguliPack(layer);
      armLayerDrag(el, layer, opts);
      return el;
    }
    if (layer.pack === "yeppeuni") {
      const el = renderYeppeuniPack(layer);
      armLayerDrag(el, layer, opts);
      return el;
    }
    if (layer.pack === "yoni") {
      const el = renderYoniPack(layer);
      armLayerDrag(el, layer, opts);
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
    armLayerDrag(el, layer, opts);
    return el;
  }

  function headingLines(heading) {
    if (!heading) return [];
    if (typeof heading === "string") return [heading];
    if (bookLang === "en" && Array.isArray(heading.linesEn) && heading.linesEn.length) {
      return heading.linesEn.map((line) => String(line));
    }
    if (Array.isArray(heading.lines)) return heading.lines.map((line) => String(line));
    if (Array.isArray(heading.title)) return heading.title.map((line) => String(line));
    if (heading.title) return [String(heading.title)];
    return [];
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
    if (heading.shade) box.classList.add("has-shade");
    if (heading.top != null) box.style.top = `${heading.top}%`;
    if (heading.eyebrow) {
      const ep = document.createElement("p");
      ep.className = "book-heading-ep";
      ep.textContent = heading.eyebrow;
      box.appendChild(ep);
    }
    const lines = headingLines(heading);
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

  /** 드래그 가능 레이어 표시. interactive면 바로 핸들러, 아니면 넘김 후 enableDragIn */
  function armLayerDrag(el, layer, opts) {
    if (!el || !layer || !layer.draggable) return;
    el.dataset.canDrag = "true";
    if (!opts || !opts.interactive || !opts.phone) return;
    if (el.dataset.draggable === "true") return;
    el.dataset.draggable = "true";
    setupDrag(el, opts.phone);
  }

  /** 미리 그려 둔 밑장에 드래그만 켠다(재마운트 없음). */
  function enableDragIn(root, phone) {
    if (!root || !phone) return;
    root.querySelectorAll("[data-can-drag='true']").forEach((el) => {
      if (el.dataset.draggable === "true") return;
      el.dataset.draggable = "true";
      setupDrag(el, phone);
    });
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

  function viewportSize() {
    const vv = window.visualViewport;
    const w = Math.round((vv && vv.width) || window.innerWidth || 0);
    const h = Math.round((vv && vv.height) || window.innerHeight || 0);
    return { w: Math.max(0, w), h: Math.max(0, h) };
  }

  /**
   * 세로(폰·패드) = 한 쪽(그림+캡션).
   * 가로(폰·패드)·PC·바로가기 가로 = 왼쪽 그림, 오른쪽 캡션.
   * @returns {boolean}
   */
  function wantsSpread() {
    const { w, h } = viewportSize();
    if (w >= 1100) return true;
    if (w > h) return true;
    try {
      if (window.matchMedia("(orientation: landscape)").matches) return true;
    } catch (_) {
      /* ignore */
    }
    return false;
  }

  function storyIndexOf(pages, id) {
    return pages.findIndex((page) => page.id === id);
  }

  function stepIndex(index, dir, length) {
    const next = index + (dir > 0 ? 1 : -1);
    if (next >= length) return length;
    return next;
  }

  /**
   * 본문 캡션의 의성어(ono)·의태어(mimo). 긴 말부터 맞춰 짧은 말이 앞부분을 가로채지 않게 한다.
   * 「으으」는 강조하지 않는다. 영어 캡션도 같은 규칙(대소문자 무시).
   */
  const SOUND_KIND = [
    ["훌쩍훌쩍", "ono"],
    ["꿈틀꿈틀", "mimo"],
    ["살랑살랑", "mimo"],
    ["방울방울", "mimo"],
    ["샤방샤방", "mimo"],
    ["통통통", "mimo"],
    ["스르륵", "ono"],
    ["냠냠", "mimo"],
    ["폴짝", "mimo"],
    ["빙글", "mimo"],
    ["빙긋", "mimo"],
    ["폴폴", "mimo"],
    ["솔솔", "mimo"],
    ["쿵", "ono"],
    ["푹", "ono"],
    ["삐", "ono"],
    ["Sparkle-sparkle", "mimo"],
    ["wriggle-wriggle", "mimo"],
    ["bubble-bubble", "mimo"],
    ["hop-hop-hop", "mimo"],
    ["sniff-sniff", "ono"],
    ["soft-soft", "mimo"],
    ["puff-puff", "mimo"],
    ["Boing", "mimo"],
    ["Beep", "ono"],
    ["Boom", "ono"],
    ["Spin", "mimo"],
    ["Plop", "ono"],
    ["whoosh", "ono"],
    ["Yum", "mimo"],
  ];
  const SOUND_RE = new RegExp(SOUND_KIND.map((pair) => pair[0].replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|"), "gi");
  const SOUND_CLASS = Object.fromEntries(
    SOUND_KIND.map(([word, kind]) => [word.toLowerCase(), kind])
  );

  function appendCaptionRuns(parent, text) {
    const source = String(text || "");
    SOUND_RE.lastIndex = 0;
    let cursor = 0;
    let match;
    while ((match = SOUND_RE.exec(source))) {
      if (match.index > cursor) {
        parent.appendChild(document.createTextNode(source.slice(cursor, match.index)));
      }
      const word = document.createElement("span");
      const kind = SOUND_CLASS[match[0].toLowerCase()] || "mimo";
      word.className = `book-sound is-${kind}`;
      for (const ch of match[0]) {
        const mark = document.createElement("span");
        mark.className = "book-sound-ch";
        mark.textContent = ch;
        word.appendChild(mark);
      }
      parent.appendChild(word);
      cursor = match.index + match[0].length;
    }
    if (cursor < source.length) {
      parent.appendChild(document.createTextNode(source.slice(cursor)));
    }
  }

  function fillCaption(el, text) {
    el.replaceChildren();
    appendCaptionRuns(el, text);
  }

  function pageBodyText(page) {
    if (!page) return "";
    if (bookLang === "en") {
      const en = String(page.textEn || "").trim();
      if (en) return en;
    }
    return String(page.text || "").trim();
  }

  function captionText(page) {
    if (!page) return "";
    const cap = page.caption || null;
    if (cap && cap.align === "sky-split") {
      const fullKey = bookLang === "en" && (cap.fullEn != null) ? "fullEn" : "full";
      const leftKey = bookLang === "en" && (cap.leftEn != null) ? "leftEn" : "left";
      const fullRaw = cap[fullKey];
      const leftRaw = cap[leftKey];
      const full = Array.isArray(fullRaw) ? fullRaw.join(" ") : String(fullRaw || "");
      const left = Array.isArray(leftRaw) ? leftRaw.join(" ") : String(leftRaw || "");
      const joined = [full, left].map((part) => String(part).trim()).filter(Boolean).join(" ");
      if (joined) return joined;
    }
    return pageBodyText(page);
  }

  const skySplitText = new WeakMap();

  /** 나눌 문구만 기억한다. 화면에 넣기 전에 settleSkySplits가 줄을 확정한다. */
  function layoutSkySplitCaption(wrap, text) {
    const full = wrap.querySelector(".book-caption-full");
    const left = wrap.querySelector(".book-caption-left");
    if (!full || !left) return;
    const source = String(text || "").replace(/\s+/g, " ").trim();
    if (!source) {
      left.remove();
      wrap.classList.remove("is-sky-pending");
      return;
    }
    skySplitText.set(wrap, source);
    wrap.classList.add("is-sky-pending");
  }

  /** 문서에 붙은 뒤에만 측정해서, 전체 문장이 보였다가 갈라지는 튐을 막는다. */
  function applySkySplitNow(wrap) {
    const full = wrap.querySelector(".book-caption-full");
    const left = wrap.querySelector(".book-caption-left");
    const source = skySplitText.get(wrap);
    if (!full || !left || !source || !wrap.isConnected) return false;
    const width = full.getBoundingClientRect().width;
    if (!(width > 0)) return false;

    const cs = getComputedStyle(full);
    let lineHeight = parseFloat(cs.lineHeight);
    if (!Number.isFinite(lineHeight) || lineHeight <= 0) {
      lineHeight = (parseFloat(cs.fontSize) || 16) * 1.35;
    }
    const maxH = lineHeight * 2.15;

    let lo = 0;
    let hi = source.length;
    let best = 0;
    while (lo <= hi) {
      const mid = (lo + hi) >> 1;
      full.textContent = source.slice(0, mid);
      if (full.offsetHeight <= maxH) {
        best = mid;
        lo = mid + 1;
      } else {
        hi = mid - 1;
      }
    }

    let split = best;
    if (best > 0 && best < source.length) {
      const head = source.slice(0, best);
      const space = head.lastIndexOf(" ");
      if (space > 0) split = space + 1;
    }

    const topText = source.slice(0, split).trim();
    const restText = source.slice(split).trim();
    fillCaption(full, topText);
    if (restText) fillCaption(left, restText);
    else left.remove();
    wrap.classList.remove("is-sky-pending");
    return true;
  }

  function settleSkySplits(root) {
    const scope = root && root.querySelectorAll ? root : document;
    scope.querySelectorAll(".book-caption.is-caption-sky-split.is-sky-pending").forEach((wrap) => {
      if (applySkySplitNow(wrap)) return;
      requestAnimationFrame(() => {
        if (wrap.isConnected && wrap.classList.contains("is-sky-pending")) applySkySplitNow(wrap);
      });
    });
  }

  /**
   * @param {BookPage|null} page
   * @param {{ folio?: number|null, interactive?: boolean, phone?: HTMLElement }} opts
   */
  function renderPaper(page, opts) {
    const mode = (opts && opts.mode) || "full";
    const showPicture = mode !== "caption";
    const showCaption = mode !== "picture";
    const paper = document.createElement("div");
    paper.className = "book-paper";
    if (!page) {
      paper.classList.add("is-endpaper");
      return paper;
    }
    if (mode === "caption") paper.classList.add("is-caption-only");
    if (page.blank || (!page.text && !(page.layers && page.layers.length))) {
      paper.classList.add("is-blank");
    }
    if (showPicture && page.tone) paper.classList.add(`is-tone-${page.tone}`);

    const captionAlign = page.caption && page.caption.align;
    const isEndPage = captionAlign === "end";
    if (isEndPage) paper.classList.add("is-end-page");

    function makeEndCaption() {
      const text = captionText(page);
      if (!text) return null;
      const cap = document.createElement("p");
      cap.className = "book-caption is-caption-end";
      fillCaption(cap, text);
      return cap;
    }

    if (showPicture) {
      const layers = Array.isArray(page.layers) ? page.layers.slice() : [];
      layers.sort((a, b) => (a.z || 0) - (b.z || 0));
      let stage = null;
      if (layers.length) {
        stage = document.createElement("div");
        stage.className = "book-stage";
        layers.forEach((layer) => {
          stage.appendChild(renderLayer(page, layer, {
            interactive: !!opts.interactive,
            phone: opts.phone,
          }));
        });
      }

      if (isEndPage && stage) {
        const group = document.createElement("div");
        group.className = "book-end-group";
        group.appendChild(stage);
        /* 세로(한 쪽): 캐릭터+끝. 가로 왼쪽(picture): 캐릭터만 — 끝은 오른쪽 캡션 칸 */
        if (showCaption) {
          const endCap = makeEndCaption();
          if (endCap) group.appendChild(endCap);
        }
        paper.appendChild(group);
      } else if (stage) {
        paper.appendChild(stage);
      }

      if (mode !== "picture" && !isEndPage) {
        const heading = renderHeading(page.heading);
        if (heading) paper.appendChild(heading);
      }
    }

    if (showCaption && mode === "caption") {
      const heading = renderHeading(page.heading);
      if (heading) {
        heading.style.top = "";
        heading.classList.add("is-spread-title");
        paper.appendChild(heading);
      }
      if (isEndPage) {
        const endCap = makeEndCaption();
        if (endCap) paper.appendChild(endCap);
      } else {
        const text = captionText(page);
        if (text) {
          const cap = document.createElement("p");
          cap.className = "book-caption is-caption-center";
          fillCaption(cap, text);
          paper.appendChild(cap);
        }
      }
    } else if (!isEndPage && showCaption && (pageBodyText(page) || (page.caption && page.caption.align === "sky-split"))) {
      const align = page.caption && page.caption.align;
      if (align === "sky-split") {
        const wrap = document.createElement("div");
        wrap.className = "book-caption is-caption-sky-split";
        const stack = document.createElement("div");
        stack.className = "book-caption-stack";
        const full = document.createElement("p");
        full.className = "book-caption-full";
        const left = document.createElement("p");
        left.className = "book-caption-left";
        stack.appendChild(full);
        stack.appendChild(left);
        wrap.appendChild(stack);
        paper.appendChild(wrap);

        const useEn = bookLang === "en";
        const explicitFull = page.caption && (useEn && page.caption.fullEn != null
          ? page.caption.fullEn
          : page.caption.full);
        const explicitLeft = page.caption && (useEn && page.caption.leftEn != null
          ? page.caption.leftEn
          : page.caption.left);
        const hasExplicit =
          (Array.isArray(explicitFull) && explicitFull.length) ||
          typeof explicitFull === "string" ||
          (Array.isArray(explicitLeft) && explicitLeft.length) ||
          typeof explicitLeft === "string";

        if (hasExplicit) {
          const fullText = Array.isArray(explicitFull)
            ? explicitFull.join(" ")
            : String(explicitFull || "");
          const leftText = Array.isArray(explicitLeft)
            ? explicitLeft.join("\n")
            : String(explicitLeft || "");
          fillCaption(full, fullText);
          if (leftText) {
            left.replaceChildren();
            leftText.split("\n").forEach((line, i) => {
              if (i) left.appendChild(document.createElement("br"));
              appendCaptionRuns(left, line);
            });
          } else {
            left.remove();
          }
        } else {
          layoutSkySplitCaption(wrap, pageBodyText(page));
        }
      } else {
        const cap = document.createElement("p");
        const sky = align === "sky" || align === "top";
        const skyLeft = align === "sky-left" || align === "top-left";
        cap.className = skyLeft
          ? "book-caption is-caption-sky-left"
          : sky
            ? "book-caption is-caption-sky"
            : "book-caption";
        fillCaption(cap, pageBodyText(page));
        paper.appendChild(cap);
      }
    }

    if (opts.folio && mode !== "caption") {
      const folio = document.createElement("span");
      folio.className = `book-folio ${opts.side === "left" ? "is-folio-left" : "is-folio-right"}`;
      folio.textContent = String(opts.folio);
      paper.appendChild(folio);
    }
    return paper;
  }

  function paintSlot(slot, page, folio, interactive, phone, mode) {
    const side = slot.classList.contains("book-page-left") ? "left" : "right";
    const renderMode = mode || "full";
    slot.replaceChildren(renderPaper(page, {
      folio,
      interactive: !!interactive && renderMode !== "caption",
      phone,
      side,
      mode: renderMode,
    }));
    settleSkySplits(slot);
    if (page) slot.dataset.pageId = page.id;
    else delete slot.dataset.pageId;
  }

  function slotShowsPage(slot, page) {
    if (!slot) return false;
    if (!page) return !slot.dataset.pageId;
    return slot.dataset.pageId === page.id && !!slot.querySelector(".book-paper");
  }

  /** 이미 목적 쪽이면 다시 그리지 않음(넘김 후 깜빡임 방지). */
  function ensureSlot(slot, page, folio, phone, mode) {
    if (slotShowsPage(slot, page)) return;
    paintSlot(slot, page, folio, false, phone, mode);
  }

  /**
   * @param {BookPage[]} story
   * @param {number} focus
   * @param {string} pageId
   * @param {boolean} spreadMode
   */
  function visibleCovers(story, focus, pageId) {
    return !!(story[focus] && story[focus].id === pageId);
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

    const topNav = document.createElement("div");
    topNav.className = "book-top-nav";
    const home = document.createElement("a");
    home.className = "book-home";
    home.href = COVER_HOME;
    home.setAttribute("aria-label", "표지로");
    home.innerHTML = '<span class="book-home-icon" aria-hidden="true"></span>';
    const epStart = document.createElement("button");
    epStart.type = "button";
    epStart.className = "book-ep-start";
    epStart.setAttribute("aria-label", "이 이야기 첫 장으로");
    epStart.innerHTML = '<span class="book-ep-start-icon" aria-hidden="true"></span>';
    topNav.append(home, epStart);
    shell.appendChild(topNav);

    /** @type {ReturnType<typeof window.ToriNarration.create>|null} */
    let narration = null;
    if (window.ToriNarration && typeof window.ToriNarration.create === "function") {
      narration = window.ToriNarration.create({
        bookBase: BOOK_BASE,
        audio: opts && opts.audio ? opts.audio : null,
        lang: bookLang,
        onPageCue: (pageId) => {
          if (busy || cueNav) return false;
          const index = storyIndexOf(story, pageId);
          if (index < 0) return false;
          if (visibleCovers(story, focus, pageId)) return true;
          cueNav = true;
          goToIndex(index, { fromCue: true }).finally(() => {
            cueNav = false;
          });
          return true;
        },
      });
      narration.mountControls(shell);
    }

    const audioBar = shell.querySelector(".book-audio");
    const langBtn = document.createElement("button");
    langBtn.type = "button";
    langBtn.className = "book-lang-toggle";
    langBtn.innerHTML =
      '<span class="book-lang-ko" aria-hidden="true">가</span>' +
      '<span class="book-lang-slash" aria-hidden="true">/</span>' +
      '<span class="book-lang-en" aria-hidden="true">A</span>';
    function syncLangBtn() {
      langBtn.classList.toggle("is-en", bookLang === "en");
      langBtn.setAttribute(
        "aria-label",
        bookLang === "en" ? "Switch to Korean" : "영어로 바꾸기"
      );
      langBtn.setAttribute("aria-pressed", bookLang === "en" ? "true" : "false");
      langBtn.title = bookLang === "en" ? "한국어" : "English";
    }
    syncLangBtn();
    langBtn.addEventListener("click", (e) => {
      e.preventDefault();
      e.stopPropagation();
      const next = bookLang === "en" ? "ko" : "en";
      setBookLang(next);
      syncLangBtn();
      paintStatic(focus);
      announce(focus);
      if (narration && typeof narration.setLang === "function") {
        narration.setLang(bookLang, story[focus] ? story[focus].id : "");
      }
    });
    if (audioBar) audioBar.insertBefore(langBtn, audioBar.firstChild);
    else shell.appendChild(langBtn);

    home.addEventListener("click", () => {
      if (narration) narration.pause();
    });
    epStart.addEventListener("click", () => {
      if (narration) narration.pause();
      goToIndex(0);
    });

    function spreadOn() {
      return phone.classList.contains("is-book-spread");
    }

    function layoutFrame() {
      const on = wantsSpread();
      const was = spreadOn();
      phone.classList.toggle("is-book-spread", on);
      const { w: vw, h: vh } = viewportSize();
      if (on) {
        /* 가로·PC·바로가기 가로: 초록 겉표지 없음. 세로 우선 9:16 두 쪽 */
        const ratio = 9 / 8;
        const height = Math.max(1, Math.min(vh || 768, (vw || 1024) / ratio));
        const width = height * ratio;
        phone.style.width = `${Math.round(width)}px`;
        phone.style.height = `${Math.round(height)}px`;
      } else {
        /* 세로·바로가기: 브라우저와 같이 9:16 contain(잘림 없이 전체 표시) */
        const viewW = vw || 360;
        const viewH = vh || 640;
        const width = Math.min(viewW, (viewH * 9) / 16);
        const height = (width * 16) / 9;
        phone.style.width = `${Math.max(1, Math.round(width))}px`;
        phone.style.height = `${Math.max(1, Math.round(height))}px`;
      }
      return was !== on;
    }

    function pagesFor(index) {
      const page = story[index] || null;
      const folio = page ? index + 1 : null;
      if (!spreadOn()) {
        return {
          left: null,
          right: page,
          leftMode: "full",
          rightMode: "full",
          leftFolio: null,
          rightFolio: folio,
        };
      }
      return {
        left: page,
        right: page,
        leftMode: "picture",
        rightMode: "caption",
        leftFolio: folio,
        rightFolio: null,
      };
    }

    function paintStatic(index) {
      const view = pagesFor(index);
      paintSlot(slotLeft, view.left, view.leftFolio, true, phone, view.leftMode);
      paintSlot(slotRight, view.right, view.rightFolio, true, phone, view.rightMode);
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
      const prevOk = stepIndex(focus, -1, story.length) >= 0 || focus <= 0;
      const nextOk =
        stepIndex(focus, 1, story.length) < story.length ||
        focus >= story.length - 1;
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

    /**
     * @param {number} index
     * @param {{ fromCue?: boolean }} [navOpts]
     * @param {{ reusePaint?: boolean }} [paintOpts] 넘김 후 밑장 재사용(재마운트 생략)
     */
    function commit(index, navOpts, paintOpts) {
      focus = index;
      if (paintOpts && paintOpts.reusePaint) {
        const view = pagesFor(index);
        const shown = view.right || view.left;
        phone.dataset.page = shown ? shown.id : "";
        enableDragIn(slotLeft, phone);
        enableDragIn(slotRight, phone);
      } else {
        paintStatic(focus);
      }
      announce(focus);
      const id = story[focus].id;
      setUrl(id);
      document.title = "토리와 친구들 — 토리 이야기";
      if (narration) {
        if (navOpts && navOpts.fromCue) {
          /* 큐로 넘긴 뒤에도 재생 유지(세그먼트 교체·페이지 턴 레이스 보정) */
          if (typeof narration.playIfEnabled === "function") narration.playIfEnabled();
        } else {
          narration.syncToPage(id);
        }
      }
      prefetchNeighborPages(story, focus);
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
      const delta = index - focus;
      if (Math.abs(delta) === 1) {
        await turn(delta > 0 ? 1 : -1, navOpts);
        return;
      }
      busy = true;
      syncEdges();
      commit(index, navOpts);
      busy = false;
      syncEdges();
    }

    function face(page, folio, side, mode) {
      const el = document.createElement("div");
      el.className = "book-turn-face";
      el.appendChild(renderPaper(page, {
        folio,
        interactive: false,
        side,
        mode: mode || "full",
      }));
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
      const next = stepIndex(focus, dir, story.length);
      if (dir < 0 && next < 0) {
        if (narration) narration.pause();
        location.assign(STORY_HUB);
        return;
      }
      if (dir > 0 && next >= story.length) {
        if (narration) narration.pause();
        location.assign(STORY_HUB);
        return;
      }
      if (next < 0 || next >= story.length) return;

      busy = true;
      phone.classList.toggle("is-turning-forward", dir > 0);
      phone.classList.toggle("is-turning-backward", dir < 0);
      syncEdges();
      const from = pagesFor(focus);
      const to = pagesFor(next);

      const sheet = document.createElement("div");
      sheet.className = `book-turn ${dir > 0 ? "is-forward" : "is-backward"}`;
      sheet.setAttribute("aria-hidden", "true");
      sheet.style.transition = "none";
      /* 밑장 미리 그리기 동안 터치가 통과하지 않게 */
      sheet.style.pointerEvents = "auto";

      /*
        펼침 넘김 = 실제 책장:
        - 앞(→): 오른 캡션 장이 책등 기준으로 넘어가며, 뒷면(다음 그림)이
          왼쪽으로 덮인다.
        - 뒤(←): 왼 그림 장이 넘어가며, 뒷면(이전 캡션)이 오른쪽으로 덮인다.
       */
      const front = face(
        dir > 0 ? from.right : (spreadMode ? from.left : story[next]),
        dir > 0 ? from.rightFolio : (spreadMode ? from.leftFolio : next + 1),
        dir > 0 || !spreadMode ? "right" : "left",
        dir > 0 ? from.rightMode : (spreadMode ? from.leftMode : "full")
      );
      front.classList.add("is-front");

      let backPage;
      let backFolio;
      let backSide = "right";
      let backMode = "full";
      if (dir > 0) {
        /* 뒷면 = 다음에 왼쪽에 앉을 그림 */
        backPage = spreadMode ? to.left : to.right;
        backFolio = spreadMode ? to.leftFolio : to.rightFolio;
        backSide = spreadMode ? "left" : "right";
        backMode = spreadMode ? to.leftMode : to.rightMode;
      } else if (spreadMode) {
        /* 뒷면 = 이전에 오른쪽에 앉을 캡션 */
        backPage = to.right;
        backFolio = to.rightFolio;
        backSide = "right";
        backMode = to.rightMode;
      } else {
        backPage = story[next];
        backFolio = next + 1;
      }
      const back = face(backPage, backFolio, backSide, backMode);
      back.classList.add("is-back");
      sheet.append(front, back);
      /* 오버레이를 먼저 얹어 밑장 교체가 비치지 않게 */
      spread.appendChild(sheet);
      settleSkySplits(sheet);
      void sheet.offsetWidth;

      /*
        목적 밑장을 넘김 중에 미리 그림(드래그는 아직 끔).
        펼침: 장이 덮는 쪽 먼저, 반대쪽은 거의 덮일 때.
        세로: 한 슬롯 전부 미리.
       */
      if (spreadMode) {
        if (dir > 0) {
          paintSlot(slotRight, to.right, to.rightFolio, false, phone, to.rightMode);
        } else {
          paintSlot(slotLeft, to.left, to.leftFolio, false, phone, to.leftMode);
        }
      } else {
        paintSlot(slotRight, to.right, to.rightFolio, false, phone, to.rightMode);
      }

      sheet.style.transition = "";

      await new Promise((resolve) => {
        requestAnimationFrame(() => {
          requestAnimationFrame(() => {
            sheet.classList.add("is-go");
            resolve();
          });
        });
      });

      let otherPaintTimer = 0;
      if (spreadMode) {
        otherPaintTimer = window.setTimeout(() => {
          if (dir > 0) {
            paintSlot(slotLeft, to.left, to.leftFolio, false, phone, to.leftMode);
          } else {
            paintSlot(slotRight, to.right, to.rightFolio, false, phone, to.rightMode);
          }
        }, Math.floor(TURN_MS * 0.72));
      }

      await waitTurn(sheet);
      if (otherPaintTimer) {
        window.clearTimeout(otherPaintTimer);
        otherPaintTimer = 0;
      }
      /* 빠진 밑장만 보충 — 이미 그린 쪽은 다시 그리지 않음 */
      if (spreadMode) {
        ensureSlot(slotLeft, to.left, to.leftFolio, phone, to.leftMode);
        ensureSlot(slotRight, to.right, to.rightFolio, phone, to.rightMode);
      } else {
        ensureSlot(slotRight, to.right, to.rightFolio, phone, to.rightMode);
      }
      /* 재마운트 없이 드래그만 켜고 URL·나레이션 동기화 */
      commit(next, navOpts, { reusePaint: true });
      /*
        3D 장에 opacity 페이드(is-settle)를 주면 일부 브라우저에서
        backface-visibility가 깨지며 이전 면(앞면)이 한 프레임 비친다.
        → 밑장을 맞춘 뒤 장은 숨기고(바로가기/WebKit 깜빡임 완화) 다음 프레임에 제거.
       */
      sheet.style.visibility = "hidden";
      sheet.style.pointerEvents = "none";
      await new Promise((resolve) => {
        requestAnimationFrame(() => requestAnimationFrame(resolve));
      });
      sheet.remove();
      phone.classList.add("is-turn-settle");
      phone.classList.remove("is-turning-forward", "is-turning-backward");
      await new Promise((resolve) => window.setTimeout(resolve, Math.min(SETTLE_MS, 80)));
      phone.classList.remove("is-turn-settle");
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
      prefetchNeighborPages(story, focus);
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
    if (window.visualViewport) {
      window.visualViewport.addEventListener("resize", onResize);
    }

    layoutFrame();
    paintStatic(focus);
    announce(focus);
    syncEdges();
    setUrl(story[focus].id);
    document.title = "토리와 친구들 — 토리 이야기";
    if (narration) narration.syncToPage(story[focus].id);
    /* 현재·이웃 쪽 이미지 프리페치 (원본 그대로 캐시만) */
    collectPageImageUrls(story[focus]).forEach(warmUrl);
    prefetchNeighborPages(story, focus);
  }

  /**
   * @param {{ episodes?: Array<{ story?: string[], audio?: any, ready?: boolean, entry?: string|null }>, story?: string[], entry?: string }} manifest
   * @param {string} requested
   * @returns {{ storyIds: string[], audio: any } | null}
   */
  function resolveEpisodeStory(manifest, requested) {
    const episodes = Array.isArray(manifest.episodes) ? manifest.episodes : [];
    for (let i = 0; i < episodes.length; i++) {
      const ep = episodes[i];
      const pages = Array.isArray(ep.story) ? ep.story : [];
      if (!pages.length) continue;
      if (pages.includes(requested)) {
        return { storyIds: pages, audio: ep.audio || null };
      }
    }
    const fallback = Array.isArray(manifest.story) ? manifest.story : [];
    if (fallback.includes(requested)) {
      return { storyIds: fallback, audio: episodeAudioForStory(manifest, fallback) };
    }
    return null;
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
    settleSkySplits(phone);
    const topNav = document.createElement("div");
    topNav.className = "book-top-nav";
    const home = document.createElement("a");
    home.className = "book-home";
    home.href = COVER_HOME;
    home.setAttribute("aria-label", "표지로");
    home.innerHTML = '<span class="book-home-icon" aria-hidden="true"></span>';
    topNav.appendChild(home);
    phone.appendChild(topNav);
    setupPageSwipe(phone, page);
  }

  async function loadPage(id) {
    return fetchJson(pageUrl(id));
  }

  function markStandalone() {
    try {
      const on =
        window.matchMedia("(display-mode: standalone)").matches ||
        window.navigator.standalone === true;
      if (on) document.documentElement.classList.add("is-standalone");
    } catch (_) {
      /* ignore */
    }
  }

  async function init() {
    markStandalone();
    setBookLang(bookLang);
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

    const defaultStory = Array.isArray(manifest.story) ? manifest.story : [];
    const requested = qs("p") || (defaultStory[0] || manifest.entry || "cover");
    const resolved = resolveEpisodeStory(manifest, requested);

    if (resolved && resolved.storyIds.length) {
      try {
        const story = await Promise.all(resolved.storyIds.map((id) => loadPage(id)));
        const index = Math.max(0, story.findIndex((page) => page.id === requested));
        mountStory(phone, story, index, { audio: resolved.audio });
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

  window.ToriBook = { init, loadPage, hrefFor, CACHE_BUST, wantsSpread, getLang: () => bookLang };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
