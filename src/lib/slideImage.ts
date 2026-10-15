// Релевантні фото з Wikimedia Commons (безкоштовно, без ключа).

export function isBrokenImage(src?: string): boolean {
  return !src || src.includes("pollinations.ai");
}

export async function findSlideImage(query: string, skip: Set<string> = new Set()): Promise<string | null> {
  const words = (query || "").replace(/[^\p{L}\p{N}\s-]/gu, " ").replace(/\s+/g, " ").trim().split(" ");
  for (const n of [5, 3, 2]) {
    const q = words.slice(0, n).join(" ");
    if (!q) continue;
    const url = `https://commons.wikimedia.org/w/api.php?action=query&format=json&origin=*&generator=search&gsrnamespace=6&gsrlimit=8&prop=imageinfo&iiprop=url|mime&iiurlwidth=1024&gsrsearch=${encodeURIComponent(q + " filetype:bitmap")}`;
    try {
      const d = await (await fetch(url)).json();
      const pages = (Object.values(d?.query?.pages || {}) as any[]).sort((a, b) => (a.index || 0) - (b.index || 0));
      const urls = pages.map((p) => p.imageinfo?.[0]).filter((ii) => ii?.thumburl && /jpeg|png/.test(ii.mime || "")).map((ii) => ii.thumburl as string);
      const pick = urls.find((u) => !skip.has(u)) || urls[0];
      if (pick) return pick;
    } catch { /* try shorter */ }
  }
  return null;
}

/** Прогріває картинки в кеші браузера, щоб показ починався без затримки. */
export function preloadImages(urls: string[]): Promise<void> {
  return new Promise((resolve) => {
    let left = urls.length;
    if (!left) return resolve();
    const done = () => { if (--left <= 0) resolve(); };
    urls.forEach((u) => {
      const img = new window.Image();
      img.onload = done;
      img.onerror = done;
      img.src = u;
    });
    setTimeout(resolve, 15000);
  });
}
