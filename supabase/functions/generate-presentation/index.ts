import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const SYSTEM_PROMPT = `Ти — експертний дизайнер презентацій. Створюй структуровані презентації українською мовою у форматі JSON.

Кожен слайд має РІЗНОМАНІТНИЙ креативний layout (НЕ просто текст по центру). Використовуй:
- Різні позиції тексту (зліва, справа, кути, асиметрія)
- Різні розміри (великі hero-заголовки 80-120px, акценти, дрібні підписи)
- Емодзі та символи 🎯✨📊💡🚀
- Різні фони (градієнти, кольорові блоки)
- Іконки/декоративні фігури

Поверни СТРОГО JSON без markdown:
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

Канва: 1920x1080. Створи 6-10 слайдів. Кожен ВІЗУАЛЬНО ВІДРІЗНЯЄТЬСЯ. Анімації послідовні (order: 0,1,2...). Перший слайд — hero з великим заголовком.`;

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