"use client";

import { useEffect, useRef, useState } from "react";
import { CircleAlert, CircleCheck, CircleX, Clock, Hammer, LoaderCircle, SquareTerminal } from "lucide-react";
import { cn } from "cn";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { getJson, postJson } from "@/lib/api";
import type { RunOptionsInfo, RunState, Step, TargetInfo } from "@/lib/types";
import {
  CHECK_NODES, FALLBACK_OPTIONS, MoreChoices, RunOptionsDialog, changedChoices, defaultMore, modelName, moreFrom, skippedText,
  solversOf, stepModel,
} from "./run-options";
import { BREADTH_LEVELS, DEPTH_LEVELS, KV, Section, SectionHeader, View, ViewToggle, escalationText } from "./shared";

const FALLBACK_TARGETS: TargetInfo[] = [{ name: "click", ref: "8.5.1", language: "python" }];
const LANGUAGE: Record<string, string> = { python: "Python", typescript: "TypeScript" };

function LevelSelect({ id, label, value, onChange, levels, max }: {
  id: string; label: string; value: number; onChange: (v: number) => void; levels: string[]; max: number;
}) {
  return (
    <div className="space-y-2">
      <Label htmlFor={id}>{label}</Label>
      <Select value={String(value)} onValueChange={(v) => onChange(Number(v))}>
        <SelectTrigger id={id} className="h-9 w-full text-[13px]"><SelectValue /></SelectTrigger>
        <SelectContent>
          {levels.slice(0, max + 1).map((text, level) => (
            <SelectItem key={level} value={String(level)} className="text-[13px]"><span className="font-mono">{level}</span> {text}</SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}

function ChoiceSelect({ id, label, value, onChange, choices }: {
  id: string; label: string; value: number; onChange: (v: number) => void; choices: { value: number; label: string }[];
}) {
  return (
    <div className="space-y-2">
      <Label htmlFor={id}>{label}</Label>
      <Select value={String(value)} onValueChange={(v) => onChange(Number(v))}>
        <SelectTrigger id={id} className="h-9 w-full text-[13px]"><SelectValue /></SelectTrigger>
        <SelectContent>
          {choices.map((c) => <SelectItem key={c.value} value={String(c.value)} className="text-[13px]">{c.label}</SelectItem>)}
        </SelectContent>
      </Select>
    </div>
  );
}

const STATUS: Record<RunState["status"], { text: string; dot: string }> = {
  idle: { text: "No run yet", dot: "bg-faint" },
  starting: { text: "Starting", dot: "bg-info animate-pulse" },
  running: { text: "Running", dot: "bg-info animate-pulse" },
  finished: { text: "Finished", dot: "bg-ok" },
  failed: { text: "Failed", dot: "bg-bad" },
};

function useRunState(onFinish: () => void) {
  const [state, setState] = useState<RunState | null>(null);
  const last = useRef("");
  useEffect(() => {
    getJson<RunState>("/api/run").then(setState).catch(() => undefined);
    const source = new EventSource("/api/run/stream");
    source.onmessage = (message) => {
      const next = JSON.parse(message.data) as RunState;
      if (["running", "starting"].includes(last.current) && ["finished", "failed"].includes(next.status)) onFinish();
      last.current = next.status;
      setState(next);
    };
    return () => source.close();
  }, [onFinish]);
  return [state, setState] as const;
}

function elapsed(state: RunState, now: number) {
  if (!state.started) return "–";
  const seconds = Math.max(0, Math.round((state.finished ?? now / 1000) - state.started));
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${pad(Math.floor(seconds / 3600))}:${pad(Math.floor((seconds % 3600) / 60))}:${pad(seconds % 60)}`;
}

function StepIcon({ status }: { status: Step["status"] }) {
  if (status === "running") return <LoaderCircle className="size-4 animate-spin text-info" aria-label="running" />;
  if (status === "done") return <CircleCheck className="size-4 text-ok" aria-label="done" />;
  if (status === "error") return <CircleX className="size-4 text-bad" aria-label="failed" />;
  return <span className="mx-[3px] block size-2.5 rounded-full border border-faint/70" aria-label="waiting" />;
}

function StepRow({ step, off }: { step: Step; off?: boolean }) {
  const waiting = !step.status;
  return (
    <li className={cn("grid grid-cols-[16px_22px_minmax(0,1fr)_auto] items-center gap-2 py-[5px]", waiting && "opacity-55")}>
      <StepIcon status={step.status} />
      <span className="text-right font-mono text-[11px] text-faint">{step.number}</span>
      <span className={cn("truncate text-[13px]", step.status === "running" && "font-medium text-foreground")}>
        {step.label}
        {(step.runs ?? 0) > 1 && <span className="ml-1.5 font-mono text-[11px] text-warn">×{step.runs}</span>}
        {off && <span className="ml-1.5 font-mono text-[11px] text-faint">off</span>}
      </span>
      {step.result ? (
        <Tooltip>
          <TooltipTrigger asChild>
            <span tabIndex={0} className="max-w-[220px] truncate font-mono text-[11.5px] text-muted-foreground">{step.result}</span>
          </TooltipTrigger>
          <TooltipContent side="left" className="max-w-sm font-mono text-xs">{step.result}</TooltipContent>
        </Tooltip>
      ) : <span />}
    </li>
  );
}

function Label2({ children, className }: { children: React.ReactNode; className?: string }) {
  return <div className={cn("mb-2 font-mono text-[11px] font-medium tracking-wider text-faint uppercase", className)}>{children}</div>;
}

export function Forge({ onRunFinished, minutesPerTask, targets, maxScopeLevel = 3, maxEscalations = 2, maxSolverRuns = 2, runOptions }: {
  onRunFinished: () => void; minutesPerTask?: number; targets?: TargetInfo[]; maxScopeLevel?: number;
  maxEscalations?: number; maxSolverRuns?: number; runOptions?: RunOptionsInfo;
}) {
  const [state, setState] = useRunState(onRunFinished);
  const [count, setCount] = useState(1);
  const [target, setTarget] = useState("click");
  const [breadth, setBreadth] = useState(0);
  const [depth, setDepth] = useState(0);
  const [escalate, setEscalate] = useState(0);
  const [chosenMore, setMore] = useState<MoreChoices | null>(null); // null until a choice: the defaults
  const [error, setError] = useState("");
  const [view, setView] = useState<View>("web");
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);

  const busy = state ? ["running", "starting"].includes(state.status) : false;
  const limits = state?.limits;
  const left = limits?.left ?? 0;
  const maxPerRun = limits?.maxPerRun ?? 5;
  const max = Math.max(1, Math.min(maxPerRun, left));
  const goal = state?.goal || count;
  const tally = state?.tally ?? {};
  const attempt = tally.attempt;
  const status = STATUS[state?.status ?? "idle"];
  const repos = targets?.length ? targets : FALLBACK_TARGETS;
  const chosen = repos.find((t) => t.name === target) ?? repos[0];
  const options = state?.options;
  const shownTarget = options ? repos.find((t) => t.name === options.target) : chosen;
  const bigger = breadth > 0 || depth > 0 || target !== "click";
  const info = runOptions ?? FALLBACK_OPTIONS;
  const more = chosenMore ?? defaultMore(info);
  const changed = changedChoices(more, info);
  // What the live view describes: the run's own choices once one has started, else the ones on the card.
  const shownEscalate = options?.escalate ?? escalate;
  const shownMore = options ? moreFrom(options, info) : more;
  const offSteps = new Set(shownMore.skip.map((c) => CHECK_NODES[c]));
  if (shownEscalate === 0 || shownMore.skip.includes("solver")) offSteps.add("escalate");
  // An escalation round is one more full build, for a task the target model solves every time.
  const estimate = !minutesPerTask ? "" : bigger ? " · larger features take longer"
    : escalate ? ` · about ${minutesPerTask} to ${Math.round(minutesPerTask * (1 + escalate) * 10) / 10} min each`
    : ` · about ${minutesPerTask} min each`;

  async function start() {
    setError("");
    try {
      setState(await postJson<RunState>("/api/run", { tasks: count, target, breadth, depth, escalate, ...more }));
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  }

  return (
    <Section id="forge">
      <SectionHeader title="Forge a task, live"
        description="Start a run on this server and follow every step: the agent builds a feature, the task is written from what it measured, and each check runs against it. Accepted tasks join the library below.">
        <ViewToggle value={view} onChange={setView} label="Live view style" />
      </SectionHeader>

      <div className="grid gap-5 lg:grid-cols-[290px_minmax(0,1fr)]">
        <Card className="h-fit gap-5 rounded-lg">
          <CardHeader>
            <CardTitle className="font-heading text-base">New run</CardTitle>
            <CardDescription>Runs the README&apos;s Docker command on this server.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-5">
            <div className="space-y-2">
              <Label htmlFor="target">Repository</Label>
              <Select value={target} onValueChange={setTarget}>
                <SelectTrigger id="target" className="h-9 w-full font-mono text-[13px]"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {repos.map((t) => (
                    <SelectItem key={t.name} value={t.name} className="font-mono text-[13px]">
                      {t.name} {t.ref} <span className="font-sans text-muted-foreground">· {LANGUAGE[t.language] ?? t.language}</span>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <LevelSelect id="breadth" label="Breadth" value={breadth} onChange={setBreadth} levels={BREADTH_LEVELS} max={maxScopeLevel} />
              <LevelSelect id="depth" label="Depth" value={depth} onChange={setDepth} levels={DEPTH_LEVELS} max={maxScopeLevel} />
            </div>
            <p className="-mt-2 text-xs leading-relaxed text-muted-foreground">
              Breadth: how much code the feature must change. Depth: how far down the code&apos;s layers it must reach. Both are measured in code.
            </p>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-2">
                <Label htmlFor="task-count">Tasks</Label>
                <Input id="task-count" type="number" inputMode="numeric" min={1} max={max} value={count} className="h-9 w-full font-mono"
                  aria-describedby="task-count-help" onChange={(e) => setCount(Math.max(1, Math.min(max, Number(e.target.value) || 1)))} />
              </div>
              <ChoiceSelect id="escalate" label="Escalation" value={escalate} onChange={setEscalate}
                choices={Array.from({ length: maxEscalations + 1 }, (_, n) => ({ value: n, label: escalationText(n) }))} />
            </div>
            <p id="task-count-help" className="-mt-2 text-xs leading-relaxed text-muted-foreground">
              1 to {maxPerRun} tasks{estimate}. Escalation sends a task the target model always solves back to the explorer for a harder version, one more build per round.
            </p>
            <div className="space-y-2">
              <RunOptionsDialog info={info} value={more} onChange={setMore} maxSolverRuns={maxSolverRuns} />
              <p className="text-xs leading-relaxed text-muted-foreground">
                {changed.length ? <span className="font-mono text-[11.5px] text-foreground/80">{changed.join(" · ")}</span>
                  : "Ambition, a model per step, solvers, target model and checks: all at the pipeline's defaults."}
              </p>
            </div>
            <div className="space-y-2">
              <div className="flex items-baseline justify-between text-sm">
                <span className="font-medium">Today&apos;s limit</span>
                <span className="font-mono text-xs text-muted-foreground">{limits ? `${left} / ${limits.limit} left` : "…"}</span>
              </div>
              <Progress value={limits ? (100 * left) / limits.limit : 0} aria-label="Tasks left today" />
            </div>
            <Button size="lg" className="h-10 w-full" onClick={start} disabled={!state || busy || left < count}>
              {busy ? <><LoaderCircle className="animate-spin" data-icon="inline-start" />Run in progress</> : <><Hammer data-icon="inline-start" />Forge {count} task{count > 1 ? "s" : ""}</>}
            </Button>
            {error && (
              <Alert variant="destructive">
                <CircleAlert />
                <AlertDescription>{error}</AlertDescription>
              </Alert>
            )}
            <ul className="space-y-2.5 border-t pt-4 text-xs leading-relaxed text-muted-foreground">
              <li className="flex gap-2"><Clock className="mt-0.5 size-3.5 shrink-0" />One run at a time. If one is going, you watch it instead.</li>
              <li className="flex gap-2"><SquareTerminal className="mt-0.5 size-3.5 shrink-0" /><span>Same command as the README: <code className="font-mono text-[11px] text-foreground/80">docker run … hindsight-forge run</code></span></li>
            </ul>
          </CardContent>
        </Card>

        <div className="min-w-0 overflow-hidden rounded-lg border bg-terminal">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 border-b px-4 py-3">
            <span className="flex items-center gap-2 text-sm font-medium">
              <span className={cn("size-2 rounded-full", status.dot)} aria-hidden="true" />{status.text}
            </span>
            <span className="font-mono text-[13px] text-muted-foreground">{state?.runId ?? "waiting for a run"}</span>
            <span className="ml-auto font-mono text-[13px] tabular-nums text-muted-foreground">
              <span className="text-faint">elapsed</span> {state ? elapsed(state, now) : "–"}
            </span>
          </div>
          <div className="flex flex-wrap gap-x-5 gap-y-1 border-b px-4 py-2 font-mono text-[11.5px]">
            <KV k="repo" v={state?.target ? `${state.target} ${state.baseRef ?? ""}` : `${shownTarget?.name ?? "click"} ${shownTarget?.ref ?? ""}`} />
            <KV k="commit" v={state?.baseCommit?.slice(0, 12) ?? "pinned at the start"} />
            <KV k="goal" v={`${goal} task${goal > 1 ? "s" : ""}`} />
            <KV k="scope" v={`breadth ${options?.breadth ?? breadth} · depth ${options?.depth ?? depth}`} />
            <KV k="escalation" v={escalationText(shownEscalate)} />
            <KV k="models" v={`explorer ${modelName(stepModel(shownMore, info, "explorer"))} · solvers ${solversOf(shownMore, info).map(modelName).join(" + ")} ×${shownMore.solverRuns}`} />
            {shownMore.skip.length > 0 && <KV k="checks off" v={skippedText(shownMore.skip)} />}
          </div>

          {view === "terminal" ? (
            <pre className="max-h-[640px] overflow-auto p-4 font-mono text-[12px] leading-relaxed text-foreground/85">
              {state?.raw.length ? state.raw.join("\n") : "The run's full log appears here while it runs."}
            </pre>
          ) : (
            <>
              <div className="grid md:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
                <div className="px-4 py-4">
                  <Label2>Pipeline</Label2>
                  <ol>{(state?.steps ?? []).map((step) => <StepRow key={step.node} step={step} off={offSteps.has(step.node)} />)}</ol>
                </div>
                <div className="space-y-5 border-t px-4 py-4 md:border-t-0 md:border-l">
                  <div>
                    <Label2>Tasks</Label2>
                    <div className="grid grid-cols-3 gap-px overflow-hidden rounded-md border bg-border">
                      {([["accepted", `${tally.accepted?.length ?? 0}/${goal}`, "text-ok"], ["dropped", String(tally.dropped?.length ?? 0), "text-bad"],
                        ["explored", `${tally.explorations ?? 0}/${state?.maxExplorations || count + 2}`, "text-foreground"]] as const).map(([k, v, c]) => (
                        <div key={k} className="bg-terminal px-3 py-2">
                          <div className={cn("font-mono text-lg font-semibold tabular-nums", c)}>{v}</div>
                          <div className="text-[11px] text-muted-foreground">{k}</div>
                        </div>
                      ))}
                    </div>
                  </div>
                  <div>
                    <Label2>Now</Label2>
                    {attempt ? (
                      <div className="space-y-1">
                        <div className="font-mono text-[13px]"><span className="text-faint">attempt {attempt.number}</span> {attempt.slug || "exploring…"}</div>
                        {attempt.title && <div className="text-sm leading-snug">{attempt.title}</div>}
                        {attempt.events.length > 0 && (
                          <div className="font-mono text-[11.5px] leading-relaxed text-muted-foreground">last: {attempt.events[attempt.events.length - 1]}</div>
                        )}
                      </div>
                    ) : (
                      <p className="text-[13px] text-muted-foreground">{busy ? "Setting up: pinning the commit and building the base image." : "Start a run to see it here."}</p>
                    )}
                  </div>
                  <div>
                    <Label2 className="text-ok/80">Accepted</Label2>
                    {tally.accepted?.length ? (
                      <ul className="space-y-1 font-mono text-[13px]">{tally.accepted.map((slug) => <li key={slug}><span className="text-ok">✓</span> {slug}</li>)}</ul>
                    ) : <p className="text-[13px] text-muted-foreground">None yet in this run.</p>}
                  </div>
                  <div>
                    <Label2 className="text-bad/80">Dropped</Label2>
                    {tally.dropped?.length ? (
                      <ul className="space-y-1.5 text-[13px] leading-snug">
                        {tally.dropped.map((d) => (
                          <li key={d.attempt}><span className="font-mono text-bad">✗ {d.slug || `attempt ${d.attempt}`}</span> <span className="text-muted-foreground">{d.reason}</span></li>
                        ))}
                      </ul>
                    ) : <p className="text-[13px] text-muted-foreground">None.</p>}
                  </div>
                </div>
              </div>
              <div className="border-t px-4 py-4">
                <Label2>Log</Label2>
                <div className="space-y-1 font-mono text-[12px] leading-relaxed" aria-live="polite">
                  {state?.log.length ? state.log.slice(-12).map((line, i) => (
                    <div key={i} className={cn("text-foreground/85", line.level === "WARNING" && "text-warn", ["ERROR", "CRITICAL"].includes(line.level) && "text-bad")}>
                      <span className="mr-2 text-faint">{new Date(line.time * 1000).toLocaleTimeString([], { hour12: false })}</span>{line.message}
                    </div>
                  )) : <div className="text-muted-foreground">The pipeline&apos;s step messages appear here.</div>}
                  {state?.status === "failed" && state.error && <div className="text-bad">{state.error}</div>}
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </Section>
  );
}
