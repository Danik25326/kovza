import type { SlideObject, TextObject, ShapeObject } from "@/types/slide";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Slider } from "@/components/ui/slider";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { AlignLeft, AlignCenter, AlignRight, Bold, Italic, Underline, Trash2, Copy, Lock } from "lucide-react";

interface Props {
  obj: SlideObject | null;
  onUpdate: (patch: Partial<SlideObject>) => void;
  onDelete: () => void;
  onDuplicate: () => void;
}

const FONTS = ["Inter", "Playfair Display", "Space Grotesk", "Montserrat", "Bebas Neue", "Caveat", "Lora", "JetBrains Mono"];
const WEIGHTS = [{ v: "300", l: "Тонкий" }, { v: "400", l: "Звичайний" }, { v: "600", l: "Напівжирний" }, { v: "700", l: "Жирний" }, { v: "900", l: "Чорний" }];

export function PropertiesPanel({ obj, onUpdate, onDelete, onDuplicate }: Props) {
  if (!obj) return (
    <div className="p-6 text-sm text-muted-foreground">
      <p className="font-medium mb-2">Властивості</p>
      <p>Виберіть об'єкт, щоб редагувати його.</p>
    </div>
  );

  return (
    <div className="p-4 space-y-4 overflow-y-auto h-full">
      <div className="flex items-center justify-between">
        <h3 className="font-semibold text-sm">Властивості</h3>
        <div className="flex gap-1">
          <Button size="icon" variant="ghost" onClick={onDuplicate} title="Дублювати (Ctrl+D)"><Copy className="w-4 h-4" /></Button>
          <Button size="icon" variant="ghost" onClick={onDelete} title="Видалити (Del)"><Trash2 className="w-4 h-4" /></Button>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <div><Label className="text-xs">X</Label><Input type="number" value={Math.round(obj.x)} onChange={(e) => onUpdate({ x: +e.target.value })} /></div>
        <div><Label className="text-xs">Y</Label><Input type="number" value={Math.round(obj.y)} onChange={(e) => onUpdate({ y: +e.target.value })} /></div>
        <div><Label className="text-xs">Ширина</Label><Input type="number" value={Math.round(obj.width)} onChange={(e) => onUpdate({ width: +e.target.value })} /></div>
        <div><Label className="text-xs">Висота</Label><Input type="number" value={Math.round(obj.height)} onChange={(e) => onUpdate({ height: +e.target.value })} /></div>
      </div>

      <div>
        <Label className="text-xs">Поворот: {obj.rotation || 0}°</Label>
        <Slider value={[obj.rotation || 0]} min={-180} max={180} step={1} onValueChange={([v]) => onUpdate({ rotation: v })} />
      </div>

      {obj.type === "text" && <TextProps obj={obj as TextObject} onUpdate={onUpdate} />}
      {obj.type === "shape" && <ShapeProps obj={obj as ShapeObject} onUpdate={onUpdate} />}
    </div>
  );
}

function TextProps({ obj, onUpdate }: { obj: TextObject; onUpdate: (p: any) => void }) {
  return (
    <div className="space-y-3 pt-2 border-t">
      <div>
        <Label className="text-xs">Текст</Label>
        <textarea
          className="w-full mt-1 px-3 py-2 rounded-md border bg-background text-sm"
          rows={3}
          value={obj.content}
          onChange={(e) => onUpdate({ content: e.target.value })}
        />
      </div>
      <div>
        <Label className="text-xs">Шрифт</Label>
        <Select value={obj.fontFamily || "Inter"} onValueChange={(v) => onUpdate({ fontFamily: v })}>
          <SelectTrigger><SelectValue /></SelectTrigger>
          <SelectContent>{FONTS.map(f => <SelectItem key={f} value={f} style={{ fontFamily: f }}>{f}</SelectItem>)}</SelectContent>
        </Select>
      </div>
      <div className="grid grid-cols-2 gap-2">
        <div><Label className="text-xs">Розмір</Label><Input type="number" value={obj.fontSize} onChange={(e) => onUpdate({ fontSize: +e.target.value })} /></div>
        <div>
          <Label className="text-xs">Жирність</Label>
          <Select value={obj.fontWeight} onValueChange={(v) => onUpdate({ fontWeight: v })}>
            <SelectTrigger><SelectValue /></SelectTrigger>
            <SelectContent>{WEIGHTS.map(w => <SelectItem key={w.v} value={w.v}>{w.l}</SelectItem>)}</SelectContent>
          </Select>
        </div>
      </div>
      <div>
        <Label className="text-xs">Колір</Label>
        <div className="flex gap-2 mt-1">
          <input type="color" value={obj.color} onChange={(e) => onUpdate({ color: e.target.value })} className="w-10 h-10 rounded cursor-pointer" />
          <Input value={obj.color} onChange={(e) => onUpdate({ color: e.target.value })} />
        </div>
      </div>
      <div className="flex gap-1">
        <Button size="icon" variant={obj.align === "left" ? "default" : "outline"} onClick={() => onUpdate({ align: "left" })}><AlignLeft className="w-4 h-4" /></Button>
        <Button size="icon" variant={obj.align === "center" ? "default" : "outline"} onClick={() => onUpdate({ align: "center" })}><AlignCenter className="w-4 h-4" /></Button>
        <Button size="icon" variant={obj.align === "right" ? "default" : "outline"} onClick={() => onUpdate({ align: "right" })}><AlignRight className="w-4 h-4" /></Button>
        <Button size="icon" variant={obj.italic ? "default" : "outline"} onClick={() => onUpdate({ italic: !obj.italic })}><Italic className="w-4 h-4" /></Button>
        <Button size="icon" variant={obj.underline ? "default" : "outline"} onClick={() => onUpdate({ underline: !obj.underline })}><Underline className="w-4 h-4" /></Button>
      </div>
    </div>
  );
}

function ShapeProps({ obj, onUpdate }: { obj: ShapeObject; onUpdate: (p: any) => void }) {
  return (
    <div className="space-y-3 pt-2 border-t">
      <div>
        <Label className="text-xs">Колір заливки</Label>
        <div className="flex gap-2 mt-1">
          <input type="color" value={obj.color.startsWith("#") ? obj.color : "#6366f1"} onChange={(e) => onUpdate({ color: e.target.value })} className="w-10 h-10 rounded cursor-pointer" />
          <Input value={obj.color} onChange={(e) => onUpdate({ color: e.target.value })} />
        </div>
      </div>
    </div>
  );
}