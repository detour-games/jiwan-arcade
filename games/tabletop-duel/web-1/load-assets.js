(() => {
  const nativeFetch = window.fetch.bind(window);
  const base = new URL("./", document.baseURI);
  const packedAssets = window.godotPackedAssets;

  window.fitArcadeCanvas = (config, pixelBudget = 1920 * 1080) => {
    const canvas = document.getElementById("canvas");
    config.canvasResizePolicy = 0;
    canvas.style.width = "100vw";
    canvas.style.height = "100vh";

    function resize() {
      const width = Math.max(1, canvas.clientWidth);
      const height = Math.max(1, canvas.clientHeight);
      const scale = Math.min(window.devicePixelRatio || 1, 1.5, Math.sqrt(pixelBudget / (width * height)));
      const drawWidth = Math.max(1, Math.floor(width * scale));
      const drawHeight = Math.max(1, Math.floor(height * scale));
      if (canvas.width !== drawWidth) canvas.width = drawWidth;
      if (canvas.height !== drawHeight) canvas.height = drawHeight;
    }

    resize();
    window.addEventListener("resize", resize);
  };

  try {
    const database = window.indexedDB;
    const open = database.open.bind(database);
    database.open = (name, ...options) => open(
      name === "/userfs" ? "/userfs@" + base.pathname : name,
      ...options,
    );
  } catch {
    // Godot handles unavailable persistent storage and can still start the game.
  }

  window.fetch = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : input, base);
    const file = url.pathname.slice(base.pathname.length);
    const asset = url.origin === base.origin && url.pathname.startsWith(base.pathname) &&
      Object.hasOwn(packedAssets, file) ? packedAssets[file] : null;
    if (!asset) return nativeFetch(input, init);
    if (!window.DecompressionStream) throw new Error("请使用支持 gzip 解压的新版浏览器。");

    const download = new AbortController();
    const signal = init?.signal ?? (input instanceof Request ? input.signal : null);
    const abort = () => download.abort(signal?.reason);
    if (signal?.aborted) abort();
    else signal?.addEventListener("abort", abort, { once: true });
    const cleanup = () => signal?.removeEventListener("abort", abort);

    let parts;
    try {
      parts = await Promise.all(asset.parts.map(async (part) => {
        const response = await nativeFetch(new URL(part, base), { ...init, signal: download.signal });
        if (!response.ok || !response.body) throw new Error("无法下载游戏文件 " + part);
        return response.body;
      }));
    } catch (error) {
      download.abort();
      cleanup();
      throw error;
    }

    let index = 0;
    let reader;
    const stream = new ReadableStream({
      async pull(controller) {
        try {
          while (index < parts.length) {
            reader ??= parts[index].getReader();
            const { done, value } = await reader.read();
            if (!done) {
              controller.enqueue(value);
              return;
            }
            reader.releaseLock();
            reader = undefined;
            index += 1;
          }
          cleanup();
          controller.close();
        } catch (error) {
          download.abort();
          cleanup();
          controller.error(error);
        }
      },
      cancel() {
        download.abort();
        cleanup();
      },
    });
    const binary = stream.pipeThrough(new DecompressionStream("gzip"));
    return new Response(binary, {
      headers: { "Content-Type": asset.type, "Content-Length": String(asset.bytes) },
    });
  };
})();
