"use client";

import { useState } from "react";
import { ArrowUpRight, ScanSearch } from "lucide-react";
import { cn } from "cn";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import type { Config, Overview } from "@/lib/types";
import { DEPTH_LEVELS, HarborLink, KV, Section, SectionHeader, StatusBadge, Tone, View, ViewToggle, ratioTone, targetTone } from "./shared";
import { TerminalHtml } from "./terminal";

const KIND_TONE: Record<string, Tone> = { setup: "bad", dropped: "bad", spec: "info" };
const VARIATION_ROWS = 12;

export function Library({ overview, config, selected, onInspect, refresh }: {
  overview: Overview | null;
  config: Config | null;
  selected: string;
  onInspect: (name: string) => void;
  refresh: number;
}) {
  const [view, setView] = useState<View>("web");
  const harborTasks = config?.harborTasksUrl;
  const t = overview?.tiles;
  const widest = Math.max(1, ...(overview?.variation.map((v) => v.count) ?? [1]));

  return (
    <Section id="library">
      <SectionHeader title="Task library"
        description={<>Every accepted task and every check it passed. The same overview as <code className="font-mono text-[13px] text-foreground/85">hindsight-forge dashboard</code>.</>}>
        <ViewToggle value={view} onChange={setView} label="Library view style" />
      </SectionHeader>

      {view === "terminal" ? <TerminalHtml path="/api/terminal/overview" refresh={refresh} /> : !overview || !t ? (
        <div className="space-y-4"><Skeleton className="h-24 w-full" /><Skeleton className="h-96 w-full" /></div>
      ) : (
        <div className="space-y-6">
          <div className="flex flex-wrap gap-x-5 gap-y-1 font-mono text-[11.5px]">
            <KV k="repo" v={overview.meta.repo} />
            <KV k="commit" v={overview.meta.commit} />
            <KV k="harbor" v={overview.meta.harbor} />
            <KV k="pipeline" v={overview.meta.pipeline} />
            <KV k="solvers" v={overview.meta.solvers.join(" + ")} />
            <KV k="solver runs" v={overview.meta.solverRuns} />
          </div>

          <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-lg border bg-border md:grid-cols-4 lg:grid-cols-7">
            {([
              [String(t.tasks), "tasks accepted", `${t.runs} runs`, ""],
              [String(t.files), "source files", "touched by features", ""],
              [String(t.f2p), "feature tests", "fail → pass", ""],
              [t.p2p.toLocaleString("en"), "regression tests", "must keep passing", ""],
              [`${t.killed}/${t.mutants}`, "mutants caught", "broken code caught", t.killed === t.mutants ? "text-ok" : "text-warn"],
              [`${t.harborOk}/${t.tasks}`, "Harbor matrix", "oracle 1.0 · nop 0.0", t.harborOk === t.tasks ? "text-ok" : "text-warn"],
              [t.selfSolve == null ? "–" : t.selfSolve.toFixed(2), "self-solve", `mean blind reward · learnable ${t.learnable}/${t.measured}`,
                t.selfSolve == null ? "" : t.selfSolve >= 0.95 ? "text-warn" : "text-ok"],
            ] as const).map(([value, label, sub, tone]) => (
              <div key={label} className="bg-background px-4 py-3.5">
                <dt className="text-xs text-muted-foreground">{label}</dt>
                <dd className={cn("mt-1 font-mono text-2xl font-semibold tabular-nums", tone)}>{value}</dd>
                <dd className="text-[11px] text-faint">{sub}</dd>
              </div>
            ))}
          </dl>

          <div className="overflow-hidden rounded-lg border">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b px-4 py-3">
              <h3 className="text-sm font-semibold">Validation matrix <span className="font-sans font-normal text-muted-foreground">· {overview.tasks.length} tasks</span></h3>
              <div className="flex flex-wrap gap-2">
                <HarborLink href={harborTasks} size="xs">Tasks in Harbor</HarborLink>
                <HarborLink href={config?.harborJobsUrl} size="xs">Trials in Harbor</HarborLink>
              </div>
            </div>
            <Table className="text-[13px]">
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead className="w-8 text-faint">#</TableHead>
                  <TableHead>Task</TableHead>
                  <TableHead className="text-right" title="Lines and files of code the feature changed, and the deepest code layer it reached (0-3)">Scope</TableHead>
                  <TableHead className="text-right">F2P</TableHead>
                  <TableHead>Oracle</TableHead>
                  <TableHead>Nop</TableHead>
                  <TableHead>Upstream</TableHead>
                  <TableHead>Mutants</TableHead>
                  <TableHead>Red team</TableHead>
                  {overview.meta.solvers.map((s) => <TableHead key={s}>{s}</TableHead>)}
                  <TableHead title="The target model's mean blind reward and difficulty">Target</TableHead>
                  <TableHead>Retries</TableHead>
                  <TableHead><span className="sr-only">Actions</span></TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {overview.tasks.map((row) => (
                  <TableRow key={row.name} data-state={row.name === selected ? "selected" : undefined}>
                    <TableCell className="font-mono text-faint">{row.n}</TableCell>
                    <TableCell className="max-w-[230px]">
                      <div className="font-mono text-[12.5px] font-medium">{row.slug}</div>
                      <div className="truncate text-xs text-muted-foreground" title={row.title}>{row.title}</div>
                      <div className="truncate font-mono text-[11px] text-faint" title={row.files.join(", ")}>{row.files.join(", ")}</div>
                    </TableCell>
                    <TableCell className="text-right font-mono whitespace-nowrap tabular-nums">
                      {row.scope ? (
                        <span title={`${row.scope.lines} lines in ${row.scope.files} file${row.scope.files === 1 ? "" : "s"}; depth ${row.scope.depth}: ${DEPTH_LEVELS[row.scope.depth] ?? ""}`}>
                          <span className="block">{row.scope.lines} <span className="text-faint">lines</span></span>
                          <span className="block text-[11px] text-muted-foreground">{row.scope.files} file{row.scope.files === 1 ? "" : "s"} · d{row.scope.depth}</span>
                        </span>
                      ) : "–"}
                    </TableCell>
                    <TableCell className="text-right font-mono tabular-nums">{row.f2p}</TableCell>
                    <TableCell><StatusBadge tone={row.oracle === 1 ? "ok" : "bad"}>{row.oracle?.toFixed(1) ?? "–"}</StatusBadge></TableCell>
                    <TableCell><StatusBadge tone={row.nop === 0 ? "ok" : "bad"}>{row.nop?.toFixed(1) ?? "–"}</StatusBadge></TableCell>
                    <TableCell><StatusBadge tone={row.upstreamNew ? "ok" : "bad"}>{row.upstreamNew ? "new" : "exists"}</StatusBadge></TableCell>
                    <TableCell><StatusBadge tone={ratioTone(row.mutants)}>{row.mutants || "–"}</StatusBadge></TableCell>
                    <TableCell><StatusBadge tone={row.redTeam === "held" ? "ok" : row.redTeam ? "bad" : "mute"}>{row.redTeam ?? "–"}</StatusBadge></TableCell>
                    {row.solvers.map((s, i) => <TableCell key={i}><StatusBadge tone={ratioTone(s)}>{s || "–"}</StatusBadge></TableCell>)}
                    <TableCell>
                      <StatusBadge tone={targetTone(row.target?.label)}>
                        {row.target ? `${row.target.mean.toFixed(2)} ${row.target.label}` : "–"}
                      </StatusBadge>
                    </TableCell>
                    <TableCell><StatusBadge tone={row.retries ? "warn" : "mute"}>{row.retries}</StatusBadge></TableCell>
                    <TableCell>
                      <div className="flex justify-end gap-1.5">
                        <Tooltip>
                          <TooltipTrigger asChild>
                            <Button variant="outline" size="xs" onClick={() => onInspect(row.name)} aria-label={`Inspect ${row.slug}`}>
                              <ScanSearch /><span className="hidden 2xl:inline">Inspect</span>
                            </Button>
                          </TooltipTrigger>
                          <TooltipContent>Inspect</TooltipContent>
                        </Tooltip>
                        <Tooltip>
                          <TooltipTrigger asChild>
                            <Button variant="ghost" size="icon-xs" asChild={!!harborTasks} disabled={!harborTasks}>
                              {harborTasks ? (
                                <a href={`${harborTasks}/task-definitions/${row.name}`} target="_blank" rel="noopener noreferrer" aria-label={`Open ${row.slug} in Harbor (new tab)`}>
                                  <ArrowUpRight />
                                </a>
                              ) : <ArrowUpRight />}
                            </Button>
                          </TooltipTrigger>
                          <TooltipContent>Open in Harbor</TooltipContent>
                        </Tooltip>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
            <p className="border-t px-4 py-2.5 text-xs text-muted-foreground">Solver –: every attempt was cut short by API usage limits, so none counts as a result; Target shows the task measured again.</p>
          </div>

          <div className="grid gap-5 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
            <div className="rounded-lg border p-5">
              <h3 className="text-sm font-semibold">Variation <span className="font-sans font-normal text-muted-foreground">· features per file</span></h3>
              <ul className="mt-4 space-y-2.5">
                {overview.variation.slice(0, VARIATION_ROWS).map((v) => (
                  <li key={v.file} className="grid grid-cols-[minmax(0,150px)_1fr_20px] items-center gap-3">
                    <span className="truncate font-mono text-xs text-muted-foreground" title={v.file}>{v.file}</span>
                    <span className="h-1.5 rounded-full bg-muted"><span className="block h-full rounded-full bg-primary/80" style={{ width: `${(100 * v.count) / widest}%` }} /></span>
                    <span className="text-right font-mono text-xs tabular-nums">{v.count}</span>
                  </li>
                ))}
              </ul>
              {overview.variation.length > VARIATION_ROWS && (
                <p className="mt-3 text-xs text-muted-foreground">
                  and {overview.variation.length - VARIATION_ROWS} more files with {overview.variation.slice(VARIATION_ROWS).every((v) => v.count === 1) ? "one feature each" : "fewer features"}
                </p>
              )}
              <p className="mt-4 text-xs text-muted-foreground">{overview.variation.length} source files and {overview.interfaces} distinct public interfaces across {t.tasks} tasks.</p>
            </div>
            <div className="rounded-lg border p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-semibold">Failure cases <span className="font-sans font-normal text-muted-foreground">· caught and fixed by the pipeline</span></h3>
                <div className="flex flex-wrap gap-1.5">
                  {overview.failureSummary.map((f) => <StatusBadge key={f.kind} tone={KIND_TONE[f.kind] ?? "warn"}>{f.count} {f.kind}</StatusBadge>)}
                </div>
              </div>
              <ul className="mt-3 divide-y">
                {overview.failures.map((f, i) => (
                  <li key={i} className="grid grid-cols-[72px_minmax(0,1fr)] gap-3 py-2.5 text-[13px] leading-snug">
                    <span><StatusBadge tone={KIND_TONE[f.kind] ?? "warn"}>{f.kind}</StatusBadge></span>
                    <span className="min-w-0 [overflow-wrap:anywhere]"><span className="font-mono text-xs text-foreground">{f.who}</span> <span className="text-muted-foreground">{f.what}</span></span>
                  </li>
                ))}
                {!overview.failures.length && <li className="py-2.5 text-sm text-muted-foreground">No failures recorded.</li>}
              </ul>
            </div>
          </div>
        </div>
      )}
    </Section>
  );
}
