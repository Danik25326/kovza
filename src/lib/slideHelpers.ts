import { nanoid } from "nanoid";
import type { Slide, SlideObject, TextObject, ShapeObject, ImageObject } from "@/types/slide";

export function createBlankSlide(presentationId: string, position: number): Omit<Slide, "id"> {
  return {
    presentation_id: presentationId,
    position,
    background: { type: "color", value: "#ffffff" },
    objects: [],
    transition: { type: "fade", duration: 500 },
    notes: "",
  };
}

export function newText(partial: Partial<TextObject> = {}): TextObject {
  return {
    id: nanoid(8),
    type: "text",
    content: "Натисніть, щоб редагувати",
    x: 200, y: 400, width: 800, height: 200,
    fontSize: 64, fontWeight: "700", color: "#0f172a",
    align: "left", fontFamily: "Inter",
    ...partial,
  } as TextObject;
}

export function newShape(shape: ShapeObject["shape"]): ShapeObject {
  return {
    id: nanoid(8),
    type: "shape",
    shape,
    x: 600, y: 400, width: 300, height: 300,
    color: "#6366f1",
  };
}

export function newImage(src: string): ImageObject {
  return {
    id: nanoid(8), type: "image", src,
    x: 400, y: 200, width: 1120, height: 680, fit: "cover",
  };
}

export function ensureIds(objs: any[]): SlideObject[] {
  return (objs || []).map((o) => ({ ...o, id: o.id || nanoid(8) }));
}