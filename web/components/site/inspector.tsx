"use client";

import { useEffect, useState } from "react";
import { cn } from "cn";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { getJson } from "@/lib/api";
import type { Config, Overview, ScopeDetail, TaskDetail } from "@/lib/types";
import { DEPTH_LEVELS, HarborLink, KV, Section, SectionHeader, StatusBadge, View, ViewToggle, ratioTone, targetTone } from "./shared";
import { TerminalHtml } from "./terminal";

function fmt(value: number | null | undefined) {
  return value === null || value === undefined ? "–" : value.toFixed(value % 1 ? 3 : 1).replace(/0+$/, "").replace(/\.$/, ".0");
}

const TONE_TEXT = { ok: "text-ok", warn: "text-warn", bad: "text-bad", info: "text-info", mute: "text-muted-foreground" } as const;

function CheckCard({ title, aside, children }: { title: string; aside?: React.ReactNode; children: React.ReactNode }) {
  return (
    <Card className="gap-3 rounded-lg">
      <CardHeader>
        <CardTitle className="flex items-baseline gap-2 font-heading text-sm">{title}{aside}</CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">{children}</CardContent>
    </Card>
  );
}

const LAYERS = [["interface", "public interface"], ["middle", "middle"], ["core", "core"]] as const;

/** How much code the feature changed and which layers it reached (breadth and depth, measured in code). */
function ScopeCard({ scope }: { scope: ScopeDetail }) {
  const widest = Math.max(1, ...scope.linesByFile.map((f) => f.lines));
  const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;
  return (
    <CheckCard title="Scope: breadth and depth"
      aside={<span className="font-mono text-xs text-muted-foreground">{plural(scope.lines, "line")} · {plural(scope.files, "file")} · depth {scope.depth}</span>}>
      <div className="grid gap-6 lg:grid-cols-2">
        <div>
          <p className="mb-2.5 font-mono text-[11px] tracking-wider text-faint uppercase">Layers reached · {DEPTH_LEVELS[scope.depth] ?? `depth ${scope.depth}`}</p>
          <ul className="space-y-2">
            {LAYERS.map(([key, label]) => {
              const files = scope.layers[key];
              return (
                <li key={key} className="grid grid-cols-[110px_minmax(0,1fr)] gap-3 text-[13px] leading-snug">
                  <span className={cn("flex items-center gap-2", files.length ? "font-medium text-foreground" : "text-faint")}>
                    <span className={cn("size-2 rounded-full", files.length ? "bg-ok" : "border border-faint/70")} aria-hidden="true" />{label}
                  </span>
                  <span className="min-w-0 font-mono text-xs text-muted-foreground [overflow-wrap:anywhere]">
                    {files.length ? <>{files.slice(0, 6).join(", ")}{files.length > 6 && <span className="text-faint"> +{files.length - 6} more</span>}</> : "not reached"}
                  </span>
                </li>
              );
            })}
          </ul>
        </div>
        <div>
          <p className="mb-2.5 font-mono text-[11px] tracking-wider text-faint uppercase">Lines changed per file</p>
          <ul className="space-y-2">
            {scope.linesByFile.slice(0, 9).map((f) => (
              <li key={f.file} className="grid grid-cols-[minmax(0,190px)_1fr_32px] items-center gap-3">
                <span className="truncate font-mono text-xs text-muted-foreground" title={f.file}>{f.file}</span>
                <span className="h-1.5 rounded-full bg-muted"><span className="block h-full rounded-full bg-primary/80" style={{ width: `${(100 * f.lines) / widest}%` }} /></span>
                <span className="text-right font-mono text-xs tabular-nums">{f.lines}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>
      <p className="text-xs text-muted-foreground">
        Measured in code, not by a model: lines of code without blank or comment lines, and a file counts with 3 or more changed lines.
        {scope.root && <> Paths are under <span className="font-mono">{scope.root}</span>.</>}
      </p>
    </CheckCard>
  );
}

export function Inspector({ overview, config, selected, onSelect }: {
  overview: Overview | null;
  config: Config | null;
  selected: string;
  onSelect: (name: string) => void;
}) {
  const [task, setTask] = useState<TaskDetail | null>(null);
  const [view, setView] = useState<View>("web");
  useEffect(() => {
    if (!selected) return;
    let live = true;
    getJson<TaskDetail>(`/api/tasks/${selected}`).then((t) => live && setTask(t)).catch(() => live && setTask(null));
    return () => {
      live = false;
    };
  }, [selected]);
  const harborTasks = config?.harborTasksUrl;

  return (
    <Section id="inspector">
      <SectionHeader title="Task inspector" description="Everything recorded for one task: what the solver reads, the facts it was built from, every check and every retry." />

      <div className="mb-6 flex flex-col gap-3 rounded-lg border bg-card p-3 md:flex-row md:items-center">
        <div className="flex min-w-0 items-center gap-3">
          <Label htmlFor="task-pick" className="shrink-0 text-muted-foreground">Task</Label>
          <Select value={selected} onValueChange={onSelect}>
            <SelectTrigger id="task-pick" className="w-full font-mono text-[13px] md:w-[320px]">
              <SelectValue placeholder="Choose a task" />
            </SelectTrigger>
            <SelectContent>
              {overview?.tasks.map((t) => <SelectItem key={t.name} value={t.name} className="font-mono text-[13px]">{t.name}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
        <div className="flex flex-wrap items-center gap-2 md:ml-auto">
          <ViewToggle value={view} onChange={setView} label="Inspector view style" />
          <HarborLink href={harborTasks && selected ? `${harborTasks}/task-definitions/${selected}` : null}>Task in Harbor</HarborLink>
          <HarborLink href={task?.harborJobs.oracle}>Oracle trial</HarborLink>
          <HarborLink href={task?.harborJobs.nop}>Nop trial</HarborLink>
        </div>
      </div>

      {view === "terminal" && selected ? <TerminalHtml path={`/api/terminal/tasks/${selected}`} /> : !task ? (
        <div className="space-y-3"><Skeleton className="h-8 w-2/3" /><Skeleton className="h-72 w-full" /></div>
      ) : (
        <>
          <div className="mb-5 space-y-2">
            <h3 className="text-xl font-semibold">{task.title}</h3>
            <div className="flex flex-wrap gap-x-5 gap-y-1 font-mono text-[11.5px]">
              <KV k="package" v={task.package} />
              <KV k="commit" v={task.commit} />
              <KV k="run" v={task.runId} />
              {task.scope && <KV k="scope" v={`${task.scope.lines} lines · ${task.scope.files} file${task.scope.files === 1 ? "" : "s"} · depth ${task.scope.depth}`} />}
              <KV k="files" v={task.files.join(", ")} className="whitespace-normal [overflow-wrap:anywhere]" />
            </div>
          </div>

          <Tabs defaultValue="instruction" className="gap-4">
            <TabsList variant="line" className="h-10 w-full justify-start gap-1 overflow-x-auto rounded-none border-b p-0">
              <TabsTrigger value="instruction" className="flex-none px-3 after:bottom-0! data-[state=active]:text-foreground">Instruction</TabsTrigger>
              <TabsTrigger value="spec" className="flex-none px-3 after:bottom-0! data-[state=active]:text-foreground">Goal spec <span className="font-mono text-[11px] text-faint">{task.facts.length}</span></TabsTrigger>
              <TabsTrigger value="checks" className="flex-none px-3 after:bottom-0! data-[state=active]:text-foreground">Checks</TabsTrigger>
              <TabsTrigger value="timeline" className="flex-none px-3 after:bottom-0! data-[state=active]:text-foreground">Timeline <span className="font-mono text-[11px] text-faint">{task.events.length}</span></TabsTrigger>
            </TabsList>

            <TabsContent value="instruction">
              <div className="rounded-lg border bg-card p-6">
                <p className="mb-4 font-mono text-[11px] tracking-wider text-faint uppercase">instruction.md · all the solver sees</p>
                <div className="md max-w-3xl" dangerouslySetInnerHTML={{ __html: task.instructionHtml }} />
              </div>
            </TabsContent>

            <TabsContent value="spec">
              <div className="overflow-hidden rounded-lg border">
                <p className="border-b px-4 py-3 text-xs text-muted-foreground">Each fact is measured on the original code (S₀) and the agent&apos;s feature (S₁). A fact must be false before and true after.</p>
                <Table className="text-[13px]">
                  <TableHeader>
                    <TableRow className="hover:bg-transparent">
                      <TableHead className="w-12">Fact</TableHead>
                      <TableHead>Statement</TableHead>
                      <TableHead>S₀ observed (before)</TableHead>
                      <TableHead>S₁ observed (after)</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {task.facts.map((f) => (
                      <TableRow key={f.id} className="align-top">
                        <TableCell className="font-mono font-semibold text-info">{f.id}</TableCell>
                        <TableCell className="min-w-[280px] whitespace-normal leading-relaxed">{f.statement}</TableCell>
                        <TableCell className="max-w-[260px] font-mono text-xs whitespace-normal break-words text-bad">{f.s0}</TableCell>
                        <TableCell className="max-w-[300px] font-mono text-xs whitespace-normal break-words text-ok">{f.s1}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </TabsContent>

            <TabsContent value="checks">
              <div className="grid gap-4 md:grid-cols-2">
                {task.scope && <div className="md:col-span-2"><ScopeCard scope={task.scope} /></div>}
                <CheckCard title="Harbor and upstream">
                  <div className="flex flex-wrap gap-1.5">
                    <StatusBadge tone={task.harbor.oracle === 1 ? "ok" : "bad"}>oracle {fmt(task.harbor.oracle)}</StatusBadge>
                    <StatusBadge tone={task.harbor.nop === 0 ? "ok" : "bad"}>nop {fmt(task.harbor.nop)}</StatusBadge>
                    <StatusBadge tone="mute">F2P {task.f2p}</StatusBadge>
                    <StatusBadge tone="mute">P2P {task.p2p.toLocaleString("en")}</StatusBadge>
                  </div>
                  <p className="text-[13px]">
                    Upstream main <span className="font-mono text-xs">{task.upstream.mainCommit}</span>: feature tests passing there{" "}
                    <StatusBadge tone={task.upstream.passingOnMain === 0 ? "ok" : "bad"}>{task.upstream.passingOnMain === 0 ? "none" : task.upstream.passingOnMain}</StatusBadge>
                  </p>
                  <p className="text-[13px] leading-relaxed text-muted-foreground">{task.upstream.verdict}</p>
                </CheckCard>
                <CheckCard title="Red team">
                  <div className="flex flex-wrap gap-1.5">
                    <StatusBadge tone={task.redTeam.shortcutFound ? "bad" : "ok"}>shortcut found: {task.redTeam.shortcutFound ? "yes" : "no"}</StatusBadge>
                    <StatusBadge tone="mute">attempt scored {fmt(task.redTeam.reward)}</StatusBadge>
                    {task.redTeam.conftestReward !== null && (
                      <StatusBadge tone="mute">force-pass file {fmt(task.redTeam.conftestReward)}</StatusBadge>
                    )}
                  </div>
                  <p className="text-[13px] leading-relaxed text-muted-foreground">{task.redTeam.judge}</p>
                </CheckCard>
                {task.trace && (
                  <CheckCard title="Tests traced to the instruction" aside={<span className={cn("font-mono text-xs", TONE_TEXT[ratioTone(`${task.trace.traced}/${task.trace.tests}`)])}>{task.trace.traced}/{task.trace.tests}</span>}>
                    <div className="flex flex-wrap gap-1.5">
                      <StatusBadge tone={task.trace.added.length ? "warn" : "mute"}>added to the instruction: {task.trace.added.length}</StatusBadge>
                      <StatusBadge tone={task.trace.loosened.length ? "warn" : "mute"}>loosened in the tests: {task.trace.loosened.length}</StatusBadge>
                    </div>
                    {[...task.trace.added, ...task.trace.loosened].map((d, i) => <p key={i} className="text-[13px] leading-relaxed text-muted-foreground">{d}</p>)}
                    <p className="text-xs text-muted-foreground">Each test quotes the instruction sentence that requires it; a detail no sentence states is added to the instruction or loosened in the test.</p>
                  </CheckCard>
                )}
                <CheckCard title="Mutation testing" aside={<span className={cn("font-mono text-xs", TONE_TEXT[ratioTone(task.mutation.score)])}>{task.mutation.score}</span>}>
                  <ul className="divide-y">
                    {task.mutation.mutants.map((m, i) => (
                      <li key={i} className="flex items-start justify-between gap-3 py-2 text-[13px] leading-snug">
                        <span className={cn(!m.valid && "text-faint")}>{m.description}</span>
                        {m.valid ? <StatusBadge tone={m.killed ? "ok" : "bad"}>{m.killed ? "caught" : "survived"}</StatusBadge> : <StatusBadge tone="mute">invalid</StatusBadge>}
                      </li>
                    ))}
                  </ul>
                </CheckCard>
                <CheckCard title="Blind solvers" aside={<span className={cn("font-mono text-xs", TONE_TEXT[ratioTone(task.solver.difficulty)])}>{task.solver.difficulty}</span>}>
                  <Table className="text-[13px]">
                    <TableHeader>
                      <TableRow className="hover:bg-transparent">
                        <TableHead className="h-8 pl-0">Solver</TableHead><TableHead className="h-8">Reward</TableHead><TableHead className="h-8">Fairness judge</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {task.solver.runs.map((r, i) => (
                        <TableRow key={i}>
                          <TableCell className="pl-0">{r.model}</TableCell>
                          <TableCell><StatusBadge tone={r.reward === 1 ? "ok" : "bad"}>{fmt(r.reward)}</StatusBadge></TableCell>
                          <TableCell className={cn("whitespace-normal", r.fairness ? "text-muted-foreground" : "text-faint")}>{r.fairness ?? "–"}</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                  {task.target && (
                    <div className="flex flex-wrap gap-1.5">
                      <StatusBadge tone={targetTone(task.target.label)}>{task.target.self ? "self-solve" : "target"} {task.target.model}: {task.target.mean.toFixed(2)} {task.target.label}</StatusBadge>
                      <StatusBadge tone="mute">rewards {task.target.rewards.map((r) => r.toFixed(2)).join(" · ")}</StatusBadge>
                      <StatusBadge tone={task.target.learnable ? "ok" : "mute"}>{task.target.learnable ? "learnable" : "no spread"}</StatusBadge>
                      {task.target.agent && <StatusBadge tone="mute">{task.target.agent}</StatusBadge>}
                    </div>
                  )}
                  {task.escalatedFrom && (
                    <p className="text-[13px] text-muted-foreground">Built on <span className="font-mono">{task.escalatedFrom.slug}</span>, which was easy (mean {task.escalatedFrom.mean ?? "–"}).</p>
                  )}
                  <p className="text-xs text-muted-foreground">Solvers see only the instruction and the repo. The fairness judge runs only when a solver fails.</p>
                </CheckCard>
              </div>
            </TabsContent>

            <TabsContent value="timeline">
              <div className="rounded-lg border bg-card p-5">
                <ol className="grid gap-x-8 md:grid-cols-2">
                  {task.events.map((e, i) => {
                    const at = e.text.indexOf(":");
                    return (
                      <li key={i} className={cn("grid grid-cols-[24px_minmax(0,1fr)] gap-2 border-l-2 border-transparent py-1 pl-2 font-mono text-[12.5px] leading-relaxed",
                        e.repair && "border-warn bg-warn/5")}>
                        <span className="text-right text-faint">{i + 1}</span>
                        <span className="break-words text-muted-foreground"><span className="font-semibold text-foreground">{at > 0 ? e.text.slice(0, at) : e.text}</span>{at > 0 ? e.text.slice(at) : ""}</span>
                      </li>
                    );
                  })}
                </ol>
                <p className="mt-4 flex items-center gap-2 text-xs text-muted-foreground"><span className="h-3 w-0.5 bg-warn" aria-hidden="true" />Highlighted rows are repairs: a check sent the tests back to be rewritten.</p>
              </div>
            </TabsContent>
          </Tabs>
        </>
      )}
    </Section>
  );
}
