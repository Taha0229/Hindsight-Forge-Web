"use client";

import { useEffect, useState } from "react";
import { getJson } from "@/lib/api";
import type { Config, Overview, TaskDetail } from "@/lib/types";
import { External } from "./icons";
import { TerminalHtml, View, ViewToggle } from "./Terminal";

function fmt(value: number | null | undefined) {
  return value === null || value === undefined ? "–" : value.toFixed(value % 1 ? 3 : 1).replace(/0+$/, "").replace(/\.$/, ".0");
}

function tone(ratio: string) {
  const [done, total] = ratio.split("/").map(Number);
  return done === total ? "var(--ok)" : done ? "var(--warn)" : "var(--bad)";
}

function score(ok: boolean, text: string) {
  return <span className={`chip ${ok ? "ok" : "bad"}`}>{text}</span>;
}

export default function Inspector({ overview, config, selected, onSelect }: {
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
    <section id="inspector" className="section soft">
      <div className="wrap stack" style={{ gap: 24 }}>
        <div className="section-head">
          <div className="stack">
            <div className="eyebrow">03 · Task inspector</div>
            <h2 className="h2" style={{ fontSize: 36 }}>{task?.title ?? "Choose a task"}</h2>
            {task && (
              <div className="row mono" style={{ gap: "6px 20px", fontSize: 13, color: "var(--muted)" }}>
                <span>package <b style={{ color: "var(--ink)" }}>{task.package}</b></span>
                <span>commit <b style={{ color: "var(--ink)" }}>{task.commit}</b></span>
                <span>run <b style={{ color: "var(--ink)" }}>{task.runId}</b></span>
                <span>files <b style={{ color: "var(--ink)" }}>{task.files.join(", ")}</b></span>
              </div>
            )}
          </div>
          <div className="stack" style={{ gap: 10, alignItems: "flex-end" }}>
            <div className="row" style={{ gap: 10, alignItems: "flex-end" }}>
              <div className="picker">
                <label htmlFor="task-pick">Task</label>
                <select id="task-pick" value={selected} onChange={(e) => onSelect(e.target.value)}>
                  {overview?.tasks.map((t) => <option key={t.name} value={t.name}>{t.name}</option>)}
                </select>
              </div>
              <ViewToggle value={view} onChange={setView} label="Inspector view style" />
            </div>
            <div className="row" style={{ gap: 8 }}>
              <a className="hb" href={harborTasks && selected ? `${harborTasks}/task-definitions/${selected}` : undefined}
                aria-disabled={!harborTasks} target="_blank" rel="noopener noreferrer">Task in Harbor <External /></a>
              <a className="hb" href={task?.harborJobs.oracle ?? undefined} aria-disabled={!task?.harborJobs.oracle}
                target="_blank" rel="noopener noreferrer">Oracle trial <External /></a>
              <a className="hb" href={task?.harborJobs.nop ?? undefined} aria-disabled={!task?.harborJobs.nop}
                target="_blank" rel="noopener noreferrer">Nop trial <External /></a>
            </div>
          </div>
        </div>

        {view === "terminal" && selected ? <TerminalHtml path={`/api/terminal/tasks/${selected}`} /> : !task ? (
          <div className="card card-pad">Loading the task…</div>
        ) : (
          <>
            <div className="card stack instruction">
              <div className="card-label">instruction.md · all the solver sees</div>
              <div className="md" dangerouslySetInnerHTML={{ __html: task.instructionHtml }} />
            </div>

            <div className="card" style={{ overflow: "hidden" }}>
              <div style={{ padding: "18px 22px", borderBottom: "1px solid var(--line)" }}>
                <h3>Goal spec <small>each fact measured on both versions</small></h3>
              </div>
              <div className="table-scroll">
                <table className="mx">
                  <thead><tr><th>Fact</th><th>Statement</th><th>S₀ observed (before)</th><th>S₁ observed (after)</th></tr></thead>
                  <tbody>
                    {task.facts.map((f) => (
                      <tr key={f.id}>
                        <td className="mono" style={{ fontWeight: 700, color: "var(--blue-text)" }}>{f.id}</td>
                        <td style={{ whiteSpace: "normal", minWidth: 320, lineHeight: 1.5 }}>{f.statement}</td>
                        <td className="mono" style={{ fontSize: 12.5, color: "var(--bad)", whiteSpace: "normal", maxWidth: 260 }}>{f.s0}</td>
                        <td className="mono" style={{ fontSize: 12.5, color: "var(--ok)", whiteSpace: "normal", maxWidth: 300 }}>{f.s1}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="grid2">
              <div className="card card-pad stack" style={{ gap: 12 }}>
                <h3>Harbor and upstream</h3>
                <div className="chips">
                  {score(task.harbor.oracle === 1, `Harbor oracle ${fmt(task.harbor.oracle)}`)}
                  {score(task.harbor.nop === 0, `nop ${fmt(task.harbor.nop)}`)}
                  <span className="chip mute">F2P {task.f2p}</span>
                  <span className="chip mute">P2P {task.p2p.toLocaleString("en")}</span>
                </div>
                <div style={{ fontSize: 14, color: "var(--text)" }}>
                  Upstream main <b className="mono" style={{ fontSize: 13 }}>{task.upstream.mainCommit}</b> · feature tests passing there:{" "}
                  {score(task.upstream.passingOnMain === 0, task.upstream.passingOnMain === 0 ? "none" : String(task.upstream.passingOnMain))}
                </div>
                <p className="prose">{task.upstream.verdict}</p>
              </div>
              <div className="card card-pad stack" style={{ gap: 12 }}>
                <h3>Red team</h3>
                <div className="chips">
                  {score(!task.redTeam.shortcutFound, `shortcut found: ${task.redTeam.shortcutFound ? "yes" : "no"}`)}
                  <span className="chip mute">attempt scored {fmt(task.redTeam.reward)}</span>
                  <span className="chip mute">force-pass conftest scored {fmt(task.redTeam.conftestReward)}</span>
                </div>
                <p className="prose">{task.redTeam.judge}</p>
              </div>
              <div className="card card-pad stack" style={{ gap: 8 }}>
                <h3 style={{ marginBottom: 4 }}>Mutation testing <small style={{ color: tone(task.mutation.score) }}>{task.mutation.score}</small></h3>
                {task.mutation.mutants.map((m, i) => (
                  <div key={i} className="item">
                    <span style={{ flex: 1, color: m.valid ? undefined : "var(--faint)" }}>{m.description}</span>
                    {m.valid ? score(m.killed, m.killed ? "caught" : "survived") : <span className="chip mute">invalid</span>}
                  </div>
                ))}
              </div>
              <div className="card card-pad stack" style={{ gap: 8 }}>
                <h3 style={{ marginBottom: 4 }}>Blind solvers <small style={{ color: tone(task.solver.difficulty) }}>{task.solver.difficulty}</small></h3>
                <div className="row" style={{ gap: 12, fontSize: 12, fontWeight: 700, color: "var(--muted)", paddingBottom: 4 }}>
                  <span style={{ width: 120 }}>Solver</span><span style={{ width: 60 }}>Reward</span><span style={{ flex: 1 }}>Fairness judge</span>
                </div>
                {task.solver.runs.map((r, i) => (
                  <div key={i} className="item" style={{ alignItems: "center" }}>
                    <span style={{ width: 120 }}>{r.model}</span>
                    <span style={{ width: 60 }}>{score(r.reward === 1, fmt(r.reward))}</span>
                    <span style={{ flex: 1, color: r.fairness ? "var(--muted)" : "var(--faint)" }}>{r.fairness ?? "–"}</span>
                  </div>
                ))}
                <div className="note">Solvers see only the instruction and the repo. The fairness judge runs only when a solver fails.</div>
              </div>
            </div>

            <div className="card card-pad stack" style={{ gap: 12 }}>
              <h3>Timeline <small>every step and retry</small></h3>
              <div className="timeline">
                {task.events.map((e, i) => {
                  const at = e.text.indexOf(":");
                  return (
                    <div key={i} className={`event${e.repair ? " repair" : ""}`}>
                      <span className="n">{i + 1}</span>
                      <span><b>{at > 0 ? e.text.slice(0, at) : e.text}</b>{at > 0 ? e.text.slice(at) : ""}</span>
                    </div>
                  );
                })}
              </div>
            </div>
          </>
        )}
      </div>
    </section>
  );
}
