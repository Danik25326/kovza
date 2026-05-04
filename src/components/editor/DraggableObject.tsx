import { useRef, useState, useEffect } from "react";
import type { SlideObject, TextObject } from "@/types/slide";

interface Props {
  obj: SlideObject;
  selected: boolean;
  onSelect: () => void;
  onUpdate: (patch: Partial<SlideObject>) => void;
  onDelete: () => void;
  scale: number;
}

export function DraggableObject({ obj, selected, onSelect, onUpdate, onDelete, scale }: Props) {
  const [editing, setEditing] = useState(false);
  const dragRef = useRef<{ x: number; y: number; startX: number; startY: number } | null>(null);
  const resizeRef = useRef<{ dir: string; w: number; h: number; x: number; y: number; mx: number; my: number } | null>(null);

  useEffect(() => {
    function move(e: MouseEvent) {
      if (dragRef.current) {
        const dx = (e.clientX - dragRef.current.startX) / scale;
        const dy = (e.clientY - dragRef.current.startY) / scale;
        onUpdate({ x: Math.round(dragRef.current.x + dx), y: Math.round(dragRef.current.y + dy) });
      }
      if (resizeRef.current) {
        const r = resizeRef.current;
        const dx = (e.clientX - r.mx) / scale;
        const dy = (e.clientY - r.my) / scale;
        const patch: Partial<SlideObject> = {};
        if (r.dir.includes("e")) patch.width = Math.max(20, r.w + dx);
        if (r.dir.includes("s")) patch.height = Math.max(20, r.h + dy);
        if (r.dir.includes("w")) { patch.width = Math.max(20, r.w - dx); patch.x = r.x + dx; }
        if (r.dir.includes("n")) { patch.height = Math.max(20, r.h - dy); patch.y = r.y + dy; }
        onUpdate(patch);
      }
    }
    function up() { dragRef.current = null; resizeRef.current = null; }
    window.addEventListener("mousemove", move);
    window.addEventListener("mouseup", up);
    return () => { window.removeEventListener("mousemove", move); window.removeEventListener("mouseup", up); };
  }, [scale, onUpdate]);

  const handles = ["nw","n","ne","e","se","s","sw","w"];

  return (
    <>
      <div
        onMouseDown={(e) => {
          if (editing) return;
          e.stopPropagation();
          onSelect();
          dragRef.current = { x: obj.x, y: obj.y, startX: e.clientX, startY: e.clientY };
        }}
        onDoubleClick={() => obj.type === "text" && setEditing(true)}
        style={{
          position: "absolute",
          left: obj.x, top: obj.y, width: obj.width, height: obj.height,
          transform: `rotate(${obj.rotation || 0}deg)`,
          outline: selected ? "2px solid hsl(263 70% 58%)" : "1px dashed transparent",
          outlineOffset: 2,
          cursor: editing ? "text" : "move",
        }}
      >
        {obj.type === "text" ? (
          editing ? (
            <textarea
              autoFocus
              defaultValue={(obj as TextObject).content}
              onBlur={(e) => { onUpdate({ content: e.target.value } as Partial<SlideObject>); setEditing(false); }}
              onKeyDown={(e) => {
                if (e.key === "Escape") { setEditing(false); }
                e.stopPropagation();
              }}
              style={{
                width: "100%", height: "100%",
                fontSize: (obj as TextObject).fontSize,
                fontWeight: (obj as TextObject).fontWeight as any,
                color: (obj as TextObject).color,
                textAlign: (obj as TextObject).align,
                fontFamily: (obj as TextObject).fontFamily || "inherit",
                fontStyle: (obj as TextObject).italic ? "italic" : "normal",
                background: "rgba(99,102,241,0.05)",
                border: "none", outline: "none", resize: "none",
                lineHeight: 1.15, padding: 4,
              }}
            />
          ) : (
            <div style={{
              width: "100%", height: "100%",
              fontSize: (obj as TextObject).fontSize,
              fontWeight: (obj as TextObject).fontWeight as any,
              color: (obj as TextObject).color,
              textAlign: (obj as TextObject).align,
              fontFamily: (obj as TextObject).fontFamily || "inherit",
              fontStyle: (obj as TextObject).italic ? "italic" : "normal",
              textDecoration: (obj as TextObject).underline ? "underline" : "none",
              display: "flex", alignItems: "center",
              justifyContent: (obj as TextObject).align === "center" ? "center" : (obj as TextObject).align === "right" ? "flex-end" : "flex-start",
              lineHeight: 1.15, wordBreak: "break-word", padding: 4,
              userSelect: "none",
            }}>{(obj as TextObject).content}</div>
          )
        ) : obj.type === "shape" ? (
          <ShapeView obj={obj as any} />
        ) : obj.type === "image" ? (
          <img src={(obj as any).src} alt="" draggable={false} style={{ width: "100%", height: "100%", objectFit: (obj as any).fit || "cover", borderRadius: 8, pointerEvents: "none" }} />
        ) : null}

        {selected && !editing && handles.map((h) => (
          <div
            key={h}
            onMouseDown={(e) => {
              e.stopPropagation();
              resizeRef.current = { dir: h, w: obj.width, h: obj.height, x: obj.x, y: obj.y, mx: e.clientX, my: e.clientY };
            }}
            style={{
              position: "absolute", width: 12, height: 12, background: "white",
              border: "2px solid hsl(263 70% 58%)", borderRadius: 2,
              ...handlePos(h, obj.width, obj.height),
              cursor: cursorFor(h),
            }}
          />
        ))}
      </div>
    </>
  );
}

function ShapeView({ obj }: { obj: any }) {
  if (obj.shape === "circle") return <div style={{ width: "100%", height: "100%", borderRadius: "50%", background: obj.color, pointerEvents: "none" }} />;
  if (obj.shape === "rect") return <div style={{ width: "100%", height: "100%", background: obj.color, borderRadius: 12, pointerEvents: "none" }} />;
  if (obj.shape === "blob") return <div style={{ width: "100%", height: "100%", background: obj.color, borderRadius: "60% 40% 50% 50% / 50% 60% 40% 50%", pointerEvents: "none" }} />;
  if (obj.shape === "star") return <svg viewBox="0 0 24 24" width="100%" height="100%" fill={obj.color} style={{ pointerEvents: "none" }}><polygon points="12,2 15,9 22,9 17,14 19,21 12,17 5,21 7,14 2,9 9,9" /></svg>;
  if (obj.shape === "triangle") return <svg viewBox="0 0 100 100" width="100%" height="100%" preserveAspectRatio="none" style={{ pointerEvents: "none" }}><polygon points="50,5 95,95 5,95" fill={obj.color} /></svg>;
  return null;
}

function handlePos(h: string, w: number, ht: number): React.CSSProperties {
  const map: Record<string, React.CSSProperties> = {
    nw: { left: -8, top: -8 }, n: { left: w / 2 - 6, top: -8 }, ne: { right: -8, top: -8 },
    e: { right: -8, top: ht / 2 - 6 }, se: { right: -8, bottom: -8 }, s: { left: w / 2 - 6, bottom: -8 },
    sw: { left: -8, bottom: -8 }, w: { left: -8, top: ht / 2 - 6 },
  };
  return map[h];
}
function cursorFor(h: string) {
  return ({ nw: "nwse-resize", se: "nwse-resize", ne: "nesw-resize", sw: "nesw-resize", n: "ns-resize", s: "ns-resize", e: "ew-resize", w: "ew-resize" } as any)[h];
}