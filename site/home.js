import { loadCatalog, playerUrl, versionLinks } from "./catalog.js";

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
    card.querySelector(".card-category").textContent = game.category;
    card.querySelector(".card-version").textContent = latest.label;
    card.querySelector(".card-summary").textContent = game.summary;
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
    content.querySelector(".spotlight-summary").textContent = featured.summary;
    const launch = content.querySelector(".action-primary");
    launch.href = playerUrl(featured);
    launch.setAttribute("aria-label", "立即游玩《" + featured.title + "》");
    spotlight.append(content);
  }
}

render().catch(() => {
  document.querySelector("#spotlight").hidden = true;
  const status = document.querySelector("#catalog-status");
  status.textContent = "游戏目录加载失败。请刷新页面重试。";
  status.hidden = false;
});
