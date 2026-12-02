(() => {
  const nativeFetch = window.fetch.bind(window);
  const base = new URL("./", document.baseURI);
  const packedAssets = window.godotPackedAssets;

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

    const parts = await Promise.all(asset.parts.map(async (part) => {
      const response = await nativeFetch(new URL(part, base), init);
      if (!response.ok) throw new Error("无法下载游戏文件 " + part);
      return response.blob();
    }));
    const binary = new Blob(parts).stream().pipeThrough(new DecompressionStream("gzip"));
    return new Response(binary, {
      headers: { "Content-Type": asset.type, "Content-Length": String(asset.bytes) },
    });
  };
})();
