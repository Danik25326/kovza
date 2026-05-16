import { motion } from "framer-motion";
import type { Slide, SlideObject, TextObject, ShapeObject, ImageObject } from "@/types/slide";
import { useMemo } from "react";

interface Props {
  slide: Slide;
  scale?: number;
  animated?: boolean;
  progressive?: boolean;
  animationStep?: number;
  selectedId?: string | null;
  onSelectObject?: (id: string | null) => void;
  onUpdateObject?: (id: string, patch: Partial<SlideObject>) => void;
  editable?: boolean;
}

const SLIDE_W = 1920;
const SLIDE_H = 1080;

function getAnimVariants(obj: SlideObject) {
  const a = obj.animation;
  if (!a) return undefined;
  const variantsMap: Record<string, any> = {
    fadeIn: { hidden: { opacity: 0 }, visible: { opacity: 1 } },
    slideUp: { hidden: { opacity: 0, y: 40 }, visible: { opacity: 1, y: 0 } },
    slideDown: { hidden: { opacity: 0, y: -40 }, visible: { opacity: 1, y: 0 } },
    slideLeft: { hidden: { opacity: 0, x: 60 }, visible: { opacity: 1, x: 0 } },
    slideRight: { hidden: { opacity: 0, x: -60 }, visible: { opacity: 1, x: 0 } },
    zoomIn: { hidden: { opacity: 0, scale: 0.6 }, visible: { opacity: 1, scale: 1 } },
    zoomOut: { hidden: { opacity: 0, scale: 1.4 }, visible: { opacity: 1, scale: 1 } },
    bounceIn: { hidden: { opacity: 0, scale: 0.3 }, visible: { opacity: 1, scale: 1, transition: { type: "spring", stiffness: 260, damping: 12 } } },
    rotateIn: { hidden: { opacity: 0, rotate: -180, scale: 0.5 }, visible: { opacity: 1, rotate: 0, scale: 1 } },
    pulse: { hidden: { scale: 1 }, visible: { scale: [1, 1.08, 1], transition: { repeat: Infinity, duration: 1.5 } } },
    shake: { hidden: { x: 0 }, visible: { x: [0, -8, 8, -8, 8, 0], transition: { repeat: Infinity, duration: 1, repeatDelay: 1 } } },
    fadeOut: { hidden: { opacity: 1 }, visible: { opacity: 0 } },
    typewriter: { hidden: { width: 0 }, visible: { width: "100%" } },
  };
  return variantsMap[a.type] || variantsMap.fadeIn;
}

function ObjectView({ obj, animated, visible, selected, onSelect, editable }: { obj: SlideObject; animated: boolean; visible: boolean; selected: boolean; onSelect: () => void; editable: boolean }) {
  const variants = animated ? getAnimVariants(obj) : undefined;
  const a = obj.animation;
  const transition = a ? { delay: (a.delay || 0) / 1000, duration: a.duration / 1000, ease: "easeOut" as const } : undefined;

  const style: React.CSSProperties = {
    position: "absolute",
    left: obj.x,
    top: obj.y,
    width: obj.width,
    height: obj.height,
    transform: `rotate(${obj.rotation || 0}deg)`,
    cursor: editable ? "move" : "default",
    outline: selected ? "3px solid hsl(263 70% 58%)" : "none",
    outlineOffset: "2px",
  };

  let inner: React.ReactNode = null;
  if (obj.type === "text") {
    const t = obj as TextObject;
    inner = (
      <div
        style={{
          width: "100%", height: "100%",
          fontSize: t.fontSize, fontWeight: t.fontWeight as any,
          color: t.color, textAlign: t.align,
          fontFamily: t.fontFamily || "inherit",
          fontStyle: t.italic ? "italic" : "normal",
          textDecoration: t.underline ? "underline" : "none",
          display: "flex", alignItems: "center",
          justifyContent: t.align === "center" ? "center" : t.align === "right" ? "flex-end" : "flex-start",
          lineHeight: 1.15, wordBreak: "break-word",
          padding: "4px",
        }}
      >
        {t.content}
      </div>
    );
  } else if (obj.type === "shape") {
    const s = obj as ShapeObject;
    if (s.shape === "circle") inner = <div style={{ width: "100%", height: "100%", borderRadius: "50%", background: s.color }} />;
    else if (s.shape === "rect") inner = <div style={{ width: "100%", height: "100%", background: s.color, borderRadius: 12 }} />;
    else if (s.shape === "blob") inner = <div style={{ width: "100%", height: "100%", background: s.color, borderRadius: "60% 40% 50% 50% / 50% 60% 40% 50%" }} />;
    else if (s.shape === "triangle") inner = <div style={{ width: 0, height: 0, borderLeft: `${s.width/2}px solid transparent`, borderRight: `${s.width/2}px solid transparent`, borderBottom: `${s.height}px solid ${s.color}` }} />;
    else if (s.shape === "star") inner = <svg viewBox="0 0 24 24" width="100%" height="100%" fill={s.color}><polygon points="12,2 15,9 22,9 17,14 19,21 12,17 5,21 7,14 2,9 9,9" /></svg>;
    else inner = <div style={{ width: "100%", height: 4, background: s.color }} />;
  } else if (obj.type === "image") {
    const i = obj as ImageObject;
    inner = (
      <img
        src={i.src}
        alt=""
        crossOrigin="anonymous"
        style={{ width: "100%", height: "100%", objectFit: i.fit || "cover", borderRadius: 8, display: "block" }}
        draggable={false}
        onError={(e) => {
          const el = e.currentTarget;
          if (!el.dataset.retried) {
            el.dataset.retried = "1";
            // Small delay then retry same URL (Pollinations sometimes needs a second try)
            setTimeout(() => { el.src = el.src.includes("?") ? el.src + "&r=1" : el.src + "?r=1"; }, 2000);
          }
        }}
      />
    );
  }

  if (animated && variants) {
    return (
      <motion.div style={style} variants={variants} initial="hidden" animate={visible ? "visible" : "hidden"} transition={transition} onClick={(e) => { if (editable) { e.stopPropagation(); onSelect(); } }}>
        {inner}
      </motion.div>
    );
  }
  return <div style={style} onMouseDown={(e) => { if (editable) { e.stopPropagation(); onSelect(); } }}>{inner}</div>;
}

export function SlideRenderer({ slide, scale = 1, animated = false, progressive = false, animationStep = Number.POSITIVE_INFINITY, selectedId, onSelectObject, editable = false }: Props) {
  const bg = useMemo(() => {
    const b = slide.background;
    if (b.type === "color") return { background: b.value };
    if (b.type === "gradient") return { background: b.value };
    if (b.type === "image") return { backgroundImage: `url(${b.value})`, backgroundSize: "cover", backgroundPosition: "center" };
    return { background: "#fff" };
  }, [slide.background]);

  const revealedIds = useMemo(() => {
    if (!progressive) return null;
    return new Set(
      [...(slide.objects || [])]
        .filter((obj) => obj.animation)
        .sort((a, b) => (a.animation?.order ?? 0) - (b.animation?.order ?? 0))
        .slice(0, Math.max(0, animationStep + 1))
        .map((obj) => obj.id)
    );
  }, [animationStep, progressive, slide.objects]);

  return (
    <div
      onClick={() => onSelectObject?.(null)}
      style={{
        width: SLIDE_W, height: SLIDE_H, position: "relative", overflow: "hidden",
        ...bg,
        transform: `scale(${scale})`, transformOrigin: "top left",
        boxShadow: "0 20px 60px -20px rgba(0,0,0,0.25)",
        userSelect: editable ? "auto" : "none",
        WebkitUserSelect: editable ? "auto" : "none",
      }}
    >
      {(slide.objects || []).map((obj) => (
        <ObjectView
          key={obj.id}
          obj={obj}
          animated={animated}
          visible={!progressive || !obj.animation || revealedIds?.has(obj.id) === true}
          selected={selectedId === obj.id}
          onSelect={() => onSelectObject?.(obj.id)}
          editable={editable}
        />
      ))}
    </div>
  );
}

export const SLIDE_DIMENSIONS = { width: SLIDE_W, height: SLIDE_H };
