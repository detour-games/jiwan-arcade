const find = (id) => document.getElementById(id);
const invoke = (method, ...args) => DotNet.invokeMethodAsync("FootballWeb", method, ...args);
const game = find("game");
const art = find("art");
const pitch = find("pitch");
const field = find("picture");
const note = find("note");
const actions = find("actions");
const tables = find("tables");
const storageKey = "jiwan-football-fan-1993:" + new URL("./", document.baseURI).pathname;
const music = new Audio();
music.loop = true;

let ready = false;
let pitchFailed = false;
let muted = false;
let busy = false;
let stopped = false;
let route = "";
let lastUi = "";
let lastPausedPitch = "";
let lastTime = 0;

function text(id, value) { find(id).textContent = value ?? ""; }

function loadPitch() {
  if (!pitch.hasAttribute("src")) pitch.src = "./pitch/index.html?v=2";
}

window.addEventListener("message", (event) => {
  if (event.origin !== location.origin || event.source !== pitch.contentWindow) return;
  const status = event.data?.pitchStatus;
  if (typeof status !== "string") return;
  if (status === "ready" || status.startsWith("error:")) {
    ready = true;
    lastPausedPitch = "";
  }
  if (status.startsWith("error:")) pitchFailed = true;
});

function applyAudio(cues) {
  for (const cue of cues) {
    if (cue.kind === "stop") {
      music.pause();
      music.removeAttribute("src");
    } else if (cue.kind === "music") {
      music.src = cue.path;
      music.volume = cue.volume;
      music.muted = muted;
      music.play().catch(() => {});
    } else if (cue.kind === "effect" && !muted) {
      const effect = new Audio(cue.path);
      effect.volume = cue.volume;
      effect.play().catch(() => {});
    } else if (cue.kind === "volume") {
      music.volume = cue.volume;
    }
  }
}

function button(label, key, enabled = true, preview = "") {
  const item = document.createElement("button");
  item.type = "button";
  item.textContent = label;
  item.dataset.action = key;
  item.disabled = !enabled;
  item.addEventListener("pointerenter", () => { route = preview; });
  item.addEventListener("focus", () => { route = preview; });
  item.addEventListener("pointerleave", () => { route = ""; });
  item.addEventListener("blur", () => { route = ""; });
  item.addEventListener("click", () => act(key));
  return item;
}

function renderTables(data) {
  tables.hidden = data.length === 0;
  tables.replaceChildren();
  for (const entry of data) {
    const table = document.createElement("table");
    const head = table.createTHead().insertRow();
    for (const title of entry.columns) {
      const header = document.createElement("th");
      header.scope = "col";
      header.textContent = title;
      head.append(header);
    }
    const body = table.createTBody();
    for (const row of entry.rows) {
      const element = body.insertRow();
      row.values.forEach((value, index) => {
        const cell = element.insertCell();
        if (index === 0 && row.key) cell.append(button(value, row.key));
        else cell.textContent = value;
      });
    }
    tables.append(table);
  }
}

function renderUi(ui) {
  const signature = JSON.stringify(ui);
  if (signature === lastUi) return;
  lastUi = signature;
  text("location", ui.location);
  text("date", ui.date);
  text("funds", ui.funds ? "资金 " + ui.funds : "");
  note.hidden = !ui.note && !ui.waiting;
  note.textContent = ui.note || (ui.waiting ? "比赛处理中…" : "");
  game.classList.toggle("is-narrating", ui.narration);
  if (ui.image && art.getAttribute("src") !== ui.image) art.src = ui.image;
  art.hidden = !ui.image || ui.showPitch;
  const focused = document.activeElement?.dataset?.action;
  actions.replaceChildren(...ui.buttons.map((entry) => button(entry.label, entry.id, entry.enabled, entry.route)));
  if (focused) Array.from(actions.children).find((item) => item.dataset.action === focused)?.focus({ preventScroll: true });
  renderTables(ui.tables);
}

function renderPitch(frame, showPitch) {
  const fallback = find("pitch-fallback");
  pitch.hidden = !frame || pitchFailed;
  pitch.classList.toggle("is-preparing", !showPitch);
  fallback.hidden = !frame || !pitchFailed || !showPitch;
  if (!frame) {
    lastPausedPitch = "";
    return;
  }
  loadPitch();
  const preview = { ...frame, focus: route };
  if (frame.paused && !frame.reset && frame.actions.length === 0) {
    const signature = JSON.stringify(preview);
    if (signature === lastPausedPitch) return;
    lastPausedPitch = signature;
  } else {
    lastPausedPitch = "";
  }
  if (!pitchFailed) {
    pitch.contentWindow?.postMessage(preview, location.origin);
    return;
  }
  if (!showPitch) return;
  const width = fallback.width = Math.floor(field.clientWidth);
  const height = fallback.height = Math.floor(field.clientHeight);
  const pen = fallback.getContext("2d");
  const left = width * .055;
  const top = height * .10;
  const pitchWidth = width - left * 2;
  const pitchHeight = height - top * 2;
  const drawX = (position) => left + position.x / frame.pitchLength * pitchWidth;
  const drawY = (position) => top + position.y / frame.pitchWidth * pitchHeight;
  pen.fillStyle = "#22533d";
  pen.fillRect(0, 0, width, height);
  pen.strokeStyle = "#d6e4cb";
  pen.strokeRect(left, top, pitchWidth, pitchHeight);
  pen.beginPath();
  pen.moveTo(width / 2, top);
  pen.lineTo(width / 2, top + pitchHeight);
  pen.stroke();
  for (const item of [...frame.players, frame.ball]) {
    pen.beginPath();
    pen.fillStyle = item.team === 0 ? "#66d3f1" : item.team === 1 ? "#ff766d" : "#ffffff";
    pen.arc(drawX(item.position), drawY(item.position), item.team === undefined ? 4 : 6, 0, Math.PI * 2);
    pen.fill();
  }
  pen.font = "600 16px sans-serif";
  pen.textAlign = "center";
  pen.fillStyle = "#fff1d3";
  pen.fillText(frame.home + " " + frame.homeScore + " : " + frame.awayScore + " " + frame.away, width / 2, Math.max(18, top - 6));
}

async function save() {
  const data = await invoke("Save");
  try { localStorage.setItem(storageKey, data); } catch {}
}

async function act(key) {
  if (busy || stopped) return;
  busy = true;
  route = "";
  if (music.getAttribute("src") && !muted) music.play().catch(() => {});
  try {
    await invoke("Act", key);
  } catch (error) {
    showError(new Error("Act " + key + ": " + error));
  } finally {
    busy = false;
  }
}

function showError(error) {
  stopped = true;
  console.error(error);
  const warning = game.hidden ? find("startup") : note;
  warning.hidden = false;
  warning.textContent = "游戏遇到错误。请刷新页面重试。";
}

async function update(now) {
  const elapsed = lastTime ? now - lastTime : 0;
  if (!stopped && elapsed >= 42 && !busy) {
    lastTime = now;
    busy = true;
    try {
      const frame = JSON.parse(await invoke("Tick", elapsed, field.clientWidth, field.clientHeight, ready));
      if (frame.ui) renderUi(frame.ui);
      renderPitch(frame.pitch, frame.showPitch);
      applyAudio(frame.audio);
    } catch (error) {
      showError(error);
    } finally {
      busy = false;
    }
  }
  if (!stopped) requestAnimationFrame(update);
}

find("mute").addEventListener("click", (event) => {
  muted = !muted;
  music.muted = muted;
  event.currentTarget.setAttribute("aria-pressed", String(muted));
  event.currentTarget.textContent = muted ? "已静音" : "音效";
  if (!muted && music.getAttribute("src")) music.play().catch(() => {});
});

find("restart").addEventListener("click", async () => {
  if (busy || !window.confirm("重新开始本局？")) return;
  busy = true;
  try {
    await invoke("Restart");
    try { localStorage.removeItem(storageKey); } catch {}
    lastUi = "";
  } catch (error) {
    showError(error);
  } finally {
    busy = false;
  }
});

find("save").addEventListener("click", async (event) => {
  if (busy || stopped) return;
  const control = event.currentTarget;
  try {
    await save();
    control.textContent = "已存档";
    setTimeout(() => { control.textContent = "存档"; }, 1600);
  } catch (error) {
    console.error(error);
    control.textContent = "存档失败";
  }
});

document.addEventListener("keydown", (event) => {
  if (event.code !== "Space" || event.repeat || event.target.closest("button")) return;
  const next = actions.querySelector('[data-action="continue"]:not(:disabled)');
  if (next) { event.preventDefault(); next.click(); }
});

try {
  const appReady = new Promise((resolve) => { window.footballBrowserReady = resolve; });
  await Blazor.start();
  await appReady;
  delete window.footballBrowserReady;
  let saved = null;
  try { saved = localStorage.getItem(storageKey); } catch {}
  await invoke("Initialize", new URL("game-data.zip", document.baseURI).href, saved);
  find("startup").hidden = true;
  game.hidden = false;
  lastTime = performance.now() - 42;
  requestAnimationFrame(update);
  if (window.requestIdleCallback) requestIdleCallback(loadPitch, { timeout: 1200 });
  else requestAnimationFrame(() => requestAnimationFrame(loadPitch));
} catch (error) {
  showError(error);
}
