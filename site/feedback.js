import { communityUrl } from "./community.js?v=1";

export function mountFeedback(panel, gameId, api) {
  const form = panel.querySelector("#feedback-form");
  const input = panel.querySelector("#feedback-input");
  const submit = form.querySelector("button");
  const submitStatus = panel.querySelector("#feedback-submit-status");
  const list = panel.querySelector("#feedback-list");
  const listStatus = panel.querySelector("#feedback-list-status");
  const more = panel.querySelector("#feedback-more");
  const endpoint = communityUrl("/api/game-feedback", api);
  endpoint.searchParams.set("game", gameId);
  let nextBefore = null;
  let listRequest = 0;
  let pendingSuggestion;

  async function loadSuggestions(before = null) {
    const request = ++listRequest;
    const page = new URL(endpoint);
    if (before !== null) page.searchParams.set("before", before);
    more.disabled = true;
    listStatus.textContent = "正在加载建议…";

    try {
      const response = await fetch(page);
      if (!response.ok) throw new Error("建议加载失败");
      const data = await response.json();
      if (request !== listRequest) return;

      const items = document.createDocumentFragment();
      for (const { message } of data.suggestions) {
        const item = document.createElement("li");
        item.textContent = message;
        items.append(item);
      }
      if (before === null) list.replaceChildren();
      list.append(items);
      nextBefore = data.nextBefore;
      listStatus.textContent = list.childElementCount ? "" : "还没有玩家建议。";
      more.textContent = "查看更多建议";
      more.hidden = nextBefore === null;
    } catch {
      if (request !== listRequest) return;
      nextBefore = before;
      listStatus.textContent = "暂时无法加载建议。";
      more.textContent = "重试加载";
      more.hidden = false;
    } finally {
      if (request === listRequest) more.disabled = false;
    }
  }

  more.addEventListener("click", () => loadSuggestions(nextBefore));
  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (submit.disabled) return;
    const message = input.value.trim();
    if (!message) {
      submitStatus.textContent = "请输入建议。";
      input.focus();
      return;
    }

    submit.disabled = true;
    input.readOnly = true;
    submitStatus.textContent = "正在提交…";
    try {
      if (pendingSuggestion?.message !== message) {
        pendingSuggestion = { requestId: crypto.randomUUID(), message };
      }
      const response = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(pendingSuggestion),
      });
      if (!response.ok) throw new Error("建议提交失败");
      pendingSuggestion = undefined;
      input.value = "";
      submitStatus.textContent = "留言已提交，审核通过后公开。";
      loadSuggestions();
    } catch {
      submitStatus.textContent = "提交失败，请重试。";
    } finally {
      submit.disabled = false;
      input.readOnly = false;
    }
  });

  loadSuggestions();
}
