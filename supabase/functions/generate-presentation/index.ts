import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

const SYSTEM_PROMPT = `Створи українську презентацію як ДУЖЕ КОМПАКТНИЙ валідний JSON без markdown.
Генеруй тільки зміст і візуальні промпти — НЕ генеруй objects, координати, notes або довгі тексти. Це економить токени.
Правила: рівно потрібна кількість slides; headline до 7 слів; body до 18 слів; accent до 5 слів; imagePrompt — 2-4 англійські слова для пошуку реального фото по суті слайда (напр. "solar panels field"); imageSide чергуй left/right; різні layouts.
Формат: {"title":"...","theme":{"primary":"#hex","background":"#hex","text":"#hex","font":"Inter"},"slides":[{"layout":"hero|split|stats|quote|grid","imageSide":"left|right","background":{"type":"color|gradient","value":"#hex або linear-gradient(135deg,#hex,#hex)"},"headline":"...","body":"...","accent":"...","imagePrompt":"short English visual prompt, no text"}]}`;

const objectSchema = {
  type: "object",
  properties: {
    type: { type: "string", enum: ["text", "shape"] },
    content: { type: "string", description: "Текст об'єкта (для type=text). Короткі фрази, можна з емодзі." },
    shape: { type: "string", enum: ["circle", "rect", "blob", "triangle", "star"], description: "Форма (для type=shape)" },
    x: { type: "number", description: "0..1820" },
    y: { type: "number", description: "0..980" },
    width: { type: "number" },
    height: { type: "number" },
    fontSize: { type: "number", description: "14..140" },
    fontWeight: { type: "string", enum: ["300", "400", "600", "700", "800", "900"] },
    color: { type: "string", description: "HEX, напр. #0f172a" },
    align: { type: "string", enum: ["left", "center", "right"] },
    rotation: { type: "number" },
    animation: {
      type: "object",
      properties: {
        type: { type: "string", enum: ["fadeIn", "slideUp", "slideDown", "slideLeft", "slideRight", "zoomIn", "bounceIn", "rotateIn", "typewriter"] },
        delay: { type: "number" },
        duration: { type: "number" },
        order: { type: "number", description: "Порядок появи на слайді, починай з 0" },
      },
      required: ["type", "order"],
    },
  },
  required: ["type", "x", "y", "width", "height", "animation"],
};

const deckTool = {
  type: "function",
  function: {
    name: "create_presentation_deck",
    description: "Create a modern Ukrainian presentation deck with creative slide layouts.",
    parameters: {
      type: "object",
      properties: {
        title: { type: "string" },
        theme: {
          type: "object",
          properties: {
            primary: { type: "string" },
            background: { type: "string" },
            text: { type: "string" },
            font: { type: "string" },
          },
          required: ["primary", "background", "text", "font"],
        },
        slides: {
          type: "array",
          minItems: 3,
          items: {
            type: "object",
            properties: {
              layout: { type: "string" },
              imageSide: { type: "string", enum: ["left", "right"], description: "Сторона, де буде картинка. Текст іде на протилежну сторону." },
              background: {
                type: "object",
                properties: { type: { type: "string", enum: ["color", "gradient"] }, value: { type: "string" } },
                required: ["type", "value"],
              },
              imagePrompt: { type: "string" },
              objects: { type: "array", minItems: 3, items: objectSchema, description: "Мінімум 3 об'єкти: великий заголовок, підзаголовок/опис, акцентна фігура чи додатковий текст." },
              notes: { type: "string" },
            },
            required: ["layout", "background", "imagePrompt", "objects"],
          },
        },
      },
      required: ["title", "theme", "slides"],
    },
  },
};

function normalizeObject(raw: any, index: number, imageSide: "left" | "right" = "right") {
  const safe = { ...raw };
  safe.id = crypto.randomUUID().slice(0, 8);
  const isText = safe.type === "text";
  const isShape = safe.type === "shape";
  // Text/shape live on the OPPOSITE side from the image so they never overlap it.
  // imageSide="right" → text on LEFT (x: 80..980).  imageSide="left" → text on RIGHT (x: 940..1840).
  const textZone = imageSide === "right" ? { minX: 80, maxX: 980, maxRight: 1040 } : { minX: 940, maxX: 1840, maxRight: 1840 };
  if (isText || isShape) {
    safe.x = clampNumber(safe.x, textZone.minX, textZone.maxX, textZone.minX + index * 24);
    const maxW = Math.max(80, textZone.maxRight - safe.x);
    safe.width = clampNumber(safe.width, 40, maxW, Math.min(520, maxW));
  } else {
    safe.x = clampNumber(safe.x, 0, 1820, 120 + index * 24);
    safe.width = clampNumber(safe.width, 40, 1920 - safe.x, 520);
  }
  safe.y = clampNumber(safe.y, 0, 980, 120 + index * 24);
  safe.height = clampNumber(safe.height, 24, 1080 - safe.y, 120);
  safe.rotation = Number(safe.rotation || 0);
  safe.animation = {
    type: ["fadeIn", "slideUp", "slideLeft", "slideRight", "zoomIn", "bounceIn", "rotateIn", "typewriter", "slideDown"].includes(safe.animation?.type) ? safe.animation.type : "fadeIn",
    category: safe.animation?.category || "entrance",
    delay: Number(safe.animation?.delay || 0),
    duration: clampNumber(safe.animation?.duration, 150, 2500, 650),
    order: Number.isFinite(Number(safe.animation?.order)) ? Number(safe.animation.order) : index,
    trigger: "click",
  };
  if (safe.type === "text") {
    return { ...safe, content: String(safe.content || ""), fontSize: clampNumber(safe.fontSize, 14, 150, 48), fontWeight: String(safe.fontWeight || "700"), color: safe.color || "#0f172a", align: ["left", "center", "right"].includes(safe.align) ? safe.align : "left", fontFamily: safe.fontFamily || "Inter" };
  }
  if (safe.type === "shape") {
    // Skip empty decorative shapes if their content is missing — accept only if explicitly meaningful
    return { ...safe, shape: ["circle", "rect", "blob", "triangle", "line", "star"].includes(safe.shape) ? safe.shape : "rect", color: safe.color || "#6366f1" };
  }
  return null;
}

function clampNumber(value: any, min: number, max: number, fallback: number) {
  const n = Number(value);
  return Math.max(min, Math.min(max, Number.isFinite(n) ? n : fallback));
}

function buildObjectsFromSlide(deck: any, slide: any, i: number, imageSide: "left" | "right") {
  const dark = isDarkBackground(slide.background?.value || deck?.theme?.background);
  const color = dark ? "#ffffff" : (deck?.theme?.text || "#0f172a");
  const muted = dark ? "#fde68a" : "#475569";
  const accent = deck?.theme?.primary || (dark ? "#facc15" : "#2563eb");
  const left = imageSide === "right";
  const x = left ? 120 : 980;
  const headline = String(slide.headline || (i === 0 ? deck?.title : `Слайд ${i + 1}`)).slice(0, 90);
  const body = String(slide.body || slide.imagePrompt || "Ключова ідея презентації").slice(0, 180);
  const accentText = String(slide.accent || `${i + 1}` || "AI").slice(0, 40);
  return [
    { type: "shape", shape: "blob", x: x - 42, y: 86, width: 260, height: 260, color: `${accent}33`, rotation: left ? -8 : 8, animation: { type: "fadeIn", order: 0 } },
    { type: "text", content: headline, x, y: 210, width: 760, height: 180, fontSize: i === 0 ? 74 : 60, fontWeight: "900", color, align: "left", rotation: 0, animation: { type: "slideUp", order: 1 } },
    { type: "text", content: body, x, y: 430, width: 720, height: 150, fontSize: 34, fontWeight: "500", color: muted, align: "left", rotation: 0, animation: { type: "fadeIn", order: 2 } },
    { type: "text", content: accentText, x, y: 650, width: 520, height: 90, fontSize: 42, fontWeight: "800", color: accent, align: "left", rotation: 0, animation: { type: "slideRight", order: 3 } },
  ];
}

async function persistDeck(supabase: any, userId: string, deck: any, slideCount: number) {
  const title = String(deck?.title || "AI презентація").slice(0, 120);
  const theme = deck?.theme || { primary: "#6366f1", background: "#ffffff", text: "#0f172a", font: "Inter" };
  const { data: presentation, error: pError } = await supabase.from("presentations").insert({ owner_id: userId, title, theme }).select().single();
  if (pError) throw pError;

  const rawSlides = (Array.isArray(deck?.slides) ? deck.slides : []).slice(0, slideCount);
  // Релевантні фото з Wikimedia Commons (безкоштовно, без ключа), паралельно для всіх слайдів.
  const used = new Set<string>();
  const images = await Promise.all(rawSlides.map((slide: any) =>
    findImage([slide.imagePrompt, slide.headline, title]).catch(() => [] as string[])));
  const slides = rawSlides.map((slide: any, i: number) => {
    const generatedImage = (images[i] || []).find((u) => !used.has(u)) || images[i]?.[0] || null;
    if (generatedImage) used.add(generatedImage);
    const imageSide: "left" | "right" = slide.imageSide === "left" ? "left" : (slide.imageSide === "right" ? "right" : (i % 2 === 0 ? "right" : "left"));
    const sourceObjects = Array.isArray(slide.objects) && slide.objects.length ? slide.objects : buildObjectsFromSlide(deck, slide, i, imageSide);
    let normalizedObjects = sourceObjects
      .map((o: any, idx: number) => normalizeObject(o, idx, imageSide))
      .filter(Boolean) as any[];
    // Limit decorative shapes to at most 1 per slide (drop empties beyond the first).
    let shapeCount = 0;
    normalizedObjects = normalizedObjects.filter((o) => {
      if (o.type !== "shape") return true;
      shapeCount += 1;
      return shapeCount <= 1;
    });
    if (normalizedObjects.length === 0) {
      normalizedObjects = buildFallbackObjects(title, slide, i);
    }
    const background = slide.background?.value ? slide.background : { type: i % 2 ? "gradient" : "color", value: i % 2 ? "linear-gradient(135deg,#0f172a,#2563eb)" : "#f8fafc" };
    normalizedObjects = ensureContrast(normalizedObjects, background.value);
    if (generatedImage) normalizedObjects.unshift(createImageObject(generatedImage, imageSide));
    return {
      presentation_id: presentation.id,
      position: i,
      background,
      objects: normalizedObjects,
      transition: { type: "fade", duration: 500 },
      notes: slide.notes || slide.imagePrompt || "",
    };
  });
  if (!slides.length) throw new Error("AI не повернув слайди. Спробуйте ще раз.");
  const { error: sError } = await supabase.from("slides").insert(slides);
  if (sError) throw sError;
  return { presentationId: presentation.id };
}

function buildFallbackObjects(title: string, slide: any, i: number): any[] {
  const heading = slide.layout === "hero" || i === 0 ? title : (slide.notes || `Розділ ${i + 1}`);
  const subtitle = slide.imagePrompt ? `✨ ${slide.imagePrompt.slice(0, 120)}` : "Натисніть, щоб додати текст";
  const dark = isDarkBackground(slide.background?.value);
  const headingColor = dark ? "#ffffff" : "#0f172a";
  const subColor = dark ? "#fde047" : "#475569";
  const blobColor = dark ? "#fde04733" : "#2563eb33";
  return [
    {
      id: crypto.randomUUID().slice(0, 8), type: "shape", shape: "blob",
      x: 80, y: 80, width: 360, height: 360, color: blobColor, rotation: -8,
      animation: { type: "fadeIn", category: "entrance", delay: 0, duration: 600, order: 1, trigger: "click" },
    },
    {
      id: crypto.randomUUID().slice(0, 8), type: "text", content: heading,
      x: 120, y: 280, width: 900, height: 220,
      fontSize: 84, fontWeight: "900", color: headingColor, align: "left", fontFamily: "Inter",
      animation: { type: "slideUp", category: "entrance", delay: 0, duration: 700, order: 2, trigger: "click" },
    },
    {
      id: crypto.randomUUID().slice(0, 8), type: "text", content: subtitle,
      x: 120, y: 540, width: 900, height: 160,
      fontSize: 32, fontWeight: "500", color: subColor, align: "left", fontFamily: "Inter",
      animation: { type: "slideRight", category: "entrance", delay: 0, duration: 600, order: 3, trigger: "click" },
    },
  ];
}

function isDarkBackground(value: any): boolean {
  if (!value || typeof value !== "string") return false;
  const hexes = value.match(/#[0-9a-fA-F]{6}/g) || [];
  if (!hexes.length) return /(black|slate|zinc|stone|night|dark|navy)/i.test(value);
  let totalL = 0;
  for (const h of hexes) {
    const r = parseInt(h.slice(1, 3), 16), g = parseInt(h.slice(3, 5), 16), b = parseInt(h.slice(5, 7), 16);
    totalL += (0.299 * r + 0.587 * g + 0.114 * b);
  }
  return (totalL / hexes.length) < 140;
}

function ensureContrast(objects: any[], bgValue: any) {
  const dark = isDarkBackground(bgValue);
  return objects.map((o) => {
    if (o.type !== "text") return o;
    const c = String(o.color || "").toLowerCase();
    const colorIsDark = isDarkBackground(c);
    if (dark && colorIsDark) return { ...o, color: "#ffffff" };
    if (!dark && !colorIsDark && c !== "") return { ...o, color: "#0f172a" };
    return o;
  });
}

async function generateSlideImage(prompt: string): Promise<string | null> {
  const GEMINI_API_KEY = Deno.env.get("GEMINI_API_KEY");
  if (!GEMINI_API_KEY || !prompt) {
    console.error("generateSlideImage: missing key or prompt");
    return null;
  }

  // Try Imagen 3 first (stable image generation model)
  try {
    const imagenResp = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/imagen-3.0-generate-002:predict?key=${GEMINI_API_KEY}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          instances: [{ prompt: `Modern 16:9 presentation visual, clean professional illustration, no text, vivid but tasteful, high quality: ${prompt}` }],
          parameters: { sampleCount: 1, aspectRatio: "16:9", safetyFilterLevel: "block_few" },
        }),
      },
    );
    if (imagenResp.ok) {
      const data = await imagenResp.json();
      const prediction = data.predictions?.[0];
      if (prediction?.bytesBase64Encoded) {
        const mime = prediction.mimeType || "image/png";
        console.log("Imagen 3: success");
        return `data:${mime};base64,${prediction.bytesBase64Encoded}`;
      }
      console.error("Imagen 3: no image in response", JSON.stringify(data).slice(0, 300));
    } else {
      const errText = await imagenResp.text();
      console.error("Imagen 3 error:", imagenResp.status, errText.slice(0, 400));
    }
  } catch (e) {
    console.error("Imagen 3 exception:", e);
  }

  // Fallback: gemini-2.0-flash-preview-image-generation
  try {
    const resp = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash-preview-image-generation:generateContent?key=${GEMINI_API_KEY}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [{
            role: "user",
            parts: [{ text: `Modern 16:9 presentation visual, clean professional illustration, no text, vivid but tasteful, high quality: ${prompt}` }],
          }],
          generationConfig: { responseModalities: ["IMAGE", "TEXT"] },
        }),
      },
    );
    if (!resp.ok) {
      const errText = await resp.text();
      console.error("Gemini flash image error:", resp.status, errText.slice(0, 400));
      return null;
    }
    const data = await resp.json();
    const parts = data.candidates?.[0]?.content?.parts || [];
    for (const p of parts) {
      const inline = p.inlineData || p.inline_data;
      if (inline?.data) {
        const mime = inline.mimeType || inline.mime_type || "image/png";
        console.log("Gemini flash image: success");
        return `data:${mime};base64,${inline.data}`;
      }
    }
    console.error("Gemini flash image: no image part", JSON.stringify(data).slice(0, 300));
    return null;
  } catch (e) {
    console.error("Gemini flash image exception:", e);
    return null;
  }
}

async function togetherImageFallback(prompt: string): Promise<string | null> {
  const TOGETHER_API_KEY = Deno.env.get("TOGETHER_API_KEY");
  if (!TOGETHER_API_KEY) return null;
  try {
    const resp = await fetch("https://api.together.xyz/v1/images/generations", {
      method: "POST",
      headers: { Authorization: `Bearer ${TOGETHER_API_KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        model: "black-forest-labs/FLUX.1-schnell-Free",
        prompt: `Modern 16:9 presentation visual, clean professional illustration, no text: ${prompt}`,
        width: 1024, height: 768, steps: 4, n: 1, response_format: "b64_json",
      }),
    });
    if (!resp.ok) return null;
    const data = await resp.json();
    const item = data.data?.[0];
    if (item?.b64_json) return `data:image/png;base64,${item.b64_json}`;
    if (item?.url) return item.url;
    return null;
  } catch { return null; }
}

function createImageObject(src: string, imageSide: "left" | "right") {
  const rightSide = imageSide === "right";
  return {
    id: crypto.randomUUID().slice(0, 8),
    type: "image",
    src,
    x: rightSide ? 1080 : 120,
    y: 150,
    width: 720,
    height: 720,
    fit: "cover",
    rotation: rightSide ? -2 : 2,
    animation: { type: "zoomIn", category: "entrance", delay: 0, duration: 700, order: 0, trigger: "click" },
  };
}

async function searchCommons(q: string): Promise<string[]> {
  const url = `https://commons.wikimedia.org/w/api.php?action=query&format=json&generator=search&gsrnamespace=6&gsrlimit=8&prop=imageinfo&iiprop=url|mime&iiurlwidth=1024&gsrsearch=${encodeURIComponent(q + " filetype:bitmap")}`;
  const r = await fetch(url, { headers: { "User-Agent": "KovzaAI/1.0 (presentation generator)" } });
  if (!r.ok) return [];
  const d = await r.json();
  const pages = Object.values(d?.query?.pages || {}) as any[];
  pages.sort((a, b) => (a.index || 0) - (b.index || 0));
  return pages
    .map((p) => p.imageinfo?.[0])
    .filter((ii) => ii?.thumburl && /jpeg|png/.test(ii.mime || ""))
    .map((ii) => ii.thumburl as string);
}

async function findImage(sources: any[]): Promise<string[]> {
  for (const s of sources) {
    const q = String(s || "").replace(/[^\p{L}\p{N}\s-]/gu, " ").replace(/\s+/g, " ").trim().split(" ").slice(0, 6).join(" ");
    if (!q) continue;
    const res = await searchCommons(q);
    if (res.length) return res;
  }
  return [];
}

function repairJson(content: string, finishReason: string, source: string): any {
  try {
    return JSON.parse(content);
  } catch {
    let s = content.replace(/```json\s*/gi, "").replace(/```/g, "").trim();
    const start = s.indexOf("{");
    if (start === -1) throw new Error(`Не вдалось розпарсити JSON від ${source}`);
    s = s.slice(start);
    let repaired = s.replace(/,\s*([}\]])/g, "$1");
    let inStr = false, esc = false, depthC = 0, depthS = 0, lastSafe = -1;
    for (let i = 0; i < repaired.length; i++) {
      const ch = repaired[i];
      if (esc) { esc = false; continue; }
      if (ch === "\\") { esc = true; continue; }
      if (ch === '"') { inStr = !inStr; continue; }
      if (inStr) continue;
      if (ch === "{") depthC++;
      else if (ch === "}") depthC--;
      else if (ch === "[") depthS++;
      else if (ch === "]") depthS--;
      if (depthC >= 0 && depthS >= 0) lastSafe = i;
    }
    if (inStr) repaired = repaired.slice(0, lastSafe + 1);
    let c2 = 0, s2 = 0; inStr = false; esc = false;
    for (const ch of repaired) {
      if (esc) { esc = false; continue; }
      if (ch === "\\") { esc = true; continue; }
      if (ch === '"') { inStr = !inStr; continue; }
      if (inStr) continue;
      if (ch === "{") c2++;
      else if (ch === "}") c2--;
      else if (ch === "[") s2++;
      else if (ch === "]") s2--;
    }
    repaired = repaired.replace(/,\s*"[^"]*"?\s*:?\s*[^,}\]]*$/, "");
    repaired = repaired.replace(/,\s*([}\]])/g, "$1");
    let tail = "";
    while (s2-- > 0) tail += "]";
    while (c2-- > 0) tail += "}";
    try {
      const deck = JSON.parse(repaired + tail);
      console.warn(`Repaired truncated JSON from ${source}. finishReason:`, finishReason);
      return deck;
    } catch (e) {
      throw new Error(`Не вдалось розпарсити JSON від ${source} (finishReason=${finishReason}): ${(e as Error).message}`);
    }
  }
}

/** Gemini 2.5 Flash — основний генератор тексту. */
async function generateDeckWithGemini(userPrompt: string): Promise<any> {
  const GEMINI_API_KEY = Deno.env.get("GEMINI_API_KEY");
  if (!GEMINI_API_KEY) throw new Error("GEMINI_API_KEY не налаштовано");
  const response = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${GEMINI_API_KEY}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: SYSTEM_PROMPT }] },
        contents: [{ role: "user", parts: [{ text: userPrompt }] }],
        generationConfig: {
          temperature: 0.45,
          maxOutputTokens: 8192,
          responseMimeType: "application/json",
          thinkingConfig: { thinkingBudget: 0 },
        },
      }),
    },
  );
  if (!response.ok) {
    const errText = await response.text();
    console.error("Gemini error:", response.status, errText.slice(0, 300));
    throw new Error(`GEMINI_${response.status}`);
  }
  const data = await response.json();
  const candidate = data.candidates?.[0];
  const content = candidate?.content?.parts?.map((p: any) => p.text).join("") || "";
  if (!content) throw new Error("GEMINI_EMPTY");
  return repairJson(content, candidate?.finishReason || "", "Gemini");
}

/** Резерв: Groq llama-3.1-8b-instant — найбільший денний ліміт токенів на безкоштовному тарифі. */
async function generateDeckWithGroq(userPrompt: string): Promise<any> {
  const GROQ_API_KEY = Deno.env.get("GROQ_API_KEY");
  if (!GROQ_API_KEY) throw new Error("GROQ_API_KEY не налаштовано");
  const response = await fetch("https://api.groq.com/openai/v1/chat/completions", {
    method: "POST",
    headers: { Authorization: `Bearer ${GROQ_API_KEY}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      model: "openai/gpt-oss-120b",
      temperature: 0.5,
      max_tokens: 6000,
      response_format: { type: "json_object" },
      messages: [
        { role: "system", content: SYSTEM_PROMPT },
        { role: "user", content: userPrompt },
      ],
    }),
  });
  if (!response.ok) {
    const errText = await response.text();
    console.error("Groq error:", response.status, errText.slice(0, 300));
    throw new Error(`GROQ_${response.status}`);
  }
  const data = await response.json();
  const choice = data.choices?.[0];
  const content = choice?.message?.content || "";
  if (!content) throw new Error("GROQ_EMPTY");
  return repairJson(content, choice?.finish_reason || "", "Groq");
}

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    const { topic, slideCount = 8, audience = "" } = await req.json();
    if (!topic) throw new Error("Тема обов'язкова");

    const SUPABASE_URL = Deno.env.get("SUPABASE_URL");
    const SUPABASE_ANON_KEY = Deno.env.get("SUPABASE_ANON_KEY");
    if (!Deno.env.get("GEMINI_API_KEY") && !Deno.env.get("GROQ_API_KEY")) throw new Error("Не налаштовано жодного AI ключа");
    if (!SUPABASE_URL || !SUPABASE_ANON_KEY) throw new Error("Backend не налаштовано");

    const authHeader = req.headers.get("Authorization") || "";
    const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, { global: { headers: { Authorization: authHeader } } });
    const { data: { user }, error: userError } = await supabase.auth.getUser();
    if (userError || !user) {
      return new Response(JSON.stringify({ error: "Увійдіть в акаунт, щоб генерувати презентації" }), { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }

    const requestedSlides = Math.max(3, Math.min(12, Number(slideCount) || 8));
    const userPrompt = `topic:${String(topic).slice(0, 220)}\naudience:${String(audience || "general").slice(0, 90)}\nslides:${requestedSlides}\nReturn compact JSON only. No objects/coordinates/notes.`;

    let deck: any = null;
    let usedModel = "gemini-2.5-flash";
    let geminiError: unknown = null;
    if (Deno.env.get("GEMINI_API_KEY")) {
      try {
        deck = await generateDeckWithGemini(userPrompt);
      } catch (e) {
        geminiError = e;
        console.warn("Gemini failed, switching to Groq:", (e as Error).message);
      }
    }
    if (!deck) {
      if (!Deno.env.get("GROQ_API_KEY")) throw geminiError || new Error("Немає доступного AI");
      try {
        deck = await generateDeckWithGroq(userPrompt);
        usedModel = "openai/gpt-oss-120b";
      } catch (e) {
        const msg = (e as Error).message || "";
        if (msg.includes("429")) {
          return new Response(JSON.stringify({ error: "Ліміти Gemini і Groq тимчасово вичерпані. Спробуйте за хвилину." }), { status: 429, headers: { ...corsHeaders, "Content-Type": "application/json" } });
        }
        if (msg.includes("401") || msg.includes("403")) {
          return new Response(JSON.stringify({ error: "Невірний GROQ_API_KEY (резервний AI)." }), { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } });
        }
        throw e;
      }
    }

    const { presentationId } = await persistDeck(supabase, user.id, deck, requestedSlides);

    return new Response(JSON.stringify({ presentationId, title: deck.title, model: usedModel }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (e) {
    console.error("generate-presentation error:", e);
    return new Response(JSON.stringify({ error: e instanceof Error ? e.message : "Unknown" }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
