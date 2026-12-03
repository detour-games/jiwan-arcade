import { communityUrl, visitorId } from "./community.js?v=1";

const labels = ["很差", "较差", "还行", "推荐", "力荐"];
const storagePrefix = "jiwan-arcade:rating:";

function readRating(gameId) {
  try {
    const rating = Number(localStorage.getItem(storagePrefix + gameId));
    return Number.isInteger(rating) && rating >= 1 && rating <= labels.length ? rating : 0;
  } catch {
    return 0;
  }
}

export function watchRatings(refresh) {
  window.addEventListener("storage", ({ key }) => {
    if (key === null || key.startsWith(storagePrefix)) refresh();
  });
  window.addEventListener("pageshow", ({ persisted }) => {
    if (persisted) refresh();
  });
}

async function sendRating(gameId, score, api, importExisting = false) {
  const endpoint = communityUrl("/api/game-ratings", api);
  endpoint.searchParams.set("game", gameId);
  const response = await fetch(endpoint, {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ visitorId: visitorId(), score, importExisting }),
  });
  if (!response.ok) throw new Error("评分同步失败");
  return response.json();
}

export async function loadSharedRatings(gameIds, api) {
  const imports = [];
  for (const id of gameIds) {
    const score = readRating(id);
    if (score) imports.push(sendRating(id, score, api, true));
  }
  await Promise.allSettled(imports);
  const response = await fetch(communityUrl("/api/game-ratings", api));
  if (!response.ok) throw new Error("评分加载失败");
  return response.json();
}

export function renderRatingSummary(container, summary) {
  const rating = Math.round(summary?.average ?? 0);
  const stars = document.createElement("span");
  stars.className = "summary-stars";
  stars.setAttribute("aria-hidden", "true");
  const filled = document.createElement("span");
  filled.className = "star-filled";
  filled.textContent = "★".repeat(rating);
  stars.append(filled, "☆".repeat(labels.length - rating));
  const score = document.createElement("span");
  if (summary === null) {
    score.textContent = "评分暂不可用";
  } else {
    score.textContent = summary?.count
      ? `${summary.average.toFixed(1)}/${labels.length} · ${summary.count} 人评分`
      : "暂无玩家评分";
  }
  container.replaceChildren(stars, score);
}

export function mountRating(panel, gameId, api) {
  const group = panel.querySelector(".rating-options");
  const score = panel.querySelector(".rating-score");
  const hint = panel.querySelector(".rating-hint");
  const error = panel.querySelector(".rating-error");
  const shared = panel.querySelector(".rating-community");
  let rating = readRating(gameId);
  let ratingRequest = 0;

  const options = labels.map((label, index) => {
    const option = document.createElement("label");
    option.className = "rating-option";
    const input = document.createElement("input");
    input.type = "radio";
    input.name = "rating";
    input.value = index + 1;
    input.setAttribute("aria-label", `${input.value} 星，${label}`);
    const star = document.createElement("span");
    star.className = "rating-star";
    star.setAttribute("aria-hidden", "true");
    option.append(input, star);
    group.append(option);
    option.addEventListener("pointerenter", (event) => {
      if (event.pointerType !== "touch") preview(index + 1);
    });
    return { input, star };
  });

  function preview(value) {
    for (const [index, { star }] of options.entries()) {
      const filled = index < value;
      star.textContent = filled ? "★" : "☆";
      star.classList.toggle("star-filled", filled);
    }
    hint.textContent = labels[value - 1] ?? "点击星星评分";
  }

  function refresh() {
    for (const { input } of options) input.checked = Number(input.value) === rating;
    score.value = rating ? `${rating}/${labels.length}` : "未评分";
    score.classList.toggle("star-filled", Boolean(rating));
    preview(rating);
    error.hidden = true;
  }

  group.addEventListener("pointerleave", () => preview(rating));
  group.addEventListener("change", async (event) => {
    ++ratingRequest;
    const selected = Number(event.target.value);
    for (const { input } of options) input.disabled = true;
    preview(selected);
    error.hidden = true;
    try {
      const summary = await sendRating(gameId, selected, api);
      rating = selected;
      try {
        localStorage.setItem(storagePrefix + gameId, rating);
      } catch {}
      refresh();
      renderRatingSummary(shared, summary);
    } catch {
      refresh();
      error.textContent = "评分提交失败，请重新点星重试。";
      error.hidden = false;
    } finally {
      for (const { input } of options) input.disabled = false;
    }
  });

  async function refreshCommunity() {
    const request = ++ratingRequest;
    const result = await loadSharedRatings([gameId], api).catch(() => null);
    if (request === ratingRequest) renderRatingSummary(shared, result === null ? null : result[gameId]);
  }

  refresh();
  refreshCommunity();
  watchRatings(() => {
    rating = readRating(gameId);
    refresh();
    refreshCommunity();
  });
}
