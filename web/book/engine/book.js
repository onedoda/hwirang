(() => {
  const CACHE_BUST = "b1";

  /** @typedef {{ id: string, kind: "custom"|"scene", title?: string, url?: string, text?: string, prev?: string|null, next?: string|null, assetBase?: string, layers?: Array<any>, caption?: any }} BookPage */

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

  function ensurePhoneFrame(phone) {
    if (!phone) return;
    const apply = () => {
      const r = phone.getBoundingClientRect();
      if (r.width >= 80 && r.height >= 120) return;
      const vv = window.visualViewport;
      const vw = (vv && vv.width) || window.innerWidth || 360;
      const vh = (vv && vv.height) || window.innerHeight || 640;
      const w = Math.min(vw, (vh * 9) / 16);
      const h = Math.min(vh, (vw * 16) / 9);
      phone.style.width = `${Math.max(w, 1)}px`;
      phone.style.height = `${Math.max(h, 1)}px`;
    };
    apply();
    requestAnimationFrame(apply);
    window.addEventListener("resize", apply);
    window.addEventListener("orientationchange", () => setTimeout(apply, 50));
    if (window.visualViewport) {
      window.visualViewport.addEventListener("resize", apply);
    }
  }

  function goCustom(page) {
    const target = page.url || "/";
    location.replace(target);
  }

  function hrefFor(id) {
    if (!id) return null;
    if (id === "cover") return "/";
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
      if (dx < 0 && page.next) {
        location.href = hrefFor(page.next);
      } else if (dx > 0 && page.prev) {
        location.href = hrefFor(page.prev);
      }
    });

    phone.addEventListener("pointercancel", () => { tracking = false; });
  }

  /**
   * @param {HTMLElement} phone
   * @param {BookPage} page
   */
  function renderScene(phone, page) {
    phone.innerHTML = "";
    phone.dataset.page = page.id;

    const stage = document.createElement("div");
    stage.className = "book-stage";
    phone.appendChild(stage);

    const layers = Array.isArray(page.layers) ? page.layers.slice() : [];
    layers.sort((a, b) => (a.z || 0) - (b.z || 0));

    layers.forEach((layer) => {
      const role = layer.role || (layer.id === "bg" ? "bg" : "prop");
      const el = document.createElement("img");
      el.className = "book-layer";
      el.dataset.role = role;
      el.dataset.layerId = layer.id || "";
      el.alt = layer.alt || "";
      el.draggable = false;
      el.src = assetUrl(page, layer.src);
      el.style.zIndex = String(layer.z || 0);

      if (role !== "bg" && layer.pos) {
        if (layer.pos.left != null) el.style.left = `${layer.pos.left}%`;
        if (layer.pos.top != null) el.style.top = `${layer.pos.top}%`;
        if (layer.pos.width != null) el.style.width = `${layer.pos.width}%`;
        if (layer.pos.height != null) el.style.height = `${layer.pos.height}%`;
      }

      applyAnims(el, layer.anims);

      if (layer.draggable) {
        el.dataset.draggable = "true";
        setupDrag(el, phone);
      }

      stage.appendChild(el);
    });

    if (page.text) {
      const cap = document.createElement("p");
      cap.className = "book-caption";
      cap.textContent = page.text;
      phone.appendChild(cap);
    }

    const prevHref = hrefFor(page.prev);
    const nextHref = hrefFor(page.next);

    const prev = document.createElement("a");
    prev.className = "book-nav book-nav-prev";
    prev.setAttribute("aria-label", "이전 페이지");
    prev.textContent = "‹";
    if (prevHref) prev.href = prevHref;
    else prev.hidden = true;
    phone.appendChild(prev);

    const next = document.createElement("a");
    next.className = "book-nav book-nav-next";
    next.setAttribute("aria-label", "다음 페이지");
    next.textContent = "›";
    if (nextHref) next.href = nextHref;
    else next.hidden = true;
    phone.appendChild(next);

    setupPageSwipe(phone, page);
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

  async function loadPage(id) {
    return fetchJson(pageUrl(id));
  }

  async function init() {
    const phone = document.getElementById("book");
    if (!phone) return;
    ensurePhoneFrame(phone);

    let manifest;
    try {
      manifest = await fetchJson(`${BOOK_BASE}manifest.json?v=${CACHE_BUST}`);
    } catch (err) {
      console.error(err);
      showError(phone, "책 목록을 불러오지 못했어요.", "/", "표지로");
      return;
    }

    const requested = qs("p") || manifest.entry || "cover";
    let page;
    try {
      page = await loadPage(requested);
    } catch (err) {
      console.error(err);
      showError(phone, `「${requested}」 페이지가 아직 없어요.`, "/", "표지로");
      return;
    }

    document.title = page.title
      ? `토리와 친구들 — ${page.title}`
      : "토리와 친구들";

    if (page.kind === "custom") {
      goCustom(page);
      return;
    }

    if (page.kind !== "scene") {
      showError(phone, "알 수 없는 페이지 형식이에요.", "/", "표지로");
      return;
    }

    renderScene(phone, page);
  }

  window.ToriBook = {
    init,
    loadPage,
    hrefFor,
    CACHE_BUST,
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
