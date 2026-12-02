import { loadCatalog, playerUrl, versionLinks } from "./catalog.js?v=2";
import { renderRatingSummary, watchRatings } from "./ratings.js?v=3";

function writeGameInfo(container, game, release) {
  container.querySelector(".game-category").textContent = game.category;
  container.querySelector(".version-badge").textContent = release.label;
  container.querySelector(".catalog-author strong").textContent = game.author || "未署名";
  container.querySelector(".catalog-intro p").textContent = game.summary;
  container.querySelector(".rating-summary").dataset.ratingGame = game.id;
}

function refreshRatings() {
  for (const summary of document.querySelectorAll("[data-rating-game]")) {
    renderRatingSummary(summary, summary.dataset.ratingGame);
  }
}

async function render() {
  const { featuredGameId, games } = await loadCatalog();
  const cardTemplate = document.querySelector("#card-template");
  const list = document.querySelector("#game-list");
  const history = document.querySelector("#history-list");

  for (const game of games) {
    const [latest, ...older] = game.releases;
    if (!latest) continue;
    const card = cardTemplate.content.cloneNode(true);
    const link = card.querySelector(".game-card");
    link.href = playerUrl(game);
    link.setAttribute("aria-label", "开始玩《" + game.title + "》");
    card.querySelector("img").src = game.cover;
    card.querySelector("h3").textContent = game.title;
    writeGameInfo(card, game, latest);
    list.append(card);

    if (older.length) {
      const group = document.createElement("article");
      const title = document.createElement("h3");
      title.textContent = game.title;
      group.append(title, versionLinks(game, older));
      history.append(group);
    }
  }
  const hasHistory = history.childElementCount > 0;
  document.querySelector("#history").hidden = !hasHistory;
  for (const link of document.querySelectorAll('a[href="#history"]')) link.hidden = !hasHistory;

  const featured = games.find((game) => game.id === featuredGameId && game.releases.length)
    ?? games.find((game) => game.releases.length);
  const spotlight = document.querySelector("#spotlight");
  spotlight.hidden = !featured;
  if (featured) {
    const content = document.querySelector("#spotlight-template").content.cloneNode(true);
    content.querySelector("img").src = featured.featureCover ?? featured.cover;
    content.querySelector("h1").textContent = featured.title;
    writeGameInfo(content, featured, featured.releases[0]);
    const launch = content.querySelector(".action-primary");
    launch.href = playerUrl(featured);
    launch.setAttribute("aria-label", "立即游玩《" + featured.title + "》");
    spotlight.append(content);
  }
  refreshRatings();
  watchRatings(refreshRatings);
}

render().catch(() => {
  document.querySelector("#spotlight").hidden = true;
  const status = document.querySelector("#catalog-status");
  status.textContent = "游戏目录加载失败。请刷新页面重试。";
  status.hidden = false;
});
