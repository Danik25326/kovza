import { jsPDF } from "jspdf";
import html2canvas from "html2canvas";
import { createRoot } from "react-dom/client";
import { createElement } from "react";
import { SlideRenderer } from "@/components/editor/SlideRenderer";
import type { Slide } from "@/types/slide";

const W = 1920, H = 1080;

function waitImages(el: HTMLElement) {
  const imgs = Array.from(el.querySelectorAll("img"));
  return Promise.all(
    imgs.map((img) =>
      img.complete
        ? Promise.resolve()
        : new Promise<void>((res) => {
            const done = () => res();
            img.addEventListener("load", done, { once: true });
            img.addEventListener("error", done, { once: true });
            setTimeout(done, 12000);
          })
    )
  );
}

export async function exportSlidesToPdf(slides: Slide[], title = "presentation") {
  const host = document.createElement("div");
  host.style.cssText = `position:fixed;left:-99999px;top:0;width:${W}px;height:${H}px;`;
  document.body.appendChild(host);
  const root = createRoot(host);

  const pdf = new jsPDF({ orientation: "landscape", unit: "px", format: [W, H], compress: true });

  try {
    for (let i = 0; i < slides.length; i++) {
      root.render(createElement(SlideRenderer, { slide: slides[i], scale: 1 }));
      await new Promise((r) => setTimeout(r, 120));
      await waitImages(host);
      const canvas = await html2canvas(host.firstElementChild as HTMLElement, {
        width: W, height: H, scale: 1, useCORS: true, backgroundColor: "#ffffff", logging: false,
      });
      const img = canvas.toDataURL("image/jpeg", 0.92);
      if (i > 0) pdf.addPage([W, H], "landscape");
      pdf.addImage(img, "JPEG", 0, 0, W, H);
    }
    pdf.save(`${title.replace(/[^\p{L}\p{N}\s_-]/gu, "").trim() || "presentation"}.pdf`);
  } finally {
    root.unmount();
    host.remove();
  }
}
