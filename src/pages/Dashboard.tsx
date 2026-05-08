import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { Plus, Sparkles, LogOut, Loader2, Trash2, Edit3 } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { SlideThumbnail } from "@/components/editor/SlideThumbnail";

export default function Dashboard() {
  const navigate = useNavigate();
  const [user, setUser] = useState<any>(null);
  const [presentations, setPresentations] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [aiOpen, setAiOpen] = useState(false);
  const [aiTopic, setAiTopic] = useState("");
  const [aiCount, setAiCount] = useState(6);
  const [aiAudience, setAiAudience] = useState("");
  const [generating, setGenerating] = useState(false);

  useEffect(() => {
    const { data: sub } = supabase.auth.onAuthStateChange((_e, session) => {
      setUser(session?.user ?? null);
      if (!session) navigate("/auth");
    });
    supabase.auth.getSession().then(({ data }) => {
      if (!data.session) { navigate("/auth"); return; }
      setUser(data.session.user);
      load();
    });
    return () => sub.subscription.unsubscribe();
  }, [navigate]);

  async function load() {
    setLoading(true);
    const { data, error } = await supabase.from("presentations").select("*").order("updated_at", { ascending: false });
    if (error) { toast.error(error.message); setLoading(false); return; }
    const list = data || [];
    // Fetch first slide for each to use as preview
    const ids = list.map((p: any) => p.id);
    if (ids.length) {
      const { data: firstSlides } = await supabase
        .from("slides")
        .select("presentation_id,position,objects,background")
        .in("presentation_id", ids)
        .eq("position", 0);
      const byId: Record<string, any> = {};
      (firstSlides || []).forEach((s: any) => { byId[s.presentation_id] = s; });
      list.forEach((p: any) => { p.firstSlide = byId[p.id]; });
    }
    setPresentations(list);
    setLoading(false);
  }

  async function createBlank() {
    const { data: { user: u } } = await supabase.auth.getUser();
    if (!u) return;
    const { data, error } = await supabase.from("presentations").insert({ owner_id: u.id, title: "Нова презентація" }).select().single();
    if (error) { toast.error(error.message); return; }
    await supabase.from("slides").insert({ presentation_id: data.id, position: 0 });
    navigate(`/editor/${data.id}`);
  }

  async function generateAI() {
    if (!aiTopic.trim()) { toast.error("Вкажіть тему"); return; }
    setGenerating(true);
    try {
      const { data, error } = await supabase.functions.invoke("generate-presentation", {
        body: { topic: aiTopic, slideCount: aiCount, audience: aiAudience },
      });
      // Surface the server-side error message (invoke wraps non-2xx as a generic error).
      if (data?.error) throw new Error(data.error);
      if (error) {
        const fnError: any = error;
        if (typeof fnError.context?.json === "function") {
          const details = await fnError.context.json().catch(() => null);
          if (details?.error) throw new Error(details.error);
        }
        throw new Error(error.message || "Помилка генерації");
      }
      if (data?.presentationId) {
        toast.success("Презентацію створено!");
        navigate(`/editor/${data.presentationId}`);
      } else {
        throw new Error("Невідома помилка");
      }
    } catch (e: any) {
      toast.error(e.message || "Помилка генерації");
    } finally { setGenerating(false); }
  }

  async function remove(id: string) {
    if (!confirm("Видалити презентацію?")) return;
    const { error } = await supabase.from("presentations").delete().eq("id", id);
    if (error) toast.error(error.message); else { toast.success("Видалено"); load(); }
  }

  return (
    <div className="min-h-screen" style={{ background: "var(--gradient-mesh), hsl(var(--background))" }}>
      <header className="border-b bg-card/70 backdrop-blur sticky top-0 z-10">
        <div className="container mx-auto flex items-center justify-between p-4">
          <div className="flex items-center gap-2">
            <div className="w-9 h-9 rounded-xl flex items-center justify-center" style={{ background: "var(--gradient-primary)" }}>
              <Sparkles className="w-5 h-5 text-white" />
            </div>
            <h1 className="text-xl font-bold">Kovza AI</h1>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-sm text-muted-foreground hidden sm:inline">{user?.email}</span>
            <Button variant="ghost" size="sm" onClick={async () => { await supabase.auth.signOut(); navigate("/auth"); }}>
              <LogOut className="w-4 h-4" />
            </Button>
          </div>
        </div>
      </header>
      <main className="container mx-auto p-6">
        <div className="flex flex-wrap items-center justify-between gap-4 mb-8">
          <div>
            <h2 className="text-3xl font-bold">Мої презентації</h2>
            <p className="text-muted-foreground">Створюйте та редагуйте слайди</p>
          </div>
          <div className="flex gap-2">
            <Button variant="outline" onClick={createBlank}><Plus className="w-4 h-4 mr-2" />Чиста</Button>
            <Button onClick={() => setAiOpen(true)} style={{ background: "var(--gradient-primary)" }}>
              <Sparkles className="w-4 h-4 mr-2" />Створити з AI
            </Button>
          </div>
        </div>

        {loading ? (
          <div className="flex justify-center py-20"><Loader2 className="w-8 h-8 animate-spin text-muted-foreground" /></div>
        ) : presentations.length === 0 ? (
          <div className="text-center py-20 text-muted-foreground">
            <Sparkles className="w-12 h-12 mx-auto mb-4 opacity-50" />
            <p>Ще немає презентацій. Створіть першу!</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
            {presentations.map((p) => (
              <div key={p.id} className="group bg-card rounded-xl border overflow-hidden hover:shadow-lg transition-all">
                <div className="aspect-video bg-muted relative cursor-pointer overflow-hidden" onClick={() => navigate(`/editor/${p.id}`)}>
                  {p.thumbnail ? (
                    <img src={p.thumbnail} alt={p.title} className="w-full h-full object-cover" />
                  ) : p.firstSlide ? (
                    <SlideThumbnail slide={p.firstSlide} />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center"><Sparkles className="w-10 h-10 text-muted-foreground/40" /></div>
                  )}
                </div>
                <div className="p-3 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <h3 className="font-semibold truncate">{p.title}</h3>
                    <p className="text-xs text-muted-foreground">{new Date(p.updated_at).toLocaleDateString("uk-UA")}</p>
                  </div>
                  <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                    <Button variant="ghost" size="icon" onClick={() => navigate(`/editor/${p.id}`)}><Edit3 className="w-4 h-4" /></Button>
                    <Button variant="ghost" size="icon" onClick={() => remove(p.id)}><Trash2 className="w-4 h-4 text-destructive" /></Button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </main>

      <Dialog open={aiOpen} onOpenChange={setAiOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>Створити презентацію з AI</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <div><Label>Тема</Label><Textarea value={aiTopic} onChange={(e) => setAiTopic(e.target.value)} placeholder="Наприклад: Вступ до штучного інтелекту" rows={3} /></div>
            <div><Label>Аудиторія (необов'язково)</Label><Input value={aiAudience} onChange={(e) => setAiAudience(e.target.value)} placeholder="Студенти, бізнес…" /></div>
            <div><Label>Кількість слайдів: {aiCount}</Label>
              <input type="range" min={3} max={15} value={aiCount} onChange={(e) => setAiCount(+e.target.value)} className="w-full" />
            </div>
          </div>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setAiOpen(false)} disabled={generating}>Скасувати</Button>
            <Button onClick={generateAI} disabled={generating} style={{ background: "var(--gradient-primary)" }}>
              {generating ? <><Loader2 className="w-4 h-4 mr-2 animate-spin" />Генеруємо…</> : <><Sparkles className="w-4 h-4 mr-2" />Згенерувати</>}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}