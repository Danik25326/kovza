import { useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Sparkles, Wand2, Users, Layers, Play } from "lucide-react";
import { motion } from "framer-motion";

export default function Index() {
  const navigate = useNavigate();

  useEffect(() => {
    document.title = "Slidify AI — генератор презентацій з AI";
  }, []);

  async function start() {
    const { data } = await supabase.auth.getSession();
    navigate(data.session ? "/dashboard" : "/auth");
  }

  const features = [
    { icon: Wand2, title: "AI-генерація з Kimi", desc: "Опишіть тему — отримайте готові слайди з текстом і зображеннями." },
    { icon: Layers, title: "Креативні макети", desc: "Не нудний документ, а різні стилі, емодзі, форми та діаграми." },
    { icon: Sparkles, title: "Анімації об'єктів", desc: "Entrance, emphasis, exit, motion paths — кожен елемент оживає." },
    { icon: Users, title: "Реалтайм співпраця", desc: "Поділіться посиланням — зміни видно миттєво, без перезавантаження." },
  ];

  return (
    <div className="min-h-screen relative overflow-hidden" style={{ background: "var(--gradient-mesh), hsl(var(--background))" }}>
      <header className="container mx-auto flex items-center justify-between p-6">
        <div className="flex items-center gap-2">
          <div className="w-10 h-10 rounded-xl flex items-center justify-center" style={{ background: "var(--gradient-primary)" }}>
            <Sparkles className="w-5 h-5 text-white" />
          </div>
          <span className="text-xl font-bold">Slidify AI</span>
        </div>
        <Button variant="ghost" onClick={() => navigate("/auth")}>Увійти</Button>
      </header>

      <main className="container mx-auto px-6 pt-12 pb-20">
        <motion.div
          initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6 }}
          className="max-w-4xl mx-auto text-center"
        >
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-card border text-sm mb-6">
            <Sparkles className="w-4 h-4 text-primary" /> Працює на Kimi (Moonshot) AI
          </div>
          <h1 className="text-5xl md:text-7xl font-bold tracking-tight mb-6">
            Презентації, які
            <span className="block bg-clip-text text-transparent" style={{ backgroundImage: "var(--gradient-primary)" }}>
              створює AI за хвилини
            </span>
          </h1>
          <p className="text-lg md:text-xl text-muted-foreground mb-8 max-w-2xl mx-auto">
            Як Canva, але розумніша. Генеруйте слайди з картинками, креативними макетами, анімаціями та редагуйте разом у реальному часі.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3">
            <Button size="lg" onClick={start} style={{ background: "var(--gradient-primary)", boxShadow: "var(--shadow-elegant)" }}>
              <Wand2 className="w-5 h-5 mr-2" /> Створити презентацію
            </Button>
            <Button size="lg" variant="outline" onClick={() => navigate("/auth")}>
              <Play className="w-5 h-5 mr-2" /> Спробувати
            </Button>
          </div>
        </motion.div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mt-20 max-w-6xl mx-auto">
          {features.map((f, i) => (
            <motion.div
              key={f.title}
              initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.1 * i + 0.3 }}
              className="bg-card/80 backdrop-blur border rounded-2xl p-6 hover:shadow-lg transition-all"
            >
              <div className="w-12 h-12 rounded-xl flex items-center justify-center mb-4" style={{ background: "var(--gradient-primary)" }}>
                <f.icon className="w-6 h-6 text-white" />
              </div>
              <h3 className="font-bold text-lg mb-2">{f.title}</h3>
              <p className="text-sm text-muted-foreground">{f.desc}</p>
            </motion.div>
          ))}
        </div>
      </main>
    </div>
  );
}
