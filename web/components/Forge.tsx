"use client";

import { useEffect, useRef, useState } from "react";
import { getJson, postJson } from "@/lib/api";
import type { RunState, Step } from "@/lib/types";
import { Check, Clock, Cross, Dot, Spinner, Terminal } from "./icons";
import { View, ViewToggle } from "./Terminal";

const STATUS_TEXT: Record<RunState["status"], string> = {
  idle: "No run yet", starting: "Starting", running: "Running", finished: "Finished", failed: "Failed",
};

function useRunState(onFinish: () => void) {
  const [state, setState] = useState<RunState | null>(null);
  const last = useRef<string>("");
  useEffect(() => {
    getJson<RunState>("/api/run").then(setState).catch(() => undefined);
    const source = new EventSource("/api/run/stream");
    source.onmessage = (message) => {
      const next = JSON.parse(message.data) as RunState;
      if (last.current && ["running", "starting"].includes(last.current) && ["finished", "failed"].includes(next.status)) onFinish();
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
  const h = Math.floor(seconds / 3600), m = Math.floor((seconds % 3600) / 60), s = seconds % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

function StepRow({ step }: { step: Step }) {
  const status = step.status ?? "waiting";
  return (
    <div className={`step ${status}`}>
      <span className="ico">
        {status === "running" ? <Spinner /> : status === "done" ? <Check /> : status === "error" ? <Cross /> : <Dot />}
      </span>
      <span className="num">{step.number}</span>
      <span className="lbl">{step.label}</span>
      {(step.runs ?? 0) > 1 && <span className="again">×{step.runs}</span>}
      {step.result && <span className="res" title={step.result}>{step.result}</span>}
    </div>
  );
}

export default function Forge({ onRunFinished }: { onRunFinished: () => void }) {
  const [state, setState] = useRunState(onRunFinished);
  const [count, setCount] = useState(1);
  const [error, setError] = useState("");
  const [view, setView] = useState<View>("web");
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);

  const busy = state ? ["running", "starting"].includes(state.status) : false;
  const left = state?.limits.left ?? 0;
  const max = Math.min(state?.limits.maxPerRun ?? 5, left || 1);

  async function start() {
    setError("");
    try {
      setState(await postJson<RunState>("/api/run", { tasks: count }));
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  }

  const tally = state?.tally ?? {};
  const attempt = tally.attempt;
  return (
    <section id="forge" className="section soft">
      <div className="wrap stack" style={{ gap: 28 }}>
        <div className="section-head">
          <div className="stack">
            <div className="eyebrow">01 · The Forge</div>
            <h2 className="h2">Forge new tasks, live</h2>
            <p className="lead">
              Start a run on our server and watch every step: the agent builds a feature, the task is written from what it
              measured, and each check runs against it. Accepted tasks join the library below.
            </p>
          </div>
          <ViewToggle value={view} onChange={setView} label="Live view style" />
        </div>
        <div className="forge-grid">
          <div className="card stack start">
            <h3>Start a run</h3>
            <div className="field">
              <label htmlFor="task-count">Tasks to create</label>
              <div className="row" style={{ alignItems: "center", gap: 12 }}>
                <input id="task-count" type="number" min={1} max={max} value={count}
                  onChange={(e) => setCount(Math.max(1, Math.min(max, Number(e.target.value) || 1)))} />
                <span style={{ fontSize: 14, color: "var(--muted)" }}>1 to {state?.limits.maxPerRun ?? 5} · about 6.5 min each</span>
              </div>
            </div>
            <div className="field">
              <div className="row" style={{ justifyContent: "space-between", fontSize: 14 }}>
                <span style={{ fontWeight: 700 }}>Today&apos;s limit</span>
                <span style={{ color: "var(--muted)" }}>{state ? `${left} of ${state.limits.limit} tasks left` : "…"}</span>
              </div>
              <div className="meter"><div style={{ width: state ? `${(100 * left) / state.limits.limit}%` : "0%" }} /></div>
            </div>
            <button className="btn btn-blue" style={{ justifyContent: "center" }} onClick={start} disabled={!state || busy || left < count}>
              {busy ? "A run is going…" : `Forge ${count} task${count > 1 ? "s" : ""}`}
            </button>
            {error && <div className="error" role="alert">{error}</div>}
            <div className="stack" style={{ gap: 10 }}>
              <div className="hint"><Clock /><span>One run at a time. If a run is already going, you watch it instead.</span></div>
              <div className="hint"><Terminal /><span>Runs the same command as the README: <code style={{ fontSize: 12.5 }}>docker run … hindsight-forge run</code></span></div>
            </div>
          </div>

          <div className="console stack">
            <div className="console-head stack">
              <div className="row" style={{ alignItems: "center", gap: 12 }}>
                <span className={`status st-${state?.status ?? "idle"}`}><i />{STATUS_TEXT[state?.status ?? "idle"]}</span>
                <span className="mono" style={{ color: "#fff", fontSize: 13, fontWeight: 700 }}>
                  {state?.runId ? `live · ${state.runId}` : "waiting for a run"}
                </span>
              </div>
              <div className="console-kv mono">
                <span>repo <b>{state?.target ? `${state.target} ${state.baseRef ?? ""}` : "click 8.5.1"}</b></span>
                <span>commit <b>{state?.baseCommit?.slice(0, 12) ?? "cf19179e8e2f"}</b></span>
                <span>goal <b>{state?.goal || count} task{(state?.goal || count) > 1 ? "s" : ""}</b></span>
                <span>elapsed <b>{state ? elapsed(state, now) : "–"}</b></span>
                <span>models <b>Sonnet · solvers Sonnet + Haiku</b></span>
              </div>
            </div>
            {view === "terminal" ? (
              <pre className="raw">{state?.raw.length ? state.raw.join("\n") : "The run's full log appears here while it runs."}</pre>
            ) : (
              <>
                <div className="console-body">
                  <div className="pipeline">
                    <div className="label-dark" style={{ color: "#6ea2ff", paddingBottom: 6 }}>PIPELINE</div>
                    {(state?.steps ?? []).map((step) => <StepRow key={step.node} step={step} />)}
                  </div>
                  <div className="tally stack">
                    <div className="label-dark">TASKS</div>
                    <div className="counts">
                      <div><span>accepted</span><b style={{ color: "#3ddc84" }}>{tally.accepted?.length ?? 0}/{state?.goal || count}</b></div>
                      <div><span>dropped</span><b style={{ color: "#ff8a84" }}>{tally.dropped?.length ?? 0}</b></div>
                      <div><span>explorations</span><b>{tally.explorations ?? 0}/{state?.maxExplorations || count + 2}</b></div>
                    </div>
                    <div className="stack" style={{ gap: 6 }}>
                      <div className="label-dark" style={{ color: "#6ea2ff" }}>NOW</div>
                      {attempt ? (
                        <>
                          <div className="mono" style={{ fontSize: 14, color: "#fff" }}>
                            <span style={{ color: "#8b95a7" }}>attempt {attempt.number}</span>  {attempt.slug || "exploring…"}
                          </div>
                          {attempt.title && <div style={{ fontSize: 14, lineHeight: 1.5 }}>{attempt.title}</div>}
                          {attempt.events.length > 0 && (
                            <div className="mono" style={{ fontSize: 12, lineHeight: 1.5, color: "#8b95a7" }}>last: {attempt.events[attempt.events.length - 1]}</div>
                          )}
                        </>
                      ) : (
                        <div style={{ fontSize: 13, color: "#7d8798" }}>{busy ? "Setting up: pinning the commit and building the base image" : "Start a run to see it here"}</div>
                      )}
                    </div>
                    <div className="stack" style={{ gap: 6 }}>
                      <div className="label-dark" style={{ color: "#3ddc84" }}>ACCEPTED</div>
                      {tally.accepted?.length ? tally.accepted.map((slug) => (
                        <div key={slug} className="mono" style={{ fontSize: 13 }}><span style={{ color: "#3ddc84" }}>✓</span> {slug}</div>
                      )) : <div style={{ fontSize: 13, color: "#7d8798" }}>None yet in this run</div>}
                    </div>
                    <div className="stack" style={{ gap: 6 }}>
                      <div className="label-dark" style={{ color: "#ff8a84" }}>DROPPED</div>
                      {tally.dropped?.length ? tally.dropped.map((d) => (
                        <div key={d.attempt} style={{ fontSize: 13, lineHeight: 1.5 }}>
                          <span className="mono" style={{ color: "#ff8a84" }}>✗ {d.slug || `attempt ${d.attempt}`}</span>{" "}
                          <span style={{ color: "#8b95a7" }}>{d.reason}</span>
                        </div>
                      )) : <div style={{ fontSize: 13, color: "#7d8798" }}>None</div>}
                    </div>
                  </div>
                </div>
                <div className="logbox stack">
                  <div className="label-dark">LOG</div>
                  {state?.log.length ? state.log.slice(-12).map((line, i) => (
                    <div key={i} className={`logline lvl-${line.level.toLowerCase()}`}>
                      <span className="t">{new Date(line.time * 1000).toLocaleTimeString([], { hour12: false })}</span>{line.message}
                    </div>
                  )) : <div className="logline" style={{ color: "#7d8798" }}>The pipeline&apos;s step messages appear here.</div>}
                  {state?.status === "failed" && state.error && <div className="logline lvl-error">{state.error}</div>}
                </div>
              </>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
