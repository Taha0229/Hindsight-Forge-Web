import { REPO_URL } from "@/lib/api";
import { ArrowDown, ArrowLeft, ArrowRight, GitHub, Logo } from "./icons";

export function Nav() {
  const links = [["overview", "Overview"], ["forge", "The Forge"], ["library", "Task library"], ["inspector", "Inspector"],
    ["pipeline", "Pipeline"], ["run-locally", "Run locally"]];
  return (
    <header className="nav">
      <div className="wrap">
        <a className="brand" href="#overview"><span className="brand-mark"><Logo /></span>Hindsight Forge</a>
        <nav className="nav-links" aria-label="Sections">
          {links.map(([id, label]) => <a key={id} href={`#${id}`}>{label}</a>)}
        </nav>
        <a className="gh" href={REPO_URL} target="_blank" rel="noopener noreferrer"><GitHub />GitHub</a>
      </div>
    </header>
  );
}

export function Pipeline() {
  return (
    <section id="pipeline" className="section">
      <div className="wrap flow">
        <div className="stack flow-text">
          <div className="eyebrow">04 · Pipeline</div>
          <h2 className="h2">A task ships only after every check passes</h2>
          <p className="lead">
            Each check passes downward. A failed check sends the tests back to step 11 and re-runs every check from the
            oracle; the instruction is written once and never rewritten. A drop starts a new exploration until enough
            tasks are accepted or explorations run out.
          </p>
          <div className="stack" style={{ gap: 14 }}>
            <div className="legend"><span style={{ background: "#eef0f3" }}><ArrowDown size={18} color="#10141a" /></span>
              <div><b>Down: yes</b><span>The check passed; go to the next step.</span></div></div>
            <div className="legend"><span style={{ background: "var(--warn-bg)" }}><ArrowRight size={18} color="#7a5200" /></span>
              <div><b>Right: fix the tests</b><span>Rewrite, add, strengthen or loosen the tests, then re-run from the oracle check.</span></div></div>
            <div className="legend"><span style={{ background: "var(--bad-bg)" }}><ArrowLeft size={18} color="#b01a14" /></span>
              <div><b>Left: drop</b><span>Remember the feature and explore a new one.</span></div></div>
          </div>
        </div>
        <div className="card flow-img">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/pipeline-flow.svg" alt="Pipeline flow: 17 steps and the Harbor check run top to bottom. Failed test checks loop back to step 11; failed gates drop the exploration and start a new one." />
        </div>
      </div>
    </section>
  );
}

export function RunLocally() {
  return (
    <section id="run-locally" className="section dark">
      <div className="wrap stack" style={{ gap: 28 }}>
        <div className="section-head">
          <div className="stack">
            <div className="eyebrow">05 · Run locally</div>
            <h2 className="h2">Run it on your machine</h2>
            <p className="lead">You need Docker and an Anthropic API key. One run creates five tasks with their evidence.</p>
          </div>
          <a className="btn btn-white" href={REPO_URL} target="_blank" rel="noopener noreferrer"><GitHub />Taha0229/Hindsight-Forge</a>
        </div>
        <div className="grid2" style={{ gap: 18 }}>
          <div className="stack code-card">
            <h3 style={{ fontSize: 16 }}>With Docker</h3>
            <pre className="code">{`git clone ${REPO_URL}.git && cd Hindsight-Forge
docker build -t hindsight-forge .
docker run --rm -it --env-file .env \\
  -v /var/run/docker.sock:/var/run/docker.sock \\
  -v "$PWD":"$PWD" -w "$PWD" \\
  hindsight-forge run`}</pre>
          </div>
          <div className="stack code-card">
            <h3 style={{ fontSize: 16 }}>With uv</h3>
            <pre className="code">{"uv sync\ncp .env.example .env  "}<span className="c"># add your key</span>{"\nuv run hindsight-forge run --live\nuv run hindsight-forge dashboard"}</pre>
          </div>
          <div className="stack code-card">
            <h3 style={{ fontSize: 16 }}>Check a task with Harbor</h3>
            <pre className="code">{"harbor run -p tasks/click-write-dl-sort \\\n  -a oracle -k 1 -o jobs --no-delete -y  "}<span className="g"># 1.0</span>{"\nharbor run -p tasks/click-write-dl-sort \\\n  -a nop -k 1 -o jobs --no-delete -y  "}<span className="g"># 0.0</span></pre>
          </div>
          <div className="stack code-card">
            <h3 style={{ fontSize: 16 }}>Browse with Harbor&apos;s viewer</h3>
            <pre className="code">{"harbor view tasks --tasks  "}<span className="c"># task packages</span>{"\nharbor view jobs  "}<span className="c"># oracle and nop trials</span></pre>
          </div>
        </div>
      </div>
    </section>
  );
}

export function Footer() {
  return (
    <footer className="footer">
      <div className="wrap">
        <span>Hindsight Forge · Team Anomaly · Innodata AI Hackathon 2026</span>
        <span>click 8.5.1 · Harbor 0.25 · Claude Sonnet 5.5 and Haiku 5.5</span>
      </div>
    </footer>
  );
}
