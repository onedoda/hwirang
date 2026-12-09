(() => {
  const COLORS = ["pink", "yellow", "purple"];
  const SNIFF = ["is-sniff-left", "is-sniff-mid", "is-sniff-right"];
  const GOAL = 5;

  const flowersEl = document.getElementById("flowers");
  const banguli = document.getElementById("banguli");
  const statusEl = document.getElementById("status");
  const dotsEl = document.getElementById("dots");
  const overlay = document.getElementById("overlay");
  const againBtn = document.getElementById("againBtn");

  let score = 0;
  let locked = false;
  let scentIndex = 0;

  function sfx(name) {
    if (!window.PlaySfx) return;
    if (typeof window.PlaySfx.unlock === "function") window.PlaySfx.unlock();
    if (typeof window.PlaySfx[name] === "function") window.PlaySfx[name]();
  }

  function setDots() {
    [...dotsEl.children].forEach((d, i) => d.classList.toggle("is-on", i < score));
  }

  function clearSniff() {
    banguli.classList.remove("is-sniff-left", "is-sniff-mid", "is-sniff-right", "is-happy");
  }

  function buildRound() {
    locked = false;
    clearSniff();
    scentIndex = Math.floor(Math.random() * 3);
    flowersEl.innerHTML = "";
    COLORS.forEach((color, i) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "flower" + (i === scentIndex ? " is-scent" : "");
      btn.dataset.color = color;
      btn.dataset.index = String(i);
      btn.setAttribute("aria-label", color + " 꽃");
      btn.innerHTML = `
        <span class="scent-wisp" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></span>
        <span class="flower-bloom" aria-hidden="true">
          <span class="flower-petal"></span>
          <span class="flower-petal"></span>
          <span class="flower-petal"></span>
          <span class="flower-petal"></span>
          <span class="flower-petal"></span>
          <span class="flower-center"></span>
        </span>
        <span class="flower-leaf" aria-hidden="true"></span>
        <span class="flower-stem" aria-hidden="true"></span>
      `;
      btn.addEventListener("pointerdown", () => onPick(i, btn));
      flowersEl.appendChild(btn);
    });
    statusEl.textContent = "향기 나는 꽃을 눌러 봐";
    setDots();
  }

  function onPick(index, btn) {
    if (locked) return;
    locked = true;
    clearSniff();
    banguli.classList.add(SNIFF[index]);

    if (index === scentIndex) {
      btn.classList.add("is-ok");
      banguli.classList.add("is-happy");
      sfx("banguli");
      score += 1;
      setDots();
      statusEl.textContent = "향기 좋다~!";
      setTimeout(() => {
        if (score >= GOAL) {
          sfx("win");
          overlay.hidden = false;
        } else {
          buildRound();
        }
      }, 700);
    } else {
      btn.classList.add("is-wrong");
      sfx("oops");
      statusEl.textContent = "다른 꽃이야~ 다시!";
      setTimeout(() => {
        btn.classList.remove("is-wrong");
        clearSniff();
        locked = false;
      }, 450);
    }
  }

  function restart() {
    score = 0;
    overlay.hidden = true;
    buildRound();
  }

  againBtn.addEventListener("click", restart);
  buildRound();
})();
