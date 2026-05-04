export type AnimationType =
  | "fadeIn" | "slideUp" | "slideDown" | "slideLeft" | "slideRight"
  | "zoomIn" | "zoomOut" | "bounceIn" | "rotateIn" | "typewriter"
  | "pulse" | "shake" | "fadeOut" | "slideOut" | "zoomOut2";

export type AnimationCategory = "entrance" | "emphasis" | "exit";

export interface ObjectAnimation {
  type: AnimationType;
  category?: AnimationCategory;
  delay: number;
  duration: number;
  order: number;
  trigger?: "auto" | "click";
  motionPath?: { x: number; y: number }[];
}

export interface BaseObject {
  id: string;
  x: number;
  y: number;
  width: number;
  height: number;
  rotation?: number;
  opacity?: number;
  animation?: ObjectAnimation;
  locked?: boolean;
}

export interface TextObject extends BaseObject {
  type: "text";
  content: string;
  fontSize: number;
  fontWeight: string;
  fontFamily?: string;
  color: string;
  align: "left" | "center" | "right";
  italic?: boolean;
  underline?: boolean;
}

export interface ShapeObject extends BaseObject {
  type: "shape";
  shape: "circle" | "rect" | "blob" | "triangle" | "line" | "star";
  color: string;
  borderColor?: string;
  borderWidth?: number;
}

export interface ImageObject extends BaseObject {
  type: "image";
  src: string;
  fit?: "cover" | "contain";
}

export interface IconObject extends BaseObject {
  type: "icon";
  name: string;
  color: string;
}

export type SlideObject = TextObject | ShapeObject | ImageObject | IconObject;

export interface SlideBackground {
  type: "color" | "gradient" | "image";
  value: string;
}

export interface SlideTransition {
  type: "none" | "fade" | "slide" | "zoom" | "flip";
  duration: number;
}

export interface Slide {
  id: string;
  presentation_id: string;
  position: number;
  background: SlideBackground;
  objects: SlideObject[];
  transition: SlideTransition;
  notes: string;
}

export interface PresentationTheme {
  primary: string;
  background: string;
  text: string;
  font: string;
}

export interface Presentation {
  id: string;
  owner_id: string;
  title: string;
  theme: PresentationTheme;
  share_token: string;
  public_access: "none" | "view" | "edit";
  thumbnail?: string;
  created_at: string;
  updated_at: string;
}