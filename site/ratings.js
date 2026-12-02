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

export function renderRatingSummary(container, gameId) {
  const rating = readRating(gameId);
  const stars = document.createElement("span");
  stars.className = "summary-stars";
  stars.setAttribute("aria-hidden", "true");
  const filled = document.createElement("span");
  filled.className = "star-filled";
  filled.textContent = "★".repeat(rating);
  stars.append(filled, "☆".repeat(labels.length - rating));
  const score = document.createElement("span");
  score.textContent = rating ? `我的评分 ${rating}/${labels.length}` : "未评分";
  container.replaceChildren(stars, score);
}

export function mountRating(panel, gameId) {
  const group = panel.querySelector(".rating-options");
  const score = panel.querySelector(".rating-score");
  const hint = panel.querySelector(".rating-hint");
  const error = panel.querySelector(".rating-error");
  let rating = 0;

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
    rating = readRating(gameId);
    for (const { input } of options) input.checked = Number(input.value) === rating;
    score.value = rating ? `${rating}/${labels.length}` : "未评分";
    score.classList.toggle("star-filled", Boolean(rating));
    preview(rating);
    error.hidden = true;
  }

  group.addEventListener("pointerleave", () => preview(rating));
  group.addEventListener("change", (event) => {
    try {
      localStorage.setItem(storagePrefix + gameId, event.target.value);
    } catch {
      refresh();
      error.textContent = "浏览器无法保存评分。";
      error.hidden = false;
      return;
    }
    refresh();
  });
  refresh();
  watchRatings(refresh);
}
