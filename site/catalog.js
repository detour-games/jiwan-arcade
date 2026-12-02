export async function loadCatalog() {
  const response = await fetch(new URL("./releases.json", import.meta.url), { cache: "no-cache" });
  if (!response.ok) throw new Error("游戏目录加载失败。");
  const catalog = await response.json();
  for (const game of catalog.games) {
    game.releases.sort((first, second) => Date.parse(second.releasedAt) - Date.parse(first.releasedAt));
  }
  return catalog;
}

export function playerUrl(game, release) {
  const query = new URLSearchParams({ game: game.id });
  if (release) query.set("version", release.version);
  return "./play.html?" + query.toString();
}

export function gameUrl(game, release) {
  const entry = "./games/" + encodeURIComponent(game.id) + "/" + encodeURIComponent(release.version) + "/index.html";
  return release.webRevision ? entry + "?web=" + encodeURIComponent(release.webRevision) : entry;
}

const dateFormat = new Intl.DateTimeFormat("zh-CN", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Asia/Shanghai",
});

export function writeReleaseTime(element, release) {
  element.dateTime = release.releasedAt;
  element.textContent = dateFormat.format(new Date(release.releasedAt));
}

export function versionLinks(game, releases) {
  const list = document.createElement("ul");
  list.className = "version-list";
  for (const release of releases) {
    const item = document.createElement("li");
    const link = document.createElement("a");
    const time = document.createElement("time");
    const description = document.createElement("p");
    link.href = playerUrl(game, release);
    link.textContent = release.label + " · 游玩";
    link.setAttribute("aria-label", "游玩《" + game.title + "》" + release.label);
    writeReleaseTime(time, release);
    description.textContent = release.description;
    item.append(link, time, description);
    list.append(item);
  }
  return list;
}
