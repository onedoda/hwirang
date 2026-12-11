(() => {
  const ROUND_GOAL = 5;
  const GOALS = [
    ["pink", "blue", "pink"],
    ["blue", "pink", "blue"],
    ["pink", "pink", "blue"],
    ["blue", "blue", "pink"],
  ];
  const SPOT_POS = [
    { left: "18%", top: "22%" },
    { left: "55%", top: "18%" },
    { left: "36%", top: "55%" },
  ];

  const goalEl = document.getElementById("goal");
  const dotsEl = document.getElementById("dots");
  const statusEl = document.getElementById("status");
  const spotsEl = document.getElementById("spots");
  const dropzone = document.getElementById("dropzone");
  const yoni = document.getElementById("yoni");
  const scentEl = document.getElementById("scent");
  const overlay = document.getElementById("overlay");
  const againBtn = document.getElementById("againBtn");
  const flowerBtns = [...document.querySelectorAll(".drag-flower")];

  let goal = [];
  let placed = [];
  let locked = false;
  let wins = 0;
  let scentTimer = 0;

  function sfx(name) {
    if (!window.PlaySfx) return;
    if (typeof window.PlaySfx.unlock === "function") window.PlaySfx.unlock();
    if (typeof window.PlaySfx[name] === "function") window.PlaySfx[name]();
  }

  function setDots() {
    [...dotsEl.children].forEach((d, i) => d.classList.toggle("is-on", i < wins));
  }

  function renderGoal() {
    goalEl.innerHTML = '<span class="label">이렇게!</span>';
    goal.forEach((c) => {
      const s = document.createElement("span");
      s.className = "swatch " + c;
      goalEl.appendChild(s);
    });
  }

  function resetFlowers() {
    const supply = goal.slice().sort(() => Math.random() - 0.5);
    flowerBtns.forEach((btn, i) => {
      const color = supply[i] || "pink";
      btn.dataset.color = color;
      btn.setAttribute("aria-label", color === "pink" ? "분홍 꽃" : "파란 꽃");
      btn.classList.remove("is-used", "is-dragging");
      btn.style.transform = "";
      btn.style.left = "";
      btn.style.top = "";
      btn.style.position = "";
      btn.style.width = "";
      btn.style.zIndex = "";
      btn.hidden = false;
    });
  }

  function startRound() {
    locked = false;
    placed = [];
    spotsEl.innerHTML = "";
    yoni.classList.remove("is-wiggle", "is-wink");
    goal = GOALS[Math.floor(Math.random() * GOALS.length)].slice();
    renderGoal();
    resetFlowers();
    statusEl.textContent = "꽃을 요니에게 끌어다 붙여!";
  }

  function clearScent() {
    window.clearTimeout(scentTimer);
    if (scentEl) scentEl.classList.remove("is-on");
  }

  /* p21 꽃향기 — 세 색을 다 맞출 때마다 한 차례 피어오름 */
  function playScent() {
    if (!scentEl) return;
    scentEl.classList.remove("is-on");
    void scentEl.offsetWidth;
    scentEl.classList.add("is-on");
    window.clearTimeout(scentTimer);
    scentTimer = window.setTimeout(() => {
      scentEl.classList.remove("is-on");
    }, 6400);
  }

  function startGame() {
    wins = 0;
    setDots();
    clearScent();
    overlay.hidden = true;
    startRound();
  }

  function orderMatch() {
    return placed.length === goal.length && placed.every((c, i) => c === goal[i]);
  }

  function addSpot(color) {
    const i = placed.length;
    const spot = document.createElement("span");
    spot.className = "spot " + color;
    const pos = SPOT_POS[i] || SPOT_POS[SPOT_POS.length - 1];
    spot.style.left = pos.left;
    spot.style.top = pos.top;
    spotsEl.appendChild(spot);
    placed.push(color);
  }

  function checkWin() {
    const i = placed.length - 1;
    if (placed[i] !== goal[i]) {
      locked = true;
      sfx("oops");
      statusEl.textContent = "순서가 달라~ 다시!";
      setTimeout(startRound, 700);
      return;
    }
    if (placed.length < goal.length) {
      statusEl.textContent = "좋아요! 다음 색~";
      return;
    }
    if (orderMatch()) {
      locked = true;
      wins += 1;
      setDots();
      yoni.classList.add("is-wiggle", "is-wink");
      playScent();
      sfx("ok");
      statusEl.textContent = "예쁘다 예뻐!";
      if (wins >= ROUND_GOAL) {
        sfx("win");
        setTimeout(() => { overlay.hidden = false; }, 550);
      } else {
        setTimeout(startRound, 700);
      }
    }
  }

  function bindDrag(btn) {
    let dragging = false;
    let pointerId = null;
    let startRect = null;

    function clearDragStyle() {
      btn.style.position = "";
      btn.style.left = "";
      btn.style.top = "";
      btn.style.width = "";
      btn.style.zIndex = "";
    }

    const onDown = (e) => {
      if (locked || btn.classList.contains("is-used")) return;
      if (window.PlaySfx && typeof window.PlaySfx.unlock === "function") {
        window.PlaySfx.unlock();
      }
      dragging = true;
      pointerId = e.pointerId;
      btn.setPointerCapture(pointerId);
      startRect = btn.getBoundingClientRect();
      btn.classList.add("is-dragging");
      btn.style.position = "fixed";
      btn.style.zIndex = "100";
      btn.style.width = startRect.width + "px";
      btn.style.left = startRect.left + "px";
      btn.style.top = startRect.top + "px";
      sfx("soft");
      e.preventDefault();
    };

    const onMove = (e) => {
      if (!dragging || e.pointerId !== pointerId) return;
      btn.style.left = e.clientX - startRect.width / 2 + "px";
      btn.style.top = e.clientY - startRect.height / 2 + "px";
    };

    const onUp = (e) => {
      if (!dragging || e.pointerId !== pointerId) return;
      dragging = false;
      btn.classList.remove("is-dragging");
      try { btn.releasePointerCapture(pointerId); } catch (_) {}

      const flowerRect = btn.getBoundingClientRect();
      const zoneRect = dropzone.getBoundingClientRect();
      const cx = flowerRect.left + flowerRect.width / 2;
      const cy = flowerRect.top + flowerRect.height / 2;
      const hit =
        cx >= zoneRect.left &&
        cx <= zoneRect.right &&
        cy >= zoneRect.top &&
        cy <= zoneRect.bottom;

      if (hit) {
        const color = btn.dataset.color;
        btn.classList.add("is-used");
        clearDragStyle();
        btn.hidden = true;
        addSpot(color);
        sfx("yoni");
        yoni.classList.remove("is-wiggle");
        void yoni.offsetWidth;
        yoni.classList.add("is-wiggle");
        checkWin();
      } else {
        clearDragStyle();
        sfx("oops");
      }
      pointerId = null;
    };

    btn.addEventListener("pointerdown", onDown);
    btn.addEventListener("pointermove", onMove);
    btn.addEventListener("pointerup", onUp);
    btn.addEventListener("pointercancel", onUp);
  }

  flowerBtns.forEach(bindDrag);
  againBtn.addEventListener("click", startGame);
  startGame();
})();
