import { useEffect } from "react";

export function useHotkeys(handlers: Record<string, (e: KeyboardEvent) => void>) {
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      const target = e.target as HTMLElement;
      const isInput = target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.isContentEditable;

      const parts: string[] = [];
      if (e.ctrlKey || e.metaKey) parts.push("mod");
      if (e.shiftKey) parts.push("shift");
      if (e.altKey) parts.push("alt");
      parts.push(e.key.toLowerCase());
      const combo = parts.join("+");

      // Allow some hotkeys even in inputs
      const alwaysAllow = ["mod+s", "escape", "f5", "mod+shift+p"];
      if (isInput && !alwaysAllow.includes(combo)) return;

      if (handlers[combo]) {
        handlers[combo](e);
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [handlers]);
}