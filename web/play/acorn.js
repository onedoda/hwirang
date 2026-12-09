(() => {
  const GOAL = 5;
  const stage = document.getElementById("stage");
  const field = document.getElementById("field");
  const player = document.getElementById("player");
  const basket = document.getElementById("basket");
  const statusEl = document.getElementById("status");
  const dotsEl = document.getElementById("dots");
  const tori = document.getElementById("tori");
  const overlay = document.getElementById("overlay");
  const againBtn = document.getElementById("againBtn");

  let score = 0;
  let running = false;
  let spawnTimer = null;
  let items = new Set();
  let playerX = 36;
  let dragging = false;
  let pointerId = null;
  let faceTimer = null;

  const FALL_SRC = {
    acorn: "./assets/fall_acorn.png?v=p16",
    leaf: "./assets/fall_leaf.png?v=p16",
    rock: "./assets/fall_rock.png?v=p16",
  };

  function sfx(name) {
    if (!window.PlaySfx) return;
    if (typeof window.PlaySfx.unlock === "function") window.PlaySfx.unlock();
    if (typeof window.PlaySfx[name] === "function") window.PlaySfx[name]();
  }

  function setDots() {
    [...dotsEl.children].forEach((d, i) => d.classList.toggle("is-on", i < score));
    basket.dataset.count = String(score);
  }

  function setPlayerX(pct) {
    playerX = Math.min(72, Math.max(4, pct));
    player.style.left = playerX + "%";
  }

  function clearItems() {
    items.forEach((it) => {
      if (it.raf) cancelAnimationFrame(it.raf);
      it.el.remove();
    });
    items.clear();
  }

  function stop() {
    running = false;
    if (spawnTimer) {
      clearTimeout(spawnTimer);
      spawnTimer = null;
    }
    clearItems();
  }

  function hitBasket(el) {
    const itemRect = el.getBoundingClientRect();
    const basketRect = basket.getBoundingClientRect();
    const cx = itemRect.left + itemRect.width / 2;
    const cy = itemRect.top + itemRect.height * 0.7;
    const padX = basketRect.width * 0.05;
    return (
      cx >= basketRect.left + padX &&
      cx <= basketRect.right - padX &&
      cy >= basketRect.top &&
      cy <= basketRect.bottom + basketRect.height * 0.2
    );
  }

  function setFace(kind) {
    if (faceTimer) {
      clearTimeout(faceTimer);
      faceTimer = null;
    }
    tori.classList.remove("is-cheer", "is-happy", "is-sad");
    void tori.offsetWidth;
    if (kind === "happy") {
      tori.classList.add("is-happy", "is-cheer");
    } else if (kind === "sad") {
      tori.classList.add("is-sad");
    }
    faceTimer = setTimeout(() => {
      tori.classList.remove("is-happy", "is-sad", "is-cheer");
      faceTimer = null;
    }, 700);
  }

  function catchItem(item) {
    if (item.dead || !running) return;
    item.dead = true;
    if (item.raf) cancelAnimationFrame(item.raf);
    items.delete(item);
    item.el.classList.add("is-caught");

    if (item.kind === "acorn") {
      score += 1;
      setDots();
      sfx("tori");
      setFace("happy");
      statusEl.textContent = "받았다!";
      if (score >= GOAL) {
        stop();
        sfx("win");
        statusEl.textContent = "바구니 가득!";
        overlay.hidden = false;
      }
    } else {
      sfx("oops");
      setFace("sad");
      statusEl.textContent = item.kind === "leaf" ? "나뭇잎이야~" : "돌멩이야~";
    }
    setTimeout(() => item.el.remove(), 280);
  }

  function spawn() {
    if (!running || score >= GOAL) return;
    const kinds = ["acorn", "acorn", "acorn", "leaf", "rock"];
    const kind = kinds[Math.floor(Math.random() * kinds.length)];
    const el = document.createElement("div");
    el.className = "fall-item is-" + kind;
    el.setAttribute("aria-hidden", "true");
    el.innerHTML = `<img class="glyph" src="${FALL_SRC[kind]}" alt="" draggable="false" decoding="async" />`;
    el.style.left = 8 + Math.random() * 72 + "%";
    field.appendChild(el);

    const speed = 0.009 + Math.random() * 0.006;
    const item = { el, y: -14, speed, kind, raf: 0, dead: false };
    items.add(item);

    const tick = () => {
      if (item.dead || !running) return;
      item.y += item.speed * 16;
      el.style.top = item.y + "%";
      if (hitBasket(el)) {
        catchItem(item);
        return;
      }
      if (item.y > 96) {
        item.dead = true;
        items.delete(item);
        el.remove();
        return;
      }
      item.raf = requestAnimationFrame(tick);
    };
    item.raf = requestAnimationFrame(tick);
    scheduleSpawn();
  }

  function scheduleSpawn() {
    if (!running || score >= GOAL) return;
    spawnTimer = setTimeout(spawn, 1200 + Math.random() * 900);
  }

  function onPointerDown(e) {
    if (!running || overlay.hidden === false) return;
    if (window.PlaySfx && typeof window.PlaySfx.unlock === "function") {
      window.PlaySfx.unlock();
    }
    dragging = true;
    pointerId = e.pointerId;
    player.classList.add("is-dragging");
    try { player.setPointerCapture(pointerId); } catch (_) {}
    sfx("soft");
    moveToPointer(e);
    e.preventDefault();
  }

  function moveToPointer(e) {
    const rect = stage.getBoundingClientRect();
    setPlayerX(((e.clientX - rect.left) / rect.width) * 100 - 16);
  }

  function onPointerMove(e) {
    if (!dragging || e.pointerId !== pointerId) return;
    moveToPointer(e);
  }

  function onPointerUp(e) {
    if (!dragging || e.pointerId !== pointerId) return;
    dragging = false;
    pointerId = null;
    player.classList.remove("is-dragging");
    try { player.releasePointerCapture(e.pointerId); } catch (_) {}
  }

  function start() {
    stop();
    if (faceTimer) {
      clearTimeout(faceTimer);
      faceTimer = null;
    }
    tori.classList.remove("is-cheer", "is-happy", "is-sad");
    score = 0;
    setDots();
    setPlayerX(36);
    overlay.hidden = true;
    statusEl.textContent = "토리를 움직여 도토리를 받아!";
    running = true;
    scheduleSpawn();
  }

  player.addEventListener("pointerdown", onPointerDown);
  player.addEventListener("pointermove", onPointerMove);
  player.addEventListener("pointerup", onPointerUp);
  player.addEventListener("pointercancel", onPointerUp);
  againBtn.addEventListener("click", start);
  start();
})();
