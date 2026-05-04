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
- Додавай картинки/візуальні блоки, діаграми з фігур, великі числа, бейджі, емодзі, акцентні кольорові плями.
- Текст не має бути як документ: короткі фрази, різні розміри, різні позиції, ієрархія.
- Канва 1920x1080. Об'єкти не повинні виходити за межі слайду.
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
          items: {
            type: "object",
            properties: {
              layout: { type: "string" },
              background: {
                type: "object",
                properties: { type: { type: "string", enum: ["color", "gradient"] }, value: { type: "string" } },
                required: ["type", "value"],
              },
              imagePrompt: { type: "string" },
              objects: { type: "array", items: { type: "object" } },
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

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    const { topic, slideCount = 8 } = await req.json();
    if (!topic) throw new Error("Тема обов'язкова");

    const KIMI_API_KEY = Deno.env.get("KIMI_API_KEY");
    if (!KIMI_API_KEY) throw new Error("KIMI_API_KEY не налаштовано");

    const response = await fetch("https://api.moonshot.ai/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${KIMI_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "kimi-k2-0905-preview",
        messages: [
          { role: "system", content: SYSTEM_PROMPT },
          { role: "user", content: `Тема: ${topic}\nКількість слайдів: ${slideCount}\nПоверни лише JSON.` },
        ],
        temperature: 0.8,
        response_format: { type: "json_object" },
      }),
    });

    if (!response.ok) {
      const errText = await response.text();
      console.error("Kimi error:", response.status, errText);
      // Fallback to moonshot.cn
      const fallback = await fetch("https://api.moonshot.cn/v1/chat/completions", {
        method: "POST",
        headers: { Authorization: `Bearer ${KIMI_API_KEY}`, "Content-Type": "application/json" },
        body: JSON.stringify({
          model: "moonshot-v1-32k",
          messages: [
            { role: "system", content: SYSTEM_PROMPT },
            { role: "user", content: `Тема: ${topic}\nКількість слайдів: ${slideCount}\nПоверни лише JSON.` },
          ],
          temperature: 0.8,
          response_format: { type: "json_object" },
        }),
      });
      if (!fallback.ok) {
        const t = await fallback.text();
        throw new Error(`Kimi API: ${fallback.status} ${t}`);
      }
      const data = await fallback.json();
      const content = data.choices[0].message.content;
      return new Response(content, {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const data = await response.json();
    const content = data.choices[0].message.content;
    return new Response(content, {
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