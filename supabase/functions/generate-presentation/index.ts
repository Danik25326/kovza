import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

const SYSTEM_PROMPT = `Ти — артдиректор сучасного генератора презентацій рівня Tome/Gamma/Canva. Створи українською мовою готову презентацію як JSON-структуру.

Жорсткі правила дизайну:
- НЕ роби білий фон із простим текстом. Кожен слайд має виглядати як дизайнерський постер/інфографіка.
- Кожен слайд має різну композицію: hero, split, asymmetric, stats, timeline, cards, quote, diagram.
- Декоративні фігури (blob/circle/rect) — МАКСИМУМ 1 на слайд, і ТІЛЬКИ якщо вона візуально доповнює композицію. НЕ додавай зайвих порожніх кругів/прямокутників «для краси».
- Замість порожніх фігур краще додай ТЕКСТ всередині фігури (велике число зі статистикою, короткий бейдж, цитата).
- Текст не має бути як документ: короткі фрази, різні розміри, різні позиції, ієрархія.
- Канва 1920x1080. Об'єкти не повинні виходити за межі слайду.
- КРИТИЧНО: колір тексту ОБОВ'ЯЗКОВО максимально контрастний до фону. Темний фон → #ffffff/#fde047. Світлий фон → #0f172a/#1e293b. НІКОЛИ не роби сірий текст на сірому фоні.
- На кожному слайді вкажи "imageSide": "left" або "right" — куди піде картинка. Чергуй сторони між слайдами.
- ЗАБОРОНЕНО ставити текст поверх картинки. Якщо imageSide="right" — текст і фігури в ЛІВІЙ половині (x: 80..980, width ≤ 950). Якщо imageSide="left" — текст і фігури в ПРАВІЙ половині (x: 940..1840, x+width ≤ 1840).
- Для КОЖНОГО важливого об'єкта додай animation з trigger:"click" і послідовним order. Учитель відкриває інформацію поступово.
- Створи детальний imagePrompt англійською для кожного слайду.

Поверни лише валідні дані для структури:
{
  "title": "Назва презентації",
  "theme": {"primary":"#hex","background":"#hex","text":"#hex","font":"Inter|Playfair Display|Space Grotesk|Montserrat"},
  "slides": [
    {
      "layout": "hero|split-left|split-right|grid|centered|asymmetric|quote|stats",
      "background": {"type":"gradient|color","value":"linear-gradient(...) або #hex"},
      "imagePrompt": "детальний англ. опис картинки для AI, або null",
      "objects": [
        {
          "type": "text",
          "content": "текст з емодзі",
          "x": 0-1920, "y": 0-1080, "width": число, "height": число,
          "fontSize": 16-140,
          "fontWeight": "300|400|600|700|900",
          "color": "#hex",
          "align": "left|center|right",
          "rotation": 0,
          "animation": {"type":"fadeIn|slideUp|slideLeft|slideRight|zoomIn|bounceIn|typewriter","delay":0,"duration":600,"order":1}
        },
        {
          "type": "shape",
          "shape": "circle|rect|blob|triangle",
          "x": число, "y": число, "width": число, "height": число,
          "color": "#hex з прозорістю",
          "rotation": 0,
          "animation": {"type":"fadeIn|zoomIn","delay":0,"duration":500,"order":0}
        }
      ]
    }
  ]
}

Анімації: entrance для поетапного відкриття: fadeIn, slideUp, slideLeft, slideRight, zoomIn, bounceIn, rotateIn, typewriter. order починай з 0 на кожному слайді.`;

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

async function persistDeck(supabase: any, userId: string, deck: any, slideCount: number) {
  const title = String(deck?.title || "AI презентація").slice(0, 120);
  const theme = deck?.theme || { primary: "#6366f1", background: "#ffffff", text: "#0f172a", font: "Inter" };
  const { data: presentation, error: pError } = await supabase.from("presentations").insert({ owner_id: userId, title, theme }).select().single();
  if (pError) throw pError;

  const rawSlides = (Array.isArray(deck?.slides) ? deck.slides : []).slice(0, slideCount);
  const imageResults = await Promise.allSettled(rawSlides.map((slide: any) => generateSlideImage(slide.imagePrompt || `${title}, modern presentation illustration`)));
  const slides = rawSlides.map((slide: any, i: number) => {
    const generatedImage = imageResults[i].status === "fulfilled" ? imageResults[i].value : null;
    const imageSide: "left" | "right" = slide.imageSide === "left" ? "left" : (slide.imageSide === "right" ? "right" : (i % 2 === 0 ? "right" : "left"));
    let normalizedObjects = (Array.isArray(slide.objects) ? slide.objects : [])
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
  const TOGETHER_API_KEY = Deno.env.get("TOGETHER_API_KEY");
  if (!TOGETHER_API_KEY || !prompt) return null;
  try {
    const resp = await fetch("https://api.together.xyz/v1/images/generations", {
      method: "POST",
      headers: { Authorization: `Bearer ${TOGETHER_API_KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        model: "black-forest-labs/FLUX.1-schnell-Free",
        prompt: `Modern 16:9 presentation visual, clean professional illustration, no text, vivid but tasteful, high quality: ${prompt}`,
        width: 1024,
        height: 768,
        steps: 4,
        n: 1,
        response_format: "b64_json",
      }),
    });
    if (!resp.ok) {
      console.error("Together image error:", resp.status, await resp.text());
      return null;
    }
    const data = await resp.json();
    const item = data.data?.[0];
    if (item?.b64_json) return `data:image/png;base64,${item.b64_json}`;
    if (item?.url) return item.url;
    return null;
  } catch (e) {
    console.error("Together image exception:", e);
    return null;
  }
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

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    const { topic, slideCount = 8, audience = "" } = await req.json();
    if (!topic) throw new Error("Тема обов'язкова");

    const GROQ_API_KEY = Deno.env.get("GROQ_API_KEY");
    const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
    const SUPABASE_URL = Deno.env.get("SUPABASE_URL");
    const SUPABASE_ANON_KEY = Deno.env.get("SUPABASE_ANON_KEY");
    if (!GROQ_API_KEY) throw new Error("GROQ_API_KEY не налаштовано");
    if (!SUPABASE_URL || !SUPABASE_ANON_KEY) throw new Error("Backend не налаштовано");

    const authHeader = req.headers.get("Authorization") || "";
    const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, { global: { headers: { Authorization: authHeader } } });
    const { data: { user }, error: userError } = await supabase.auth.getUser();
    if (userError || !user) {
      return new Response(JSON.stringify({ error: "Увійдіть в акаунт, щоб генерувати презентації" }), { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }

    const userPrompt = `Тема: ${topic}\nАудиторія: ${audience || "не вказано"}\nКількість слайдів: ${slideCount}\n\nПоверни ТІЛЬКИ валідний JSON без коментарів і без markdown-блоків, рівно за такою структурою:\n{\n  "title": "...",\n  "theme": {"primary":"#hex","background":"#hex","text":"#hex","font":"Inter|Playfair Display|Space Grotesk|Montserrat"},\n  "slides": [ { "layout": "...", "imageSide": "left|right", "background": {"type":"color|gradient","value":"..."}, "imagePrompt": "english desc", "objects": [ ... ] } ]\n}\nКожен слайд: 3-5 об'єктів. Текст коротший — щоб JSON вмістився.`;
    const response = await fetch("https://api.groq.com/openai/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${GROQ_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "openai/gpt-oss-120b",
        messages: [
          { role: "system", content: SYSTEM_PROMPT },
          { role: "user", content: userPrompt },
        ],
        temperature: 0.7,
        max_tokens: 16000,
        response_format: { type: "json_object" },
      }),
    });

    if (!response.ok) {
      if (response.status === 429) return new Response(JSON.stringify({ error: "Groq зараз перевантажений. Спробуйте ще раз за хвилину." }), { status: 429, headers: { ...corsHeaders, "Content-Type": "application/json" } });
      if (response.status === 401) return new Response(JSON.stringify({ error: "Невірний GROQ_API_KEY." }), { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } });
      const errText = await response.text();
      console.error("Groq error:", response.status, errText);
      throw new Error(`Groq: ${response.status} ${errText.slice(0, 200)}`);
    }

    const data = await response.json();
    const content = data.choices?.[0]?.message?.content;
    if (!content) throw new Error("Groq повернув порожню відповідь");
    let deck: any;
    try {
      deck = JSON.parse(content);
    } catch {
      const m = content.match(/\{[\s\S]*\}/);
      if (!m) throw new Error("Не вдалось розпарсити JSON від Groq");
      deck = JSON.parse(m[0]);
    }
    const { presentationId } = await persistDeck(supabase, user.id, deck, Math.max(3, Math.min(15, Number(slideCount) || 8)));

    return new Response(JSON.stringify({ presentationId, title: deck.title }), {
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