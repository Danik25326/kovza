import { useEffect, useMemo, useRef, useState, useCallback } from "react";
import { useParams, useNavigate, useSearchParams } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import type { Presentation, Slide, SlideObject } from "@/types/slide";
import { SlidesSidebar } from "@/components/editor/SlidesSidebar";
import { DraggableObject } from "@/components/editor/DraggableObject";
import { PropertiesPanel } from "@/components/editor/PropertiesPanel";
import { AnimationsPanel } from "@/components/editor/AnimationsPanel";
import { SlideRenderer } from "@/components/editor/SlideRenderer";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { toast } from "sonner";
import { ArrowLeft, Play, Share2, Type, Square, Circle, Image as ImgIcon, Sparkles, Settings, Star, Triangle, Loader2, Upload } from "lucide-react";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { newText, newShape, newImage, ensureIds, createBlankSlide } from "@/lib/slideHelpers";
import { useHotkeys } from "@/hooks/useHotkeys";
import { nanoid } from "nanoid";

export default function Editor() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const shareToken = params.get("share");

  const [presentation, setPresentation] = useState<Presentation | null>(null);
  const [slides, setSlides] = useState<Slide[]>([]);
  const [currentIdx, setCurrentIdx] = useState(0);
  const [selectedObjId, setSelectedObjId] = useState<string | null>(null);
  const [scale, setScale] = useState(0.5);
  const [rightTab, setRightTab] = useState("props");
  const [shareOpen, setShareOpen] = useState(false);
  const [previewKey, setPreviewKey] = useState(0);
  const [previewing, setPreviewing] = useState(false);
  const [readOnly, setReadOnly] = useState(false);
  const clipboardRef = useRef<SlideObject | null>(null);
  const canvasContainerRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const currentSlide = slides[currentIdx];
  const selectedObj = useMemo(() => currentSlide?.objects.find(o => o.id === selectedObjId) || null, [currentSlide, selectedObjId]);

  // Load presentation
  useEffect(() => {
    if (!id) return;
    (async () => {
      const { data: p, error } = await supabase.from("presentations").select("*").eq("id", id).maybeSingle();
      if (error || !p) { toast.error("Не вдалося завантажити презентацію"); return; }
      setPresentation(p as any);
      const { data: { user } } = await supabase.auth.getUser();
      const isOwner = user && p.owner_id === user.id;
      const canEdit = isOwner || p.public_access === "edit";
      setReadOnly(!canEdit);
      const { data: s } = await supabase.from("slides").select("*").eq("presentation_id", id).order("position");
      const loadedSlides = (s || []).map((sl: any) => ({ ...sl, objects: ensureIds(sl.objects) }));
      setSlides(loadedSlides);
      // Load images for all slides in parallel via Unsplash (instant, no API key needed).
      // Unsplash source API returns a relevant photo by search query — no rate limiting issues.
      const slidesNeedingImages = loadedSlides.filter((sl: any) =>
        !(sl.objects || []).some((o: any) => o.type === "image")
      );

      const loadUnsplashImage = (sl: any, originalIdx: number) => {
        const textContents = (sl.objects || [])
          .filter((o: any) => o.type === "text" && o.content)
          .map((o: any) => o.content)
          .join(" ")
          .slice(0, 120);
        // Use notes (imagePrompt from AI) first, then slide text
        const rawPrompt = sl.notes?.trim() || textContents || `professional business slide ${originalIdx + 1}`;
        // Extract key words for Unsplash search (strip Ukrainian/non-latin if present, keep English)
        const keywords = rawPrompt
          .replace(/[\u0080-\uFFFF]+/g, " ")  // remove non-ASCII (Cyrillic etc)
          .replace(/[^a-zA-Z0-9 ]/g, " ")
          .split(/\s+/)
          .filter((w: string) => w.length > 3)
          .slice(0, 4)
          .join(",") || "business presentation professional";

        const imageSide: "left" | "right" = originalIdx % 2 === 0 ? "right" : "left";
        const makeObj = (src: string) => ({
          id: `img-${sl.id.slice(0, 6)}`,
          type: "image" as const, src,
          x: imageSide === "right" ? 1080 : 120, y: 150,
          width: 720, height: 720, fit: "cover" as const,
          rotation: imageSide === "right" ? -2 : 2,
          animation: { type: "zoomIn" as const, category: "entrance" as const, delay: 0, duration: 700, order: 0, trigger: "click" as const },
        });
        const addObj = (src: string) =>
          setSlides((prev) => prev.map((ps) => {
            if (ps.id !== sl.id) return ps;
            if ((ps.objects || []).some((o: any) => o.type === "image")) return ps;
            return { ...ps, objects: [makeObj(src), ...ps.objects] };
          }));

        // Unsplash source — returns a random relevant photo instantly, no API key
        const unsplashUrl = `https://source.unsplash.com/1024x576/?${encodeURIComponent(keywords)}&sig=${originalIdx}`;
        const img = new window.Image();
        img.crossOrigin = "anonymous";
        img.onload = () => {
          // Convert to blob URL to avoid CORS issues with canvas later
          try {
            const canvas = document.createElement("canvas");
            canvas.width = img.naturalWidth || 1024;
            canvas.height = img.naturalHeight || 576;
            const ctx = canvas.getContext("2d");
            if (ctx) {
              ctx.drawImage(img, 0, 0);
              canvas.toBlob((blob) => {
                if (blob) addObj(URL.createObjectURL(blob));
                else addObj(unsplashUrl); // fallback: use URL directly
              }, "image/jpeg", 0.92);
            } else {
              addObj(unsplashUrl);
            }
          } catch {
            addObj(unsplashUrl);
          }
        };
        img.onerror = () => {
          // Fallback: Picsum Photos (beautiful random photos, also instant)
          const picsumUrl = `https://picsum.photos/seed/${originalIdx + 100}/1024/576`;
          const img2 = new window.Image();
          img2.onload = () => addObj(picsumUrl);
          img2.src = picsumUrl;
        };
        img.src = unsplashUrl;
      };

      // Fire all requests in parallel — Unsplash handles concurrent requests fine
      slidesNeedingImages.forEach((sl: any) => {
        const originalIdx = loadedSlides.indexOf(sl);
        loadUnsplashImage(sl, originalIdx);
      });
    })();
  }, [id]);

  // Auto-fit scale
  useEffect(() => {
    function fit() {
      const el = canvasContainerRef.current;
      if (!el) return;
      const w = el.clientWidth - 40;
      const h = el.clientHeight - 40;
      setScale(Math.min(w / 1920, h / 1080));
    }
    fit();
    window.addEventListener("resize", fit);
    return () => window.removeEventListener("resize", fit);
  }, []);

  // Realtime sync
  useEffect(() => {
    if (!id) return;
    const ch = supabase.channel(`pres-${id}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "slides", filter: `presentation_id=eq.${id}` }, (payload) => {
        if (payload.eventType === "INSERT") {
          setSlides((prev) => prev.find(s => s.id === (payload.new as any).id) ? prev : [...prev, { ...(payload.new as any), objects: ensureIds((payload.new as any).objects) }].sort((a, b) => a.position - b.position));
        } else if (payload.eventType === "UPDATE") {
          const n = payload.new as any;
          setSlides((prev) => prev.map(s => s.id === n.id ? { ...n, objects: ensureIds(n.objects) } : s));
        } else if (payload.eventType === "DELETE") {
          setSlides((prev) => prev.filter(s => s.id !== (payload.old as any).id));
        }
      })
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "presentations", filter: `id=eq.${id}` }, (payload) => {
        setPresentation(payload.new as any);
      })
      .subscribe();
    return () => { supabase.removeChannel(ch); };
  }, [id]);

  // Persist slide updates (debounced per slide)
  const saveTimers = useRef<Record<string, any>>({});
  const queueSave = useCallback((slide: Slide) => {
    if (readOnly) return;
    if (saveTimers.current[slide.id]) clearTimeout(saveTimers.current[slide.id]);
    saveTimers.current[slide.id] = setTimeout(async () => {
      await supabase.from("slides").update({
        objects: slide.objects as any,
        background: slide.background as any,
        transition: slide.transition as any,
        notes: slide.notes,
        position: slide.position,
      }).eq("id", slide.id);
    }, 350);
  }, [readOnly]);

  function updateCurrentSlide(patch: Partial<Slide>) {
    setSlides((prev) => {
      const next = [...prev];
      next[currentIdx] = { ...next[currentIdx], ...patch };
      queueSave(next[currentIdx]);
      return next;
    });
  }

  function updateObject(objId: string, patch: Partial<SlideObject>) {
    setSlides((prev) => {
      const next = [...prev];
      const slide = { ...next[currentIdx] };
      slide.objects = slide.objects.map(o => o.id === objId ? ({ ...o, ...patch } as SlideObject) : o);
      next[currentIdx] = slide;
      queueSave(slide);
      return next;
    });
  }

  function addObject(o: SlideObject) {
    if (readOnly) return;
    updateCurrentSlide({ objects: [...currentSlide.objects, o] });
    setSelectedObjId(o.id);
  }

  function deleteObject(objId: string) {
    updateCurrentSlide({ objects: currentSlide.objects.filter(o => o.id !== objId) });
    setSelectedObjId(null);
  }

  function duplicateObject(objId: string) {
    const o = currentSlide.objects.find(x => x.id === objId);
    if (!o) return;
    const copy = { ...o, id: nanoid(8), x: o.x + 30, y: o.y + 30 };
    addObject(copy as SlideObject);
  }

  function playEditorPreview() {
    setPreviewKey(k => k + 1);
    setPreviewing(true);
    window.setTimeout(() => setPreviewing(false), 4500);
  }

  async function addSlide() {
    if (!presentation) return;
    const blank = createBlankSlide(presentation.id, slides.length);
    const { data, error } = await supabase.from("slides").insert(blank as any).select().single();
    if (error) { toast.error(error.message); return; }
    setSlides((p) => [...p, { ...(data as any), objects: [] }]);
    setCurrentIdx(slides.length);
  }

  async function deleteSlide(idx: number) {
    const s = slides[idx];
    await supabase.from("slides").delete().eq("id", s.id);
    setSlides((p) => p.filter((_, i) => i !== idx));
    setCurrentIdx(Math.max(0, Math.min(currentIdx, slides.length - 2)));
  }

  async function duplicateSlide(idx: number) {
    if (!presentation) return;
    const s = slides[idx];
    const copy = { presentation_id: presentation.id, position: idx + 1, background: s.background as any, objects: s.objects.map(o => ({ ...o, id: nanoid(8) })) as any, transition: s.transition as any, notes: s.notes };
    const { data } = await supabase.from("slides").insert(copy).select().single();
    if (data) setSlides((p) => [...p.slice(0, idx + 1), { ...(data as any), objects: ensureIds((data as any).objects) }, ...p.slice(idx + 1)]);
  }

  async function updateTitle(title: string) {
    setPresentation((p) => p ? { ...p, title } : p);
    if (presentation) await supabase.from("presentations").update({ title }).eq("id", presentation.id);
  }

  async function setShareAccess(access: "none" | "view" | "edit") {
    if (!presentation) return;
    await supabase.from("presentations").update({ public_access: access }).eq("id", presentation.id);
    setPresentation({ ...presentation, public_access: access });
    toast.success("Налаштування доступу оновлено");
  }

  // Hotkeys
  useHotkeys({
    "delete": () => !readOnly && selectedObjId && deleteObject(selectedObjId),
    "backspace": () => !readOnly && selectedObjId && deleteObject(selectedObjId),
    "mod+c": (e) => { e.preventDefault(); if (selectedObj) clipboardRef.current = selectedObj; },
    "mod+x": (e) => { e.preventDefault(); if (!readOnly && selectedObj) { clipboardRef.current = selectedObj; deleteObject(selectedObj.id); } },
    "mod+v": (e) => { e.preventDefault(); if (!readOnly && clipboardRef.current) addObject({ ...clipboardRef.current, id: nanoid(8), x: clipboardRef.current.x + 36, y: clipboardRef.current.y + 36 } as SlideObject); },
    "mod+d": (e) => { e.preventDefault(); !readOnly && selectedObjId && duplicateObject(selectedObjId); },
    "mod+m": (e) => { e.preventDefault(); addSlide(); },
    "escape": () => setSelectedObjId(null),
    "f5": (e) => { e.preventDefault(); navigate(`/present/${id}${shareToken ? `?share=${shareToken}` : ""}`); },
    "mod+s": (e) => { e.preventDefault(); currentSlide && queueSave(currentSlide); toast.success("Збережено"); },
    "arrowright": () => !selectedObjId && setCurrentIdx((i) => Math.min(i + 1, slides.length - 1)),
    "arrowleft": () => !selectedObjId && setCurrentIdx((i) => Math.max(i - 1, 0)),
  });

  if (!presentation) return <div className="min-h-screen flex items-center justify-center"><Loader2 className="w-8 h-8 animate-spin text-primary" /></div>;

  const shareUrl = `${window.location.origin}/editor/${presentation.id}?share=${presentation.share_token}`;
  const viewUrl = `${window.location.origin}/present/${presentation.id}?share=${presentation.share_token}`;

  return (
    <div className="h-screen w-screen flex flex-col bg-muted/30 overflow-hidden">
      {/* Top bar */}
      <div className="h-14 border-b bg-card flex items-center px-4 gap-3 shrink-0">
        <Button size="icon" variant="ghost" onClick={() => navigate("/dashboard")}><ArrowLeft className="w-4 h-4" /></Button>
        <Input value={presentation.title} onChange={(e) => updateTitle(e.target.value)} className="max-w-xs font-semibold" />
        {readOnly && <span className="text-xs px-2 py-1 rounded bg-amber-100 text-amber-900">Лише перегляд</span>}
        <div className="flex-1" />
        <Button variant="outline" onClick={() => setShareOpen(true)}><Share2 className="w-4 h-4 mr-2" />Поділитись</Button>
        <Button onClick={() => navigate(`/present/${id}`)} className="bg-gradient-to-r from-primary to-primary/80"><Play className="w-4 h-4 mr-2" />Презентація</Button>
      </div>

      <div className="flex-1 flex overflow-hidden">
        {/* Left sidebar */}
        <div className="w-56 shrink-0">
          <SlidesSidebar slides={slides} currentIdx={currentIdx} onSelect={setCurrentIdx} onAdd={addSlide} onDelete={deleteSlide} onDuplicate={duplicateSlide} />
        </div>

        {/* Toolbar + canvas */}
        <div className="flex-1 flex flex-col">
          <div className="h-12 border-b bg-card flex items-center px-3 gap-1">
            <Button size="sm" variant="ghost" onClick={() => addObject(newText())}><Type className="w-4 h-4 mr-1" />Текст</Button>
            <Button size="sm" variant="ghost" onClick={() => addObject(newText({ content: "Заголовок", fontSize: 110, fontWeight: "900" }))}>H1</Button>
            <Button size="sm" variant="ghost" onClick={() => addObject(newShape("rect"))}><Square className="w-4 h-4" /></Button>
            <Button size="sm" variant="ghost" onClick={() => addObject(newShape("circle"))}><Circle className="w-4 h-4" /></Button>
            <Button size="sm" variant="ghost" onClick={() => addObject(newShape("triangle"))}><Triangle className="w-4 h-4" /></Button>
            <Button size="sm" variant="ghost" onClick={() => addObject(newShape("star"))}><Star className="w-4 h-4" /></Button>
            <Button size="sm" variant="ghost" onClick={() => fileInputRef.current?.click()}>
              <Upload className="w-4 h-4 mr-1" />Завантажити
            </Button>
            <input ref={fileInputRef} type="file" accept="image/*" hidden onChange={(e) => {
              const f = e.target.files?.[0];
              if (!f) return;
              if (f.size > 8 * 1024 * 1024) { toast.error("Максимум 8 МБ"); return; }
              const reader = new FileReader();
              reader.onload = () => { addObject(newImage(String(reader.result))); };
              reader.readAsDataURL(f);
              e.target.value = "";
            }} />
            <Button size="sm" variant="ghost" onClick={async () => {
              const p = prompt("Опишіть картинку (англ. краще):");
              if (!p) return;
              toast.loading("Генерую картинку…", { id: "img" });
              const { data, error } = await supabase.functions.invoke("generate-image", { body: { prompt: p } });
              toast.dismiss("img");
              if (error || !data?.imageUrl) { toast.error("Не вдалося згенерувати"); return; }
              addObject(newImage(data.imageUrl));
            }}><ImgIcon className="w-4 h-4 mr-1" />AI картинка</Button>
            <div className="flex-1" />
            <span className="text-xs text-muted-foreground">Слайд {currentIdx + 1} / {slides.length}</span>
            <Button size="sm" variant="ghost" onClick={playEditorPreview}><Sparkles className="w-4 h-4 mr-1" />Перегляд анімації</Button>
          </div>

          <div ref={canvasContainerRef} className="flex-1 relative overflow-auto bg-muted/40">
            {currentSlide && (
              <div className="absolute inset-0 flex items-center justify-center p-5">
                <div style={{ width: 1920 * scale, height: 1080 * scale, position: "relative", boxShadow: "0 10px 40px -10px rgba(0,0,0,0.25), 0 0 0 1px rgba(0,0,0,0.08)", borderRadius: 8, overflow: "hidden", background: "#fff" }}>
                  {/* base slide background + non-animated render (always visible) */}
                  <div style={{ position: "absolute", inset: 0, transform: `scale(${scale})`, transformOrigin: "top left", width: 1920, height: 1080, opacity: previewing ? 0 : 1, pointerEvents: "none" }}>
                    <SlideRenderer slide={{ ...currentSlide, objects: [] }} />
                  </div>
                  {/* preview-animated layer (full slide with anim) */}
                  <div key={previewKey} style={{ position: "absolute", inset: 0, transform: `scale(${scale})`, transformOrigin: "top left", width: 1920, height: 1080, opacity: previewing ? 1 : 0, pointerEvents: "none" }}>
                    <SlideRenderer slide={currentSlide} animated />
                  </div>
                  {/* edit interaction layer */}
                  {!readOnly && (
                    <div onMouseDown={() => setSelectedObjId(null)} style={{ position: "absolute", inset: 0, transform: `scale(${scale})`, transformOrigin: "top left", width: 1920, height: 1080, opacity: previewing ? 0 : 1, pointerEvents: previewing ? "none" : "auto" }}>
                      {currentSlide.objects.map((o) => (
                        <DraggableObject key={o.id} obj={o} selected={selectedObjId === o.id} onSelect={() => setSelectedObjId(o.id)} onUpdate={(p) => updateObject(o.id, p)} onDelete={() => deleteObject(o.id)} scale={scale} />
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Right panel */}
        <div className="w-80 shrink-0 border-l bg-card flex flex-col">
          <Tabs value={rightTab} onValueChange={setRightTab} className="flex-1 flex flex-col">
            <TabsList className="grid grid-cols-3 m-2">
              <TabsTrigger value="props"><Settings className="w-4 h-4 mr-1" />Стилі</TabsTrigger>
              <TabsTrigger value="anim"><Sparkles className="w-4 h-4 mr-1" />Анімації</TabsTrigger>
              <TabsTrigger value="slide">Слайд</TabsTrigger>
            </TabsList>
            <TabsContent value="props" className="flex-1 overflow-y-auto m-0">
              <PropertiesPanel obj={selectedObj} onUpdate={(p) => selectedObjId && updateObject(selectedObjId, p)} onDelete={() => selectedObjId && deleteObject(selectedObjId)} onDuplicate={() => selectedObjId && duplicateObject(selectedObjId)} />
            </TabsContent>
            <TabsContent value="anim" className="flex-1 overflow-y-auto m-0">
              <AnimationsPanel obj={selectedObj} onUpdate={(p) => selectedObjId && updateObject(selectedObjId, p)} allObjects={currentSlide?.objects || []} onPreview={playEditorPreview} />
            </TabsContent>
            <TabsContent value="slide" className="flex-1 overflow-y-auto m-0 p-4 space-y-3">
              <Label className="text-xs">Фон</Label>
              <div className="flex gap-2">
                <input type="color" value={currentSlide?.background.value.startsWith("#") ? currentSlide.background.value : "#ffffff"} onChange={(e) => updateCurrentSlide({ background: { type: "color", value: e.target.value } })} className="w-10 h-10 rounded cursor-pointer" />
                <Input value={currentSlide?.background.value || ""} onChange={(e) => updateCurrentSlide({ background: { type: e.target.value.startsWith("linear") ? "gradient" : "color", value: e.target.value } })} />
              </div>
              <div className="grid grid-cols-3 gap-2 pt-2">
                {["linear-gradient(135deg,#6366f1,#a855f7)", "linear-gradient(135deg,#06b6d4,#3b82f6)", "linear-gradient(135deg,#f59e0b,#ef4444)", "linear-gradient(135deg,#10b981,#06b6d4)", "linear-gradient(135deg,#1e293b,#0f172a)", "#ffffff"].map((g) => (
                  <button key={g} onClick={() => updateCurrentSlide({ background: { type: g.startsWith("linear") ? "gradient" : "color", value: g } })} className="h-12 rounded-lg border" style={{ background: g }} />
                ))}
              </div>
              <Label className="text-xs pt-3 block">Перехід між слайдами</Label>
              <Select value={currentSlide?.transition.type} onValueChange={(v) => updateCurrentSlide({ transition: { type: v as any, duration: currentSlide.transition.duration } })}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">Без переходу</SelectItem>
                  <SelectItem value="fade">Плавна поява</SelectItem>
                  <SelectItem value="slide">Слайд</SelectItem>
                  <SelectItem value="zoom">Зум</SelectItem>
                  <SelectItem value="flip">Переворот</SelectItem>
                </SelectContent>
              </Select>
              <Label className="text-xs pt-3 block">Нотатки доповідача</Label>
              <textarea className="w-full px-3 py-2 rounded-md border bg-background text-sm" rows={4} value={currentSlide?.notes || ""} onChange={(e) => updateCurrentSlide({ notes: e.target.value })} />
            </TabsContent>
          </Tabs>
        </div>
      </div>

      {/* Share dialog */}
      <Dialog open={shareOpen} onOpenChange={setShareOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>Поділитись презентацією</DialogTitle></DialogHeader>
          <div className="space-y-4">
            <div>
              <Label>Доступ за посиланням</Label>
              <Select value={presentation.public_access} onValueChange={(v) => setShareAccess(v as any)}>
                <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">🔒 Лише власник</SelectItem>
                  <SelectItem value="view">👁 Будь-хто може переглядати</SelectItem>
                  <SelectItem value="edit">✏️ Будь-хто може редагувати (співпраця в реалтаймі)</SelectItem>
                </SelectContent>
              </Select>
            </div>
            {presentation.public_access !== "none" && (
              <>
                <div>
                  <Label>Посилання для перегляду / презентації</Label>
                  <div className="flex gap-2 mt-1"><Input readOnly value={viewUrl} /><Button onClick={() => { navigator.clipboard.writeText(viewUrl); toast.success("Скопійовано"); }}>Копіювати</Button></div>
                </div>
                {presentation.public_access === "edit" && (
                  <div>
                    <Label>Посилання для співредагування</Label>
                    <div className="flex gap-2 mt-1"><Input readOnly value={shareUrl} /><Button onClick={() => { navigator.clipboard.writeText(shareUrl); toast.success("Скопійовано"); }}>Копіювати</Button></div>
                  </div>
                )}
              </>
            )}
            <div className="text-xs text-muted-foreground bg-muted p-3 rounded">
              💡 Усі зміни синхронізуються в реальному часі без перезавантаження сторінки.
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
