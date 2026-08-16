// Створення релевантних картинок до слайдів через Pollinations (безкоштовно, без ключа).
// URL детермінований → картинка стабільна й зберігається в БД, тому видна і в режимі показу.

export function buildImagePrompt(raw: string): string {
  const clean = (raw || "").replace(/\s+/g, " ").trim().slice(0, 240);
  return `Modern professional 16:9 presentation illustration, cinematic lighting, clean composition, no text, no letters, no watermark. Subject: ${clean || "abstract business concept"}`;
}

export function pollinationsUrl(prompt: string, seed: number): string {
  const p = encodeURIComponent(buildImagePrompt(prompt));
  return `https://image.pollinations.ai/prompt/${p}?width=1280&height=1280&nologo=true&model=flux&seed=${seed}`;
}

export function hashSeed(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return Math.abs(h) % 1000000;
}
