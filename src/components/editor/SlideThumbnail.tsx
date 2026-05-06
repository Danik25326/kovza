import { useEffect, useRef, useState } from "react";
import { SlideRenderer } from "./SlideRenderer";
import type { Slide } from "@/types/slide";

export function SlideThumbnail({ slide }: { slide: Slide }) {
  const ref = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(0.1);

  useEffect(() => {
    if (!ref.current) return;
    const ro = new ResizeObserver((entries) => {
      for (const e of entries) setScale(e.contentRect.width / 1920);
    });
    ro.observe(ref.current);
    return () => ro.disconnect();
  }, []);

  return (
    <div ref={ref} style={{ position: "absolute", inset: 0, overflow: "hidden" }}>
      <div style={{ width: 1920, height: 1080, transform: `scale(${scale})`, transformOrigin: "top left" }}>
        <SlideRenderer slide={slide} />
      </div>
    </div>
  );
}
