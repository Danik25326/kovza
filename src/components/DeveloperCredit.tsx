import { useLocation } from "react-router-dom";
import { Button } from "@/components/ui/button";
import developerLogo from "@/assets/dl404-logo.svg.asset.json";
export default function DeveloperCredit() {
  const { pathname } = useLocation();
  if (pathname.startsWith("/present/")) return null;

  return (
    <div className="fixed bottom-3 right-3 z-40 flex items-center gap-2 rounded-md bg-background/95 px-3 py-1.5">
      <img src={developerLogo.url} alt="" className="h-7 w-7 shrink-0" />
      <Button asChild variant="link" className="h-auto p-0 text-sm font-normal text-muted-foreground">
        <a href="https://dl404.is-a.dev/" target="_blank" rel="noopener noreferrer" aria-label="Розроблено DL404 — відкрити сайт розробника">
          <span>Розроблено <strong className="font-semibold text-foreground">DL404</strong></span>
        </a>
      </Button>
    </div>
  );
}
