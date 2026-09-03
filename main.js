import * as Chain from "./chain.js";

const R = window.DecayRenderer;
const MAX_SUPPLY = 3000;
const $ = (id) => document.getElementById(id);
const pad = (n) => String(n).padStart(4, "0");

let state = {
  account: null,
  totalSupply: 0,
  maxSupply: MAX_SUPPLY,
};

init();

async function init() {
  setupHero();
  setupTiers();
  setupPreview();
  setupMint();
  setupWallet();
  refreshStats();
  setInterval(refreshStats, 20_000);
  state.account = await Chain.currentAccount();
  paintWallet();
}

function setupHero() {
  const heroArt = $("heroArt");
  let id = Math.floor(Math.random() * MAX_SUPPLY);
  paintTo(heroArt, id, 12);
  setInterval(() => {
    id = Math.floor(Math.random() * MAX_SUPPLY);
    paintTo(heroArt, id, Math.floor(Math.random() * 60));
  }, 6000);
}

function setupTiers() {
  const samples = [
    { views: 0, label: "tier 0", state: "PRISTINE" },
    { views: 120, label: "tier 1", state: "MARKED" },
    { views: 340, label: "tier 2", state: "WOUNDED" },
    { views: 680, label: "tier 3", state: "FADING" },
    { views: 950, label: "tier 4", state: "SHATTERING" },
  ];
  const id = 42;
  $("tierGrid").innerHTML = samples.map(s => `
    <div class="tier-card">
      ${R.svg(id, s.views, state.totalSupply || MAX_SUPPLY, MAX_SUPPLY)}
      <div class="label"><span>${s.state}</span><b>${s.label}</b></div>
    </div>
  `).join("");
}

function setupPreview() {
  const idInput = $("idInput");
  const viewInput = $("viewInput");
  const idVal = $("idValue");
  const viewVal = $("viewValue");
  const canvas = $("previewCanvas");
  const meta = $("previewMeta");

  function update() {
    const id = parseInt(idInput.value, 10);
    const views = parseInt(viewInput.value, 10);
    idVal.textContent = pad(id);
    viewVal.textContent = views;
    paintTo(canvas, id, views);
    const m = R.meta(id, views, state.totalSupply || MAX_SUPPLY, MAX_SUPPLY);
    meta.innerHTML = `
      <div><span>state</span><b>${m.state}</b></div>
      <div><span>tier</span><b>${m.tier} / 4</b></div>
      <div><span>integrity</span><b>${m.integrity}%</b></div>
      <div><span>palette</span><b>${m.paletteName}</b></div>
    `;
  }
  idInput.addEventListener("input", update);
  viewInput.addEventListener("input", update);
  $("randomBtn").addEventListener("click", () => {
    idInput.value = Math.floor(Math.random() * MAX_SUPPLY);
    viewInput.value = Math.floor(Math.random() * 1001);
    update();
  });
  update();
}

function setupMint() {
  const idInput = $("mintIdInput");
  const idVal = $("mintIdValue");
  idInput.addEventListener("input", () => { idVal.textContent = pad(parseInt(idInput.value, 10)); });

  $("mintBtn").addEventListener("click", async () => {
    const msg = $("mintMsg");
    try {
      if (!state.account) {
        state.account = await Chain.connect();
        paintWallet();
      }
      const id = parseInt(idInput.value, 10);
      msg.textContent = "submitting…";
      msg.className = "msg pending";
      const tx = await Chain.mint(id, state.account);
      msg.innerHTML = `mint sent · <a href="${Chain.EXPLORER_URL}/tx/${tx}" target="_blank">tx</a>`;
      msg.className = "msg ok";
      setTimeout(refreshStats, 8000);
    } catch (e) {
      msg.textContent = niceErr(e);
      msg.className = "msg err";
    }
  });
}

function setupWallet() {
  $("walletBtn").addEventListener("click", async () => {
    try {
      state.account = await Chain.connect();
      await Chain.switchToChain();
      paintWallet();
    } catch (e) {
      alert(niceErr(e));
    }
  });
  if (window.ethereum) {
    window.ethereum.on?.("accountsChanged", (accs) => {
      state.account = accs[0] ?? null;
      paintWallet();
    });
  }
}

function paintWallet() {
  const btn = $("walletBtn");
  if (state.account) {
    btn.textContent = Chain.shortAddr(state.account);
    btn.classList.add("connected");
  } else {
    btn.textContent = "connect";
    btn.classList.remove("connected");
  }
}

async function refreshStats() {
  try {
    const s = await Chain.stats();
    state = { ...state, ...s };
    $("statMinted").textContent = `${s.totalSupply} / ${s.maxSupply}`;
    $("statRemaining").textContent = s.maxSupply - s.totalSupply;
  } catch (e) {
    console.warn("stats", e);
  }
}

function paintTo(el, id, views) {
  el.innerHTML = R.svg(id, views, state.totalSupply || MAX_SUPPLY, MAX_SUPPLY);
}

function niceErr(e) {
  const m = e?.shortMessage || e?.message || String(e);
  if (m.includes("User rejected")) return "rejected in wallet";
  if (m.includes("AlreadyMinted")) return "that ID is taken";
  if (m.includes("WalletAlreadyMinted")) return "this wallet already minted";
  if (m.includes("TokenIdOutOfRange")) return "id must be 0–2999";
  if (m.length > 140) return m.slice(0, 140) + "…";
  return m;
}
