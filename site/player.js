import { gameUrl, loadCatalog, versionLinks, writeReleaseTime } from "./catalog.js?v=2";
import { startVisitTracking } from "./community.js?v=1";
import { mountFeedback } from "./feedback.js?v=2";
import { mountRating } from "./ratings.js?v=4";

const title = document.querySelector("#game-title");
const stage = document.querySelector("#stage");
const status = document.querySelector("#stage-message");

async function start() {
  const query = new URLSearchParams(window.location.search);
  const { games, feedbackApi } = await loadCatalog();
  const game = games.find((entry) => entry.id === query.get("game"));
  const version = query.get("version");
  const release = version === null ? game?.releases[0] : game?.releases.find((entry) => entry.version === version);
  if (!game || !release) {
    status.textContent = game ? "找不到该版本。请返回游戏库打开当前版本。" : "找不到该游戏。请返回游戏库选择一款游戏。";
    return;
  }

  const url = gameUrl(game, release);
  title.textContent = game.title;
  document.title = game.title + " · " + release.label + " · 即玩游戏库";
  document.querySelector("#game-category").textContent = game.category;
  document.querySelector("#game-version").textContent = release.label;
  document.querySelector("#game-author").textContent = game.author || "未署名";
  document.querySelector("#game-summary").textContent = game.summary;
  startVisitTracking(feedbackApi);
  mountRating(document.querySelector("#rating"), game.id, feedbackApi);
  mountFeedback(document.querySelector("#game-feedback"), game.id, feedbackApi);
  document.querySelector("#play-layout").classList.add("has-game");
  document.querySelector("#game-details").hidden = false;
  document.querySelector("#standalone").href = url;
  document.querySelector("#player-actions").hidden = false;

  document.querySelector("#version-label").textContent = release.label;
  writeReleaseTime(document.querySelector("#version-time"), release);
  document.querySelector("#version-notes").textContent = release.description;
  document.querySelector("#releases").hidden = false;
  const others = game.releases.filter((entry) => entry !== release);
  if (others.length) {
    const history = document.querySelector("#other-versions");
    history.append(versionLinks(game, others));
    history.hidden = false;
  }

  const frame = document.createElement("iframe");
  frame.className = "game-frame";
  frame.title = game.title;
  frame.allow = "autoplay; fullscreen; gamepad";
  frame.allowFullscreen = true;
  frame.addEventListener("load", () => {
    if (!status.classList.contains("stage-notice")) status.hidden = true;
  }, { once: true });
  frame.src = url;
  stage.append(frame);

  const fullscreen = document.querySelector("#fullscreen");
  if (document.fullscreenEnabled && stage.requestFullscreen) {
    fullscreen.hidden = false;
    fullscreen.addEventListener("click", async () => {
      try {
        await stage.requestFullscreen();
      } catch {
        status.textContent = "无法进入全屏，可使用独立窗口游玩。";
        status.hidden = false;
        status.classList.add("stage-notice");
      }
    });
  }
}

start().catch(() => { status.textContent = "游戏目录加载失败。请刷新页面重试。"; });
