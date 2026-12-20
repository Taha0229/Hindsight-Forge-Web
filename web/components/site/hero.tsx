import { ArrowDown, Hammer, Play } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { Overview } from "@/lib/types";

const CHECKS = ["verifiable 0–1 reward", "hack-tested", "oracle 1.0", "nop 0.0", "not upstream", "mutants caught", "tests traced to the instruction", "blind solvers"];

export function Hero({ overview, videoId }: { overview: Overview | null; videoId: string }) {
  const t = overview?.tiles;
  const stats: [string, string][] = [
    [t ? String(t.tasks) : "–", "tasks accepted"],
    [t ? String(t.f2p) : "–", "feature tests"],
    [t ? `${t.killed}/${t.mutants}` : "–", "mutants caught"],
    [t ? `${t.harborOk}/${t.tasks}` : "–", "pass Harbor oracle + nop"],
  ];
  return (
    <section id="top" className="mx-auto grid max-w-6xl gap-12 px-5 pt-14 pb-16 md:px-6 md:pt-20 md:pb-20 lg:grid-cols-[1.05fr_1fr] lg:items-center">
      <div className="space-y-7">
        <p className="font-mono text-xs text-muted-foreground">
          Innodata AI Hackathon 2026 <span className="text-faint">/</span> Track 1 <span className="text-faint">/</span> Team Anomaly
        </p>
        <div className="space-y-5">
          <div className="space-y-3">
            <h1 className="text-4xl leading-[1.1] md:text-[3.25rem]">Hindsight Forge</h1>
            <p className="text-lg leading-snug font-medium md:text-xl">Real code in. Verified RL environments out.</p>
          </div>
          <p className="max-w-xl text-sm leading-relaxed text-foreground/90">
            Hindsight Forge turns one unmodified release of a real repository into diverse, feasible, proven-solvable and
            scalable coding tasks, with no human annotation. An agent builds a feature the project has never had. Then, as in Hindsight
            Experience Replay, the task is written from what the code measurably does.
          </p>
          <p className="max-w-xl text-sm leading-relaxed text-muted-foreground">
            Every task is a sandboxed <span className="text-foreground">RL environment</span> with a reward a program computes.
          </p>
        </div>
        <ul className="flex flex-wrap gap-x-4 gap-y-1.5 font-mono text-xs text-muted-foreground" aria-label="What every task ships with">
          {CHECKS.map((c) => (
            <li key={c} className="flex items-center gap-1.5"><span className="size-1.5 rounded-full bg-ok" aria-hidden="true" />{c}</li>
          ))}
        </ul>
        <div className="flex flex-wrap gap-2.5">
          <Button size="lg" className="h-10 px-3.5" asChild>
            <a href="#forge"><Hammer data-icon="inline-start" />Forge a task</a>
          </Button>
          <Button size="lg" variant="secondary" className="h-10 px-3.5" asChild>
            <a href="#library">Browse tasks<ArrowDown data-icon="inline-end" /></a>
          </Button>
          <Button size="lg" variant="outline" className="h-10 px-3.5" asChild>
            <a href="#why">Why Hindsight Forge<ArrowDown data-icon="inline-end" /></a>
          </Button>
        </div>
        <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-lg border bg-border sm:grid-cols-4">
          {stats.map(([value, label]) => (
            <div key={label} className="bg-background px-4 py-3">
              <dt className="sr-only">{label}</dt>
              <dd className="font-mono text-xl font-semibold tabular-nums">{value}</dd>
              <dd className="mt-0.5 text-xs leading-snug text-muted-foreground">{label}</dd>
            </div>
          ))}
        </dl>
      </div>

      <figure className="space-y-2.5">
        <div className="relative aspect-video overflow-hidden rounded-lg border bg-terminal">
          {videoId ? (
            <iframe className="absolute inset-0 size-full" src={`https://www.youtube-nocookie.com/embed/${videoId}`}
              title="Hindsight Forge demo video" allow="accelerometer; encrypted-media; gyroscope; picture-in-picture; fullscreen" allowFullScreen />
          ) : (
            <div className="absolute inset-0 flex flex-col">
              <div className="flex items-center justify-between border-b px-4 py-2 font-mono text-[11px] text-faint">
                <span>hindsight-forge run --live</span><span>demo.mp4</span>
              </div>
              <div className="space-y-1.5 px-4 py-4 font-mono text-[12.5px] text-muted-foreground" aria-hidden="true">
                <div><span className="text-ok">✓</span> 12 Oracle check <span className="text-faint">1.0</span></div>
                <div><span className="text-ok">✓</span> 13 Nop check <span className="text-faint">0.0, all F2P fail on S₀</span></div>
                <div><span className="text-ok">✓</span> 15 Mutation testing <span className="text-faint">5/5 killed</span></div>
                <div><span className="text-info">●</span> 16 Red team</div>
              </div>
              <div className="mt-auto flex items-center gap-3 border-t px-4 py-3">
                <span className="grid size-9 place-items-center rounded-full border bg-card"><Play className="size-4 text-foreground" /></span>
                <span className="text-sm text-muted-foreground">Demo video coming soon</span>
              </div>
            </div>
          )}
        </div>
        <figcaption className="text-xs text-muted-foreground">
          {videoId ? "Demo video: Team Anomaly’s submission walkthrough." : "The demo video will appear here."}
        </figcaption>
      </figure>
    </section>
  );
}
