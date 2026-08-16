// Швидка генерація релевантних картинок через Pollinations (безкоштовно, без ключа).
// model=turbo — у кілька разів швидший за flux; менший розмір = менше очікування.

export function buildImagePrompt(raw: string): string {
  const clean = (raw || "").replace(/\s+/g, " ").trim().slice(0, 180);
  return `Modern professional presentation illustration, clean composition, no text: ${clean || "abstract business concept"}`;
}

export function pollinationsUrl(prompt: string, seed: number): string {
  const p = encodeURIComponent(buildImagePrompt(prompt));
  return `https://image.pollinations.ai/prompt/${p}?width=768&height=768&nologo=true&model=turbo&seed=${seed}`;
}

export function hashSeed(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return Math.abs(h) % 1000000;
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
    setTimeout(resolve, 45000);
  });
}
