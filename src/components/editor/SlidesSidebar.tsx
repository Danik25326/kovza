import type { Slide } from "@/types/slide";
import { SlideRenderer } from "./SlideRenderer";
import { Button } from "@/components/ui/button";
import { Plus, Trash2, Copy } from "lucide-react";

interface Props {
  slides: Slide[];
  currentIdx: number;
  onSelect: (idx: number) => void;
  onAdd: () => void;
  onDelete: (idx: number) => void;
  onDuplicate: (idx: number) => void;
}

export function SlidesSidebar({ slides, currentIdx, onSelect, onAdd, onDelete, onDuplicate }: Props) {
  return (
    <div className="h-full flex flex-col bg-card border-r">
      <div className="p-3 border-b flex items-center justify-between">
        <span className="text-sm font-semibold">Слайди ({slides.length})</span>
        <Button size="icon" variant="ghost" onClick={onAdd} title="Новий слайд (Ctrl+M)"><Plus className="w-4 h-4" /></Button>
      </div>
      <div className="flex-1 overflow-y-auto p-2 space-y-2">
        {slides.map((s, i) => (
          <div key={s.id} className="group relative">
            <button
              onClick={() => onSelect(i)}
              className={`w-full rounded-lg overflow-hidden border-2 transition-all ${i === currentIdx ? "border-primary shadow-lg" : "border-border hover:border-primary/40"}`}
            >
              <div className="relative" style={{ width: "100%", paddingBottom: "56.25%", overflow: "hidden", background: "#fff" }}>
                <div style={{ position: "absolute", inset: 0 }}>
                  <div style={{ width: 1920, height: 1080, transform: "scale(0.105)", transformOrigin: "top left" }}>
                    <SlideRenderer slide={s} />
                  </div>
                </div>
              </div>
              <div className="px-2 py-1 text-xs flex items-center justify-between bg-card">
                <span>{i + 1}</span>
              </div>
            </button>
            <div className="absolute top-1 right-1 opacity-0 group-hover:opacity-100 transition flex gap-0.5">
              <Button size="icon" variant="secondary" className="h-6 w-6" onClick={(e) => { e.stopPropagation(); onDuplicate(i); }}><Copy className="w-3 h-3" /></Button>
              <Button size="icon" variant="destructive" className="h-6 w-6" onClick={(e) => { e.stopPropagation(); onDelete(i); }}><Trash2 className="w-3 h-3" /></Button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}