import { useEffect, useMemo, useState, useCallback } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import type { Slide } from "@/types/slide";
import { SlideRenderer } from "@/components/editor/SlideRenderer";
import { Button } from "@/components/ui/button";
import { ChevronLeft, ChevronRight, X, Loader2 } from "lucide-react";
import { AnimatePresence, motion } from "framer-motion";
import { preloadImages } from "@/lib/slideImage";

export default function Present() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [slides, setSlides] = useState<Slide[]>([]);
  const [idx, setIdx] = useState(0);
  const [step, setStep] = useState(0);
  const [scale, setScale] = useState(1);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    if (!id) return;
    supabase.from("slides").select("*").eq("presentation_id", id).order("position").then(({ data }) => {
      setSlides((data || []) as any);
    });
  }, [id]);

  useEffect(() => {
    function recalc() {
      const s = Math.min(window.innerWidth / 1920, window.innerHeight / 1080);
      setScale(s);
    }
    recalc();
    window.addEventListener("resize", recalc);
    return () => window.removeEventListener("resize", recalc);
  }, []);

  const slide = slides[idx];

  const imagesOf = useCallback((s?: Slide) => (s?.objects || [])
    .filter((o) => o.type === "image")
    .map((o: any) => o.src)
    .filter((src: string) => !!src && !src.startsWith("data:")), []);

  // Чекаємо, поки картинки поточного слайда завантажаться, і прогріваємо наступні.
  useEffect(() => {
    if (!slide) return;
    let cancelled = false;
    setReady(false);
    preloadImages(imagesOf(slide)).then(() => {
      if (!cancelled) setReady(true);
      const rest = slides.slice(idx + 1, idx + 4).flatMap((s) => imagesOf(s));
      if (rest.length) preloadImages(rest);
    });
    return () => { cancelled = true; };
  }, [slide, idx, slides, imagesOf]);

  // Картинки показуються одразу — по кліку розкриваються лише текстові/графічні об'єкти.
  const animatedCount = useMemo(() => (slide?.objects || []).filter((o) => o.animation && o.type !== "image").length, [slide]);

  useEffect(() => { setStep(0); }, [idx]);

  const next = useCallback(() => {
    if (step < animatedCount - 1) { setStep((s) => s + 1); return; }
    setIdx(i => Math.min(i + 1, slides.length - 1));
  }, [animatedCount, slides.length, step]);

  const prev = useCallback(() => {
    if (step > 0) { setStep((s) => s - 1); return; }
    setIdx(i => Math.max(i - 1, 0));
  }, [step]);

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === "ArrowRight" || e.key === " ") { e.preventDefault(); next(); }
      else if (e.key === "ArrowLeft") prev();
      else if (e.key === "Escape") navigate(-1);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [next, prev, navigate]);

  return (
    <div
      className="fixed inset-0 bg-black flex items-center justify-center overflow-hidden select-none"
      style={{ userSelect: "none", WebkitUserSelect: "none" }}
      onClick={next}
      onMouseDown={(e) => e.preventDefault()}
    >
      {!slide && (
        <div className="text-white/70 flex items-center gap-2"><Loader2 className="w-5 h-5 animate-spin" />Завантаження…</div>
      )}
      {slide && !ready && (
        <div className="absolute inset-0 z-20 bg-black flex items-center justify-center text-white/80 gap-2">
          <Loader2 className="w-5 h-5 animate-spin" />Готую слайди…
        </div>
      )}
      <AnimatePresence mode="wait">
        {slide && (
          <motion.div
            key={slide.id}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.4 }}
            style={{ width: 1920 * scale, height: 1080 * scale, userSelect: "none" }}
          >
             <SlideRenderer slide={slide} scale={scale} animated progressive animationStep={step} />
          </motion.div>
        )}
      </AnimatePresence>
      <div className="absolute bottom-4 left-1/2 -translate-x-1/2 flex items-center gap-2 bg-white/10 backdrop-blur rounded-full px-3 py-2" onClick={(e) => e.stopPropagation()}>
        <Button variant="ghost" size="icon" onClick={prev} disabled={idx === 0} className="text-white hover:bg-white/20"><ChevronLeft /></Button>
        <span className="text-white text-sm tabular-nums">{idx + 1} / {slides.length}{animatedCount ? ` · ${Math.min(step + 1, animatedCount)}/${animatedCount}` : ""}</span>
        <Button variant="ghost" size="icon" onClick={next} disabled={idx >= slides.length - 1} className="text-white hover:bg-white/20"><ChevronRight /></Button>
        <Button variant="ghost" size="icon" onClick={() => navigate(-1)} className="text-white hover:bg-white/20"><X /></Button>
      </div>
    </div>
  );
}