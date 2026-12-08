import { ArrowDown, ArrowRight, Play } from "./icons";
import type { Overview } from "@/lib/types";

export default function Hero({ overview, videoId }: { overview: Overview | null; videoId: string }) {
  const t = overview?.tiles;
  return (
    <section id="overview" className="hero">
      <div className="wrap">
        <div className="stack hero-text">
          <div className="eyebrow">Innodata AI Hackathon 2026 · Track 1 · Team Anomaly</div>
          <h1>Coding tasks, written in hindsight.</h1>
          <p>
            Hindsight Forge turns an unmodified commit of pallets/click (8.5.1) into validated Harbor 0.25 coding tasks.
            Inspired by OpenAI&apos;s Hindsight Experience Replay (2017), it works forwards: an AI agent first builds a new
            feature, then the task is written in hindsight from facts measured before and after the change.
          </p>
          <div className="chips">
            {["Oracle 1.0", "Nop 0.0", "Upstream check", "Mutation testing", "Red team", "Blind solvers"].map((c) => (
              <span key={c} className="chip mute">{c}</span>
            ))}
          </div>
          <div className="row" style={{ gap: 12, paddingTop: 4 }}>
            <a className="btn btn-dark" href="#library">Browse the task library <ArrowDown /></a>
            <a className="btn btn-blue" href="#forge">Forge a new task <ArrowRight /></a>
          </div>
          <div className="stats">
            <div><b>{t ? t.tasks : "–"}</b><span>tasks accepted</span></div>
            <div><b>{t ? t.f2p : "–"}</b><span>feature tests</span></div>
            <div><b>{t ? `${t.killed}/${t.mutants}` : "–"}</b><span>mutants killed</span></div>
            <div><b>{t ? `${t.harborOk}/${t.tasks}` : "–"}</b><span>Harbor oracle and nop</span></div>
          </div>
        </div>
        <div className="stack video">
          <div className="video-frame">
            {videoId ? (
              <iframe
                src={`https://www.youtube-nocookie.com/embed/${videoId}`}
                title="Hindsight Forge demo video"
                allow="accelerometer; encrypted-media; gyroscope; picture-in-picture; fullscreen"
                allowFullScreen
              />
            ) : (
              <>
                <div className="video-lines mono" aria-hidden="true">
                  <div><span style={{ color: "#3ddc84" }}>✓</span> 12 Oracle check <span style={{ color: "#8b95a7" }}>1.0</span></div>
                  <div><span style={{ color: "#3ddc84" }}>✓</span> 15 Mutation testing <span style={{ color: "#8b95a7" }}>5/5 killed</span></div>
                  <div><span style={{ color: "#6ea2ff" }}>●</span> 16 Red team</div>
                </div>
                <div className="play" aria-hidden="true"><Play /></div>
                <div className="video-caption">Demo video coming soon</div>
              </>
            )}
          </div>
          <div className="note">{videoId ? "Demo: one command, end to end" : "The demo video will appear here."}</div>
        </div>
      </div>
    </section>
  );
}
