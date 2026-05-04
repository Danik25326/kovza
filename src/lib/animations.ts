import type { AnimationType } from "@/types/slide";

export const ANIMATION_LABELS: Record<AnimationType, string> = {
  fadeIn: "Поява",
  slideUp: "Знизу вгору",
  slideDown: "Згори донизу",
  slideLeft: "Справа наліво",
  slideRight: "Зліва направо",
  zoomIn: "Збільшення",
  zoomOut: "Зменшення",
  bounceIn: "Підстрибування",
  rotateIn: "Обертання",
  typewriter: "Друкарська машинка",
  pulse: "Пульсація",
  shake: "Тремтіння",
  fadeOut: "Зникнення",
  slideOut: "Виліт",
  zoomOut2: "Віддалення",
};

export const ENTRANCE: AnimationType[] = ["fadeIn","slideUp","slideDown","slideLeft","slideRight","zoomIn","bounceIn","rotateIn","typewriter"];
export const EMPHASIS: AnimationType[] = ["pulse","shake"];
export const EXIT: AnimationType[] = ["fadeOut","slideOut","zoomOut2"];

export function getKeyframes(type: AnimationType): Record<string, any> {
  switch (type) {
    case "fadeIn": return { from: { opacity: 0 }, to: { opacity: 1 } };
    case "slideUp": return { from: { opacity: 0, transform: "translateY(40px)" }, to: { opacity: 1, transform: "translateY(0)" } };
    case "slideDown": return { from: { opacity: 0, transform: "translateY(-40px)" }, to: { opacity: 1, transform: "translateY(0)" } };
    case "slideLeft": return { from: { opacity: 0, transform: "translateX(60px)" }, to: { opacity: 1, transform: "translateX(0)" } };
    case "slideRight": return { from: { opacity: 0, transform: "translateX(-60px)" }, to: { opacity: 1, transform: "translateX(0)" } };
    case "zoomIn": return { from: { opacity: 0, transform: "scale(0.6)" }, to: { opacity: 1, transform: "scale(1)" } };
    case "zoomOut": return { from: { opacity: 0, transform: "scale(1.4)" }, to: { opacity: 1, transform: "scale(1)" } };
    case "bounceIn": return {
      "0%": { opacity: 0, transform: "scale(0.3)" },
      "50%": { opacity: 1, transform: "scale(1.1)" },
      "70%": { transform: "scale(0.95)" },
      "100%": { transform: "scale(1)" },
    };
    case "rotateIn": return { from: { opacity: 0, transform: "rotate(-180deg) scale(0.5)" }, to: { opacity: 1, transform: "rotate(0) scale(1)" } };
    case "pulse": return { "0%,100%": { transform: "scale(1)" }, "50%": { transform: "scale(1.08)" } };
    case "shake": return { "0%,100%": { transform: "translateX(0)" }, "25%": { transform: "translateX(-8px)" }, "75%": { transform: "translateX(8px)" } };
    case "fadeOut": return { from: { opacity: 1 }, to: { opacity: 0 } };
    case "slideOut": return { from: { opacity: 1, transform: "translateX(0)" }, to: { opacity: 0, transform: "translateX(60px)" } };
    case "zoomOut2": return { from: { opacity: 1, transform: "scale(1)" }, to: { opacity: 0, transform: "scale(0.6)" } };
    case "typewriter": return { from: { width: "0" }, to: { width: "100%" } };
    default: return { from: { opacity: 0 }, to: { opacity: 1 } };
  }
}