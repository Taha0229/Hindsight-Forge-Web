"use client";

import { RotateCcw, SlidersHorizontal } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import type { RunChoices, RunOptionsInfo } from "@/lib/types";

/** The choices made in the dialog; scope, task count and escalation sit on the Forge card. */
export type MoreChoices = Pick<RunChoices, "ambition" | "models" | "solvers" | "solverRuns" | "solverAgent" | "targetModel" | "skip">;

/** Used until /api/config answers (and with an API older than these options). */
export const FALLBACK_OPTIONS: RunOptionsInfo = {
  steps: [], models: ["haiku", "sonnet", "opus"], ambitions: ["standard", "hard"], agents: ["claude-code", "deep"],
  checks: ["trace", "mutation", "red_team", "solver"],
  defaults: { model: "sonnet", solvers: ["sonnet", "haiku"], solverRuns: 2, solverAgent: "claude-code", ambition: "hard", targetModel: "" },
};

const DEFAULT = "default"; // a Select item cannot have an empty value
const CHECKS: Record<string, { name: string; short: string; step: string }> = {
  trace: { name: "Trace each test to the instruction", short: "trace", step: "11" },
  mutation: { name: "Mutation testing", short: "mutation", step: "15" },
  red_team: { name: "Red team", short: "red team", step: "16" },
  solver: { name: "Solver check", short: "solver check", step: "17" },
};
/** The pipeline step each optional check is, to mark it off in the live view. */
export const CHECK_NODES: Record<string, string> = { trace: "trace_tests", mutation: "mutation_testing", red_team: "red_team", solver: "solver_check" };
const AMBITION_TEXT: Record<string, string> = {
  standard: "20 to 100 lines, one or two files",
  hard: "80 to 250 lines over two to four files, tied into existing behaviour",
};
const AGENT_TEXT: Record<string, string> = { "claude-code": "Claude Code in Harbor", deep: "the pipeline's own agent" };

export const modelName = (alias: string) => (alias ? alias[0].toUpperCase() + alias.slice(1) : alias);
const sameSet = (a: string[], b: string[]) => a.length === b.length && a.every((x) => b.includes(x));

export function defaultMore(info: RunOptionsInfo): MoreChoices {
  return { ambition: "", models: {}, solvers: null, solverRuns: info.defaults.solverRuns, solverAgent: "", targetModel: "", skip: [] };
}

/** The choices a run was started with, filled in with the defaults. */
export function moreFrom(options: Partial<RunChoices>, info: RunOptionsInfo): MoreChoices {
  const base = defaultMore(info);
  return {
    ambition: options.ambition ?? base.ambition, models: options.models ?? base.models, solvers: options.solvers ?? base.solvers,
    solverRuns: options.solverRuns ?? base.solverRuns, solverAgent: options.solverAgent ?? base.solverAgent,
    targetModel: options.targetModel ?? base.targetModel, skip: options.skip ?? base.skip,
  };
}

/** The model a step runs on with these choices. */
export const stepModel = (more: MoreChoices, info: RunOptionsInfo, step: string) =>
  more.models[step] || more.models.all || info.defaults.model;

/** The solvers with these choices; the target model always joins them. */
export function solversOf(more: MoreChoices, info: RunOptionsInfo): string[] {
  const target = more.targetModel || info.defaults.targetModel || stepModel(more, info, "explorer");
  const solvers = more.solvers ?? info.defaults.solvers;
  return solvers.includes(target) ? solvers : [...solvers, target];
}

export const skippedText = (skip: string[]) => skip.map((c) => CHECKS[c]?.short ?? c).join(", ");

/** One short note per choice that differs from the pipeline's default. */
export function changedChoices(more: MoreChoices, info: RunOptionsInfo): string[] {
  const d = info.defaults;
  const notes: string[] = [];
  if (more.ambition && more.ambition !== d.ambition) notes.push(`ambition ${more.ambition}`);
  if (more.models.all) notes.push(`every step ${modelName(more.models.all)}`);
  for (const [step, model] of Object.entries(more.models)) if (step !== "all") notes.push(`${step} ${modelName(model)}`);
  if (more.solvers && !sameSet(more.solvers, d.solvers)) notes.push(`solvers ${more.solvers.map(modelName).join(" + ")}`);
  if (more.solverRuns !== d.solverRuns) notes.push(`${more.solverRuns} solver run${more.solverRuns > 1 ? "s" : ""} each`);
  if (more.solverAgent && more.solverAgent !== d.solverAgent) notes.push(`agent ${more.solverAgent}`);
  if (more.targetModel && more.targetModel !== d.targetModel) notes.push(`target ${modelName(more.targetModel)}`);
  if (more.skip.length) notes.push(`off: ${skippedText(more.skip)}`);
  return notes;
}

function Group({ title, note, children }: { title: string; note?: React.ReactNode; children: React.ReactNode }) {
  return (
    <fieldset className="min-w-0 space-y-3">
      <legend className="mb-3 font-mono text-[11px] font-medium tracking-wider text-faint uppercase">{title}</legend>
      {children}
      {note && <p className="text-xs leading-relaxed text-muted-foreground">{note}</p>}
    </fieldset>
  );
}

function Choice({ id, label, value, onChange, items, className }: {
  id: string; label?: string; value: string; onChange: (v: string) => void; items: [string, React.ReactNode][]; className?: string;
}) {
  return (
    <div className={className ?? "space-y-2"}>
      {label && <Label htmlFor={id}>{label}</Label>}
      <Select value={value} onValueChange={onChange}>
        <SelectTrigger id={id} aria-label={label ? undefined : id} className="h-9 w-full text-[13px]"><SelectValue /></SelectTrigger>
        <SelectContent>
          {items.map(([v, text]) => <SelectItem key={v} value={v} className="text-[13px]">{text}</SelectItem>)}
        </SelectContent>
      </Select>
    </div>
  );
}

const marked = (text: string, isDefault: boolean) => (isDefault ? <>{text} <span className="text-muted-foreground">(default)</span></> : text);

export function RunOptionsDialog({ info, value, onChange, maxSolverRuns }: {
  info: RunOptionsInfo; value: MoreChoices; onChange: (v: MoreChoices) => void; maxSolverRuns: number;
}) {
  const d = info.defaults;
  const set = (patch: Partial<MoreChoices>) => onChange({ ...value, ...patch });
  const solvers = value.solvers ?? d.solvers;
  const changed = changedChoices(value, info);
  const allModel = value.models.all || d.model;

  function setModel(step: string, model: string) {
    const models = { ...value.models };
    if (model === DEFAULT) delete models[step];
    else models[step] = model;
    set({ models });
  }
  function toggleSolver(model: string, on: boolean) {
    const next = info.models.filter((m) => (m === model ? on : solvers.includes(m)));
    if (next.length) set({ solvers: sameSet(next, d.solvers) ? null : next });
  }
  function toggleCheck(check: string, on: boolean) {
    set({ skip: on ? value.skip.filter((c) => c !== check) : info.checks.filter((c) => c === check || value.skip.includes(c)) });
  }
  const modelItems = (defaultText: React.ReactNode): [string, React.ReactNode][] =>
    [[DEFAULT, <span key={DEFAULT} className="text-muted-foreground">{defaultText}</span>], ...info.models.map((m): [string, string] => [m, modelName(m)])];

  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button variant="outline" className="h-9 w-full">
          <SlidersHorizontal data-icon="inline-start" />All options{changed.length ? ` · ${changed.length} changed` : ""}
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[88vh] overflow-y-auto sm:max-w-4xl">
        <DialogHeader>
          <DialogTitle className="font-heading text-base">All options</DialogTitle>
          <DialogDescription>
            Every option of <code className="font-mono text-[12px]">hindsight-forge run</code>. An option left alone keeps the pipeline&apos;s default.
          </DialogDescription>
        </DialogHeader>

        <div className="grid min-w-0 gap-x-10 gap-y-7 md:grid-cols-2">
          <div className="min-w-0 space-y-7">
            <Group title="Explorer" note={<>How big a feature the explorer aims for: {info.ambitions.map((a, i) => <span key={a}>{i > 0 && "; "}<span className="font-mono">{a}</span>, {AMBITION_TEXT[a] ?? a}</span>)}. Breadth and depth on the card set a minimum that is measured in code.</>}>
              <Choice id="ambition" label="Ambition" value={value.ambition || d.ambition}
                onChange={(v) => set({ ambition: v === d.ambition ? "" : v })}
                items={info.ambitions.map((a) => [a, marked(a, a === d.ambition)])} />
            </Group>

            <Group title="A model per step" note={<>Steps that call a model. <span className="font-mono">All steps</span> sets every one; a step set on its own wins.</>}>
              <Choice id="model-all" label="All steps" value={value.models.all || DEFAULT} onChange={(v) => setModel("all", v)}
                items={modelItems(`${modelName(d.model)} (default)`)} />
              <ul className="divide-y rounded-md border">
                {info.steps.map((step) => (
                  <li key={step.name} className="grid grid-cols-[minmax(0,1fr)_132px] items-center gap-3 px-3 py-2 sm:grid-cols-[minmax(0,1fr)_150px]">
                    <div className="min-w-0">
                      <div className="font-mono text-[12.5px]">{step.name}</div>
                      <div className="text-[11.5px] leading-snug text-muted-foreground">{step.about}</div>
                    </div>
                    <Choice id={`model-${step.name}`} className="" value={value.models[step.name] || DEFAULT}
                      onChange={(v) => setModel(step.name, v)} items={modelItems(<>same<span className="max-sm:hidden"> ({modelName(allModel)})</span></>)} />
                  </li>
                ))}
              </ul>
            </Group>
          </div>

          <div className="min-w-0 space-y-7">
            <Group title="Solvers" note={<>Each model attempts every task blind, in a fresh container with the repository at the starting commit. Agent: {info.agents.map((a, i) => <span key={a}>{i > 0 && "; "}<span className="font-mono">{a}</span> is {AGENT_TEXT[a] ?? a}</span>)}.</>}>
              <div className="space-y-2">
                <span className="text-sm font-medium">Models</span>
                <div className="flex flex-wrap gap-x-5 gap-y-2 pt-1">
                  {info.models.map((m) => {
                    const on = solvers.includes(m);
                    return (
                      <label key={m} className="flex items-center gap-2 text-[13px]">
                        <Checkbox checked={on} disabled={on && solvers.length === 1} onCheckedChange={(c) => toggleSolver(m, c === true)} />
                        {modelName(m)}{d.solvers.includes(m) && <span className="text-muted-foreground">(default)</span>}
                      </label>
                    );
                  })}
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <Choice id="solver-runs" label="Runs each" value={String(value.solverRuns)} onChange={(v) => set({ solverRuns: Number(v) })}
                  items={Array.from({ length: maxSolverRuns }, (_, i) => [String(i + 1), marked(String(i + 1), i + 1 === d.solverRuns)])} />
                <Choice id="solver-agent" label="Agent" value={value.solverAgent || d.solverAgent}
                  onChange={(v) => set({ solverAgent: v === d.solverAgent ? "" : v })}
                  items={info.agents.map((a) => [a, marked(a, a === d.solverAgent)])} />
              </div>
            </Group>

            <Group title="Target model" note="Whose difficulty is measured: its scores give each task's label, and a task it always solves is what escalation sends back. It always joins the solvers. By default it is the explorer's own model, so the score is a self-solve score.">
              <Choice id="target-model" value={value.targetModel || DEFAULT} onChange={(v) => set({ targetModel: v === DEFAULT ? "" : v })}
                items={modelItems(d.targetModel ? `${modelName(d.targetModel)} (default)` : "explorer's model (default)")} />
            </Group>

            <Group title="Checks" note={<>A check turned off leaves its column empty in the library; <span className="font-mono">hindsight-forge harden</span> runs it later. Without the solver check, nothing is measured or escalated.</>}>
              <div className="space-y-2.5">
                {info.checks.map((c) => (
                  <label key={c} className="flex items-center gap-2.5 text-[13px]">
                    <Checkbox checked={!value.skip.includes(c)} onCheckedChange={(on) => toggleCheck(c, on === true)} />
                    <span className="w-6 text-right font-mono text-[11px] text-faint">{CHECKS[c]?.step}</span>
                    {CHECKS[c]?.name ?? c}
                  </label>
                ))}
              </div>
            </Group>
          </div>
        </div>

        <DialogFooter>
          <Button variant="ghost" onClick={() => onChange(defaultMore(info))} disabled={!changed.length}>
            <RotateCcw data-icon="inline-start" />Reset to defaults
          </Button>
          <DialogClose asChild><Button>Done</Button></DialogClose>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
