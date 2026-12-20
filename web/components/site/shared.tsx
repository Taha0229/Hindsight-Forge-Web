"use client";

import { ArrowUpRight, LayoutDashboard, SquareTerminal } from "lucide-react";
import { cn } from "cn";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";

export type Tone = "ok" | "warn" | "bad" | "info" | "mute";

const TONES: Record<Tone, string> = {
  ok: "border-ok/30 bg-ok/10 text-ok",
  warn: "border-warn/30 bg-warn/10 text-warn",
  bad: "border-bad/30 bg-bad/10 text-bad",
  info: "border-info/30 bg-info/10 text-info",
  mute: "border-border bg-transparent text-muted-foreground",
};

export function StatusBadge({ tone, children, className }: { tone: Tone; children: React.ReactNode; className?: string }) {
  return (
    <Badge variant="outline" className={cn("rounded-sm font-mono text-[11.5px] font-medium", TONES[tone], className)}>
      {children}
    </Badge>
  );
}

/** "3/5" → ok when complete, warn when partial, bad when none. */
/** easy for the target model is the weak spot (no learning signal); harder is what the factory is for. */
export function targetTone(label: string | null | undefined): Tone {
  if (!label) return "mute";
  return label === "easy" ? "warn" : "ok";
}

export function ratioTone(text: string | null | undefined): Tone {
  if (!text) return "mute";
  const [done, total] = text.split("/").map(Number);
  if (Number.isNaN(total)) return "mute";
  return done === total ? "ok" : done ? "warn" : "bad";
}

/** What each `--breadth` level requires, and how far down the code's layers each `--depth` level reaches. */
export const BREADTH_LEVELS = ["any size", "2 files, 60 lines", "3 files, 100 lines", "the repo's largest"];
export const DEPTH_LEVELS = ["anywhere", "below the public interface", "into the core", "public interface to core"];
export const escalationText = (rounds: number) => (rounds ? `${rounds} round${rounds > 1 ? "s" : ""}` : "off");

export function Section({ id, children, className }: { id: string; children: React.ReactNode; className?: string }) {
  return (
    <section id={id} className={cn("border-t py-16 md:py-20", className)}>
      <div className="mx-auto max-w-6xl px-5 md:px-6">{children}</div>
    </section>
  );
}

export function SectionHeader({ title, description, children }: { title: string; description?: React.ReactNode; children?: React.ReactNode }) {
  return (
    <div className="mb-8 flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
      <div className="max-w-2xl space-y-3">
        <h2 className="text-3xl md:text-4xl">{title}</h2>
        {description && <p className="text-sm leading-relaxed text-muted-foreground">{description}</p>}
      </div>
      {children && <div className="flex flex-wrap items-center gap-2">{children}</div>}
    </div>
  );
}

/** A link out to Harbor's own viewer; disabled until the URL is known. */
export function HarborLink({ href, children, size = "sm" }: { href?: string | null; children: React.ReactNode; size?: "sm" | "xs" }) {
  if (!href) {
    return (
      <Button variant="outline" size={size} disabled>
        {children}
        <ArrowUpRight data-icon="inline-end" />
      </Button>
    );
  }
  return (
    <Button variant="outline" size={size} asChild>
      <a href={href} target="_blank" rel="noopener noreferrer">
        {children}
        <ArrowUpRight data-icon="inline-end" />
        <span className="sr-only">(opens in a new tab)</span>
      </a>
    </Button>
  );
}

export type View = "web" | "terminal";

export function ViewToggle({ value, onChange, label }: { value: View; onChange: (v: View) => void; label: string }) {
  return (
    <ToggleGroup type="single" variant="outline" size="sm" value={value} aria-label={label}
      onValueChange={(v) => v && onChange(v as View)}>
      <ToggleGroupItem value="web" aria-label="Web view"><LayoutDashboard />Web</ToggleGroupItem>
      <ToggleGroupItem value="terminal" aria-label="Terminal view"><SquareTerminal />Terminal</ToggleGroupItem>
    </ToggleGroup>
  );
}

export function KV({ k, v, className }: { k: string; v: React.ReactNode; className?: string }) {
  return (
    <span className={cn("whitespace-nowrap", className)}>
      <span className="text-faint">{k}</span> <span className="text-foreground">{v}</span>
    </span>
  );
}
