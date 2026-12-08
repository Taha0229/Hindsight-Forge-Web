"use client";

import { useState } from "react";
import type { Config, Overview } from "@/lib/types";
import { External } from "./icons";
import { TerminalHtml, View, ViewToggle } from "./Terminal";

function ratioTone(text: string) {
  const [done, total] = text.split("/").map(Number);
  if (!total && total !== 0) return "mute";
  return done === total ? "ok" : done ? "warn" : "bad";
}

const KIND_TONE: Record<string, string> = { setup: "bad", dropped: "bad", caught: "warn" };

export default function Library({ overview, config, selected, onInspect, refresh }: {
  overview: Overview | null;
  config: Config | null;
  selected: string;
  onInspect: (name: string) => void;
  refresh: number;
}) {
  const [view, setView] = useState<View>("web");
  const harborTasks = config?.harborTasksUrl;
  const harborJobs = config?.harborJobsUrl;
  const t = overview?.tiles;
  const widest = Math.max(1, ...(overview?.variation.map((v) => v.count) ?? [1]));
  return (
    <section id="library" className="section">
      <div className="wrap stack" style={{ gap: 28 }}>
        <div className="section-head">
          <div className="stack">
            <div className="eyebrow">02 · Task library</div>
            <h2 className="h2">Every task, every check</h2>
            <p className="lead">
              The same overview as <code style={{ fontSize: 15 }}>hindsight-forge dashboard</code>: headline numbers, the
              validation matrix, variation across files and every failure the pipeline caught.
            </p>
          </div>
          <div className="row" style={{ gap: 10, alignItems: "center" }}>
            <ViewToggle value={view} onChange={setView} label="Library view style" />
            <a className="hb" href={harborTasks || undefined} aria-disabled={!harborTasks} target="_blank" rel="noopener noreferrer">Tasks in Harbor <External /></a>
            <a className="hb" href={harborJobs || undefined} aria-disabled={!harborJobs} target="_blank" rel="noopener noreferrer">Trials in Harbor <External /></a>
          </div>
        </div>

        {view === "terminal" ? <TerminalHtml path="/api/terminal/overview" refresh={refresh} /> : !overview || !t ? (
          <div className="card card-pad">Loading the task library…</div>
        ) : (
          <>
            <div className="meta-strip">
              <span>repo <b>{overview.meta.repo}</b></span>
              <span>commit <b>{overview.meta.commit}</b></span>
              <span>harbor <b>{overview.meta.harbor}</b></span>
              <span>pipeline <b>{overview.meta.pipeline}</b></span>
              <span>solvers <b>{overview.meta.solvers.join(" + ")}</b></span>
              <span>solver runs <b>{overview.meta.solverRuns}</b></span>
            </div>
            <div className="tiles">
              <div className="tile"><b>{t.tasks}</b><span>tasks accepted</span><small>{t.runs} runs</small></div>
              <div className="tile"><b>{t.files}</b><span>source files</span><small>touched by features</small></div>
              <div className="tile"><b>{t.f2p}</b><span>feature tests</span><small>fail → pass</small></div>
              <div className="tile"><b>{t.p2p.toLocaleString("en")}</b><span>regression tests</span><small>must keep passing</small></div>
              <div className="tile"><b className={t.killed === t.mutants ? "good" : "warning"}>{t.killed}/{t.mutants}</b><span>mutants killed</span><small>broken code caught</small></div>
              <div className="tile"><b className={t.harborOk === t.tasks ? "good" : "warning"}>{t.harborOk}/{t.tasks}</b><span>Harbor matrix</span><small>oracle 1.0 · nop 0.0</small></div>
            </div>

            <div className="card" style={{ overflow: "hidden" }}>
              <div style={{ padding: "18px 20px", borderBottom: "1px solid var(--line)" }}><h3 style={{ fontSize: 18 }}>Validation matrix</h3></div>
              <div className="table-scroll">
                <table className="mx">
                  <thead>
                    <tr>
                      <th>#</th><th>Task</th><th>Feature in</th><th>F2P</th><th>Oracle</th><th>Nop</th><th>Upstream</th>
                      <th>Mutants</th><th>Red team</th>
                      {overview.meta.solvers.map((s) => <th key={s}>{s}</th>)}
                      <th>Retries</th><th><span className="mono" style={{ fontSize: 0 }}>Actions</span></th>
                    </tr>
                  </thead>
                  <tbody>
                    {overview.tasks.map((row) => (
                      <tr key={row.name} className={row.name === selected ? "selected" : ""}>
                        <td style={{ color: "var(--faint)" }}>{row.n}</td>
                        <td className="task"><b>{row.slug}</b><span>{row.title}</span></td>
                        <td className="file">{row.files.map((f) => <div key={f}>{f}</div>)}</td>
                        <td style={{ fontWeight: 600 }}>{row.f2p}</td>
                        <td><span className={`chip ${row.oracle === 1 ? "ok" : "bad"}`}>{row.oracle?.toFixed(1) ?? "–"}</span></td>
                        <td><span className={`chip ${row.nop === 0 ? "ok" : "bad"}`}>{row.nop?.toFixed(1) ?? "–"}</span></td>
                        <td><span className={`chip ${row.upstreamNew ? "ok" : "bad"}`}>{row.upstreamNew ? "new" : "exists"}</span></td>
                        <td><span className={`chip ${ratioTone(row.mutants)}`}>{row.mutants || "–"}</span></td>
                        <td><span className={`chip ${row.redTeam === "held" ? "ok" : row.redTeam ? "bad" : "mute"}`}>{row.redTeam ?? "–"}</span></td>
                        {row.solvers.map((s, i) => <td key={i}><span className={`chip ${s ? ratioTone(s) : "mute"}`}>{s || "–"}</span></td>)}
                        <td><span className={`chip ${row.retries ? "warn" : "mute"}`}>{row.retries}</span></td>
                        <td>
                          <div className="row" style={{ gap: 6, flexWrap: "nowrap" }}>
                            <button className="hb sm" onClick={() => onInspect(row.name)}>Inspect</button>
                            <a className="hb sm" href={harborTasks ? `${harborTasks}/task-definitions/${row.name}` : undefined}
                              aria-disabled={!harborTasks} target="_blank" rel="noopener noreferrer" aria-label={`Open ${row.slug} in Harbor`}>
                              Harbor <External size={12} />
                            </a>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="note" style={{ padding: "12px 20px" }}>Haiku –: the first tasks were made before the Haiku solver was added.</div>
            </div>

            <div className="row" style={{ gap: 20, alignItems: "flex-start" }}>
              <div className="card card-pad stack" style={{ flex: "2 1 340px", minWidth: 0, gap: 10 }}>
                <h3 style={{ fontSize: 18, marginBottom: 6 }}>Variation <small>features per file</small></h3>
                {overview.variation.map((v) => (
                  <div key={v.file} className="bar-row">
                    <span className="name">{v.file}</span>
                    <div className="bar"><div style={{ width: `${(100 * v.count) / widest}%` }} /></div>
                    <span style={{ width: 18, textAlign: "right", fontWeight: 700, fontSize: 14 }}>{v.count}</span>
                  </div>
                ))}
                <div className="note" style={{ paddingTop: 8 }}>{overview.interfaces} distinct public interfaces across {t.tasks} tasks</div>
              </div>
              <div className="card card-pad stack" style={{ flex: "3 1 480px", minWidth: 0, gap: 12 }}>
                <h3 style={{ fontSize: 18 }}>Failure cases <small>caught and fixed by the pipeline</small></h3>
                <div className="chips">
                  {overview.failureSummary.map((f) => (
                    <span key={f.kind} className={`chip ${f.kind === "setup" || f.kind === "dropped" ? "bad" : f.kind === "spec" ? "info" : "warn"}`}>
                      {f.count} {f.kind}
                    </span>
                  ))}
                </div>
                <div>
                  {overview.failures.map((f, i) => (
                    <div key={i} className="failure">
                      <span className={`chip ${KIND_TONE[f.kind] ?? "mute"}`}>{f.kind}</span>
                      <div><b>{f.who}</b>{f.what}</div>
                    </div>
                  ))}
                  {!overview.failures.length && <div className="note">No failures recorded.</div>}
                </div>
              </div>
            </div>
          </>
        )}
      </div>
    </section>
  );
}
