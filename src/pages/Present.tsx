import { useEffect, useState, useCallback } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import type { Slide } from "@/types/slide";
import { SlideRenderer } from "@/components/editor/SlideRenderer";
import { Button } from "@/components/ui/button";
import { ChevronLeft, ChevronRight, X } from "lucide-react";
import { AnimatePresence, motion } from "framer-motion";

export default function Present() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [slides, setSlides] = useState<Slide[]>([]);
  const [idx, setIdx] = useState(0);
  const [scale, setScale] = useState(1);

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

  const next = useCallback(() => setIdx(i => Math.min(i + 1, slides.length - 1)), [slides.length]);
  const prev = useCallback(() => setIdx(i => Math.max(i - 1, 0)), []);

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === "ArrowRight" || e.key === " ") { e.preventDefault(); next(); }
      else if (e.key === "ArrowLeft") prev();
      else if (e.key === "Escape") navigate(-1);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [next, prev, navigate]);

  const slide = slides[idx];

  return (
    <div className="fixed inset-0 bg-black flex items-center justify-center overflow-hidden">
      <AnimatePresence mode="wait">
        {slide && (
          <motion.div
            key={slide.id}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.4 }}
          >
            <SlideRenderer slide={slide} scale={scale} animated />
          </motion.div>
        )}
      </AnimatePresence>
      <div className="absolute bottom-4 left-1/2 -translate-x-1/2 flex items-center gap-2 bg-white/10 backdrop-blur rounded-full px-3 py-2">
        <Button variant="ghost" size="icon" onClick={prev} disabled={idx === 0} className="text-white hover:bg-white/20"><ChevronLeft /></Button>
        <span className="text-white text-sm tabular-nums">{idx + 1} / {slides.length}</span>
        <Button variant="ghost" size="icon" onClick={next} disabled={idx >= slides.length - 1} className="text-white hover:bg-white/20"><ChevronRight /></Button>
        <Button variant="ghost" size="icon" onClick={() => navigate(-1)} className="text-white hover:bg-white/20"><X /></Button>
      </div>
    </div>
  );
}