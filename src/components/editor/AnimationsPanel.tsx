import type { SlideObject, AnimationType } from "@/types/slide";
import { Button } from "@/components/ui/button";
import { Slider } from "@/components/ui/slider";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { ANIMATION_LABELS, ENTRANCE, EMPHASIS, EXIT } from "@/lib/animations";
import { Sparkles, Zap, LogOut, X } from "lucide-react";

interface Props {
  obj: SlideObject | null;
  onUpdate: (patch: Partial<SlideObject>) => void;
  allObjects: SlideObject[];
  onPreview: () => void;
}

export function AnimationsPanel({ obj, onUpdate, allObjects, onPreview }: Props) {
  if (!obj) return (
    <div className="p-6 text-sm text-muted-foreground">
      <p className="font-medium mb-2">Анімації об'єкта</p>
      <p>Виберіть об'єкт, щоб налаштувати анімацію.</p>
    </div>
  );

  const a = obj.animation;

  function set(type: AnimationType, category: "entrance" | "emphasis" | "exit") {
    onUpdate({
      animation: {
        type, category,
        delay: a?.delay || 0,
        duration: a?.duration || 600,
        order: a?.order ?? allObjects.filter(o => o.animation).length,
        trigger: a?.trigger || "auto",
      }
    } as any);
  }

  return (
    <div className="p-4 space-y-4 overflow-y-auto h-full">
      <div className="flex items-center justify-between">
        <h3 className="font-semibold text-sm">Анімація об'єкта</h3>
        <Button size="sm" variant="outline" onClick={onPreview}>▶ Перегляд</Button>
      </div>

      {a && (
        <div className="rounded-lg bg-primary/10 border border-primary/20 p-3 text-sm">
          <div className="flex items-center justify-between mb-2">
            <div className="flex items-center gap-2 font-medium">
              <Sparkles className="w-4 h-4 text-primary" />
              {ANIMATION_LABELS[a.type]}
            </div>
            <Button size="icon" variant="ghost" className="h-6 w-6" onClick={() => onUpdate({ animation: undefined } as any)}><X className="w-3 h-3" /></Button>
          </div>
          <div className="space-y-2">
            <div>
              <Label className="text-xs">Затримка: {a.delay}мс</Label>
              <Slider value={[a.delay]} min={0} max={3000} step={100} onValueChange={([v]) => onUpdate({ animation: { ...a, delay: v } } as any)} />
            </div>
            <div>
              <Label className="text-xs">Тривалість: {a.duration}мс</Label>
              <Slider value={[a.duration]} min={100} max={3000} step={100} onValueChange={([v]) => onUpdate({ animation: { ...a, duration: v } } as any)} />
            </div>
            <div>
              <Label className="text-xs">Порядок (черга)</Label>
              <Input type="number" value={a.order} onChange={(e) => onUpdate({ animation: { ...a, order: +e.target.value } } as any)} />
            </div>
          </div>
        </div>
      )}

      <Section icon={<Sparkles className="w-4 h-4" />} title="Вхід" color="text-emerald-500">
        <div className="grid grid-cols-2 gap-1.5">
          {ENTRANCE.map(t => (
            <Button key={t} size="sm" variant={a?.type === t ? "default" : "outline"} onClick={() => set(t, "entrance")} className="text-xs h-8">{ANIMATION_LABELS[t]}</Button>
          ))}
        </div>
      </Section>

      <Section icon={<Zap className="w-4 h-4" />} title="Акцент" color="text-amber-500">
        <div className="grid grid-cols-2 gap-1.5">
          {EMPHASIS.map(t => (
            <Button key={t} size="sm" variant={a?.type === t ? "default" : "outline"} onClick={() => set(t, "emphasis")} className="text-xs h-8">{ANIMATION_LABELS[t]}</Button>
          ))}
        </div>
      </Section>

      <Section icon={<LogOut className="w-4 h-4" />} title="Вихід" color="text-rose-500">
        <div className="grid grid-cols-2 gap-1.5">
          {EXIT.map(t => (
            <Button key={t} size="sm" variant={a?.type === t ? "default" : "outline"} onClick={() => set(t, "exit")} className="text-xs h-8">{ANIMATION_LABELS[t]}</Button>
          ))}
        </div>
      </Section>

      <div className="pt-3 border-t">
        <h4 className="text-xs font-semibold mb-2 text-muted-foreground">Часова шкала слайду</h4>
        <div className="space-y-1">
          {[...allObjects].filter(o => o.animation).sort((x, y) => (x.animation?.order || 0) - (y.animation?.order || 0)).map((o, i) => (
            <div key={o.id} className={`flex items-center gap-2 text-xs px-2 py-1.5 rounded ${o.id === obj.id ? "bg-primary/10" : "bg-muted"}`}>
              <span className="font-mono">{i + 1}.</span>
              <span className="truncate flex-1">{o.type === "text" ? (o as any).content?.slice(0, 24) : o.type}</span>
              <span className="text-muted-foreground">{ANIMATION_LABELS[o.animation!.type]}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function Section({ icon, title, color, children }: any) {
  return (
    <div>
      <div className={`flex items-center gap-2 text-sm font-medium mb-2 ${color}`}>{icon}{title}</div>
      {children}
    </div>
  );
}