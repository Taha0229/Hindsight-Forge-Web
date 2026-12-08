import { Button } from "@/components/ui/button";
import { REPO_URL } from "@/lib/api";
import { GitHubMark, LogoMark } from "./brand";
import { ThemeToggle } from "./theme-toggle";

const LINKS = [
  ["forge", "Forge"],
  ["library", "Tasks"],
  ["inspector", "Inspector"],
  ["why", "Why"],
  ["pipeline", "Pipeline"],
  ["run-locally", "Run locally"],
] as const;

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-40 border-b bg-background/90 backdrop-blur supports-[backdrop-filter]:bg-background/75">
      <div className="mx-auto flex h-12 max-w-6xl items-center gap-5 px-5 md:px-6">
        <a href="#top" className="flex items-center gap-2 text-sm font-medium focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none">
          <span className="grid size-7 place-items-center bg-primary text-primary-foreground"><LogoMark className="size-4" /></span>
          hindsight-forge
        </a>
        <nav aria-label="Sections" className="hidden items-center md:flex">
          {LINKS.map(([id, label]) => (
            <a key={id} href={`#${id}`}
              className="px-2.5 py-1.5 text-sm text-muted-foreground transition-colors duration-200 hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none">
              {label}
            </a>
          ))}
        </nav>
        <div className="ml-auto flex items-center gap-2">
          <ThemeToggle />
          <Button size="sm" className="h-8" asChild>
            <a href={REPO_URL} target="_blank" rel="noopener noreferrer">
              <GitHubMark className="size-3.5" />
              GitHub
              <span className="sr-only">(opens in a new tab)</span>
            </a>
          </Button>
        </div>
      </div>
    </header>
  );
}

export function SiteFooter() {
  return (
    <footer className="border-t">
      <div className="mx-auto flex max-w-6xl flex-col gap-2 px-5 py-8 text-xs text-muted-foreground md:flex-row md:justify-between md:px-6">
        <span>Hindsight Forge · Team Anomaly · Innodata AI Hackathon 2026</span>
        <span>click 8.5.1 · Harbor 0.25 · Claude Sonnet 5.5 and Haiku 5.5</span>
      </div>
    </footer>
  );
}
