"""Start the pipeline the way the README does (`docker run … hindsight-forge run`) and follow its JSON events."""

import json
import os
import subprocess
import threading
import time
import tomllib
from collections import deque
from datetime import datetime, timezone
from pathlib import Path

from hindsight_forge import dashboard as hf
from hindsight_forge.config import (AMBITIONS, BASE_DIR, DEFAULT_MODEL, EXPLORER_AMBITION, MODEL_ALIASES, MODEL_STEPS,
                                    SOLVER_AGENT, SOLVER_AGENTS, SOLVER_MODELS, SOLVER_RUNS, TARGET_MODEL, TARGETS_DIR)
from hindsight_forge.enums import ForgeNodes as N

import data

IMAGE = os.getenv("PIPELINE_IMAGE", "hindsight-forge")
CONTAINER = os.getenv("RUN_CONTAINER", "hindsight-forge-web-run")
DAILY_LIMIT = int(os.getenv("DAILY_TASK_LIMIT", "20"))
MAX_PER_RUN = int(os.getenv("MAX_TASKS_PER_RUN", "5"))
MAX_SCOPE_LEVEL = int(os.getenv("MAX_SCOPE_LEVEL", "3"))  # highest --breadth and --depth a visitor may pick
MAX_ESCALATIONS = int(os.getenv("MAX_ESCALATIONS", "2"))  # most --escalate rounds a visitor may pick
MAX_SOLVER_RUNS = int(os.getenv("MAX_SOLVER_RUNS", "2"))  # most --solver-runs a visitor may pick
# Models a visitor may pick for a step, the solvers or the target (aliases of the pipeline's MODEL_ALIASES)
SITE_MODELS = [m.strip() for m in os.getenv("SITE_MODELS", "haiku,sonnet,opus").split(",") if m.strip() in MODEL_ALIASES]
CHECKS = ("trace", "mutation", "red_team", "solver")  # the optional checks, as `--skip` names them
ALIAS = {model: alias for alias, model in MODEL_ALIASES.items()}
LIMITS_FILE = data.DATA_DIR / "limits.json"
SETUP = {N.PIN_COMMIT.value, N.BUILD_BASE_IMAGE.value, N.MAP_REPO.value}
EVENT_NODES = {"harbor": N.ACCEPT.value}  # event prefixes that differ from the node name
STEPS = [{"node": node.value, "number": number, "label": label}
         for node, number, label in hf.STEPS if node != N.LOAD_TASK]


def targets() -> list[dict]:
    """The repositories a run can target: one file each in the pipeline's targets/."""
    found = []
    for path in sorted(TARGETS_DIR.glob("*.toml")):
        target = tomllib.loads(path.read_text())
        found.append({"name": path.stem, "ref": str(target.get("ref", "")), "language": target.get("language", "python")})
    return found


# A run's choices beyond the task count and target; an empty value keeps the pipeline's default.
DEFAULT_CHOICES = {"breadth": 0, "depth": 0, "escalate": 0, "solverRuns": min(SOLVER_RUNS, MAX_SOLVER_RUNS),
                   "ambition": "", "models": {}, "solvers": None, "solverAgent": "", "targetModel": "", "skip": []}


def run_options() -> dict:
    """What a visitor may choose, with the pipeline's default for each (shown on the page)."""
    alias = lambda model: ALIAS.get(model, model)  # noqa: E731
    return {"steps": [{"name": step, "about": about} for step, about in MODEL_STEPS.items()], "models": SITE_MODELS,
            "ambitions": list(AMBITIONS), "agents": list(SOLVER_AGENTS), "checks": list(CHECKS),
            "defaults": {"model": alias(DEFAULT_MODEL), "solvers": [alias(m) for m in SOLVER_MODELS],
                         "solverRuns": DEFAULT_CHOICES["solverRuns"], "solverAgent": SOLVER_AGENT,
                         "ambition": EXPLORER_AMBITION, "targetModel": alias(TARGET_MODEL) if TARGET_MODEL else ""}}


def invalid_choice(c: dict) -> str | None:
    """Why the choices cannot run, or None."""
    if not (0 <= c["breadth"] <= MAX_SCOPE_LEVEL and 0 <= c["depth"] <= MAX_SCOPE_LEVEL):
        return f"breadth and depth go from 0 to {MAX_SCOPE_LEVEL}"
    if not 0 <= c["escalate"] <= MAX_ESCALATIONS:
        return f"escalation goes from 0 to {MAX_ESCALATIONS} rounds"
    if not 1 <= c["solverRuns"] <= MAX_SOLVER_RUNS:
        return f"choose 1 to {MAX_SOLVER_RUNS} solver runs"
    if c["ambition"] and c["ambition"] not in AMBITIONS:
        return f"ambition is one of {', '.join(AMBITIONS)}"
    for step, model in c["models"].items():
        if step != "all" and step not in MODEL_STEPS:
            return f"no step {step!r}"
        if model not in SITE_MODELS:
            return f"model {model!r} is not offered here"
    if c["solvers"] is not None and (not c["solvers"] or any(m not in SITE_MODELS for m in c["solvers"])):
        return f"choose one or more solver models from {', '.join(SITE_MODELS)}"
    if c["solverAgent"] and c["solverAgent"] not in SOLVER_AGENTS:
        return f"the solver agent is one of {', '.join(SOLVER_AGENTS)}"
    if c["targetModel"] and c["targetModel"] not in SITE_MODELS:
        return f"model {c['targetModel']!r} is not offered here"
    if any(check not in CHECKS for check in c["skip"]):
        return f"the checks that can be turned off: {', '.join(CHECKS)}"
    return None


def run_args(c: dict) -> list[str]:
    """`hindsight-forge run` options for the choices. Escalation rounds and solver runs are always
    passed, so the run does what the page shows whatever the server's .env says; the rest only when set."""
    args = [*(["--breadth", str(c["breadth"])] if c["breadth"] else []), *(["--depth", str(c["depth"])] if c["depth"] else []),
            "--escalate", str(c["escalate"]), "--solver-runs", str(c["solverRuns"])]
    if c["ambition"]:
        args += ["--ambition", c["ambition"]]
    for step, model in sorted(c["models"].items(), key=lambda item: item[0] != "all"):  # all=MODEL first
        args += ["--model", f"{step}={model}"]
    if c["solvers"]:
        args += ["--solvers", *c["solvers"]]
    if c["solverAgent"]:
        args += ["--solver-agent", c["solverAgent"]]
    if c["targetModel"]:
        args += ["--target-model", c["targetModel"]]
    if c["skip"]:
        args += ["--skip", *c["skip"]]
    return args


def docker_command(tasks: int, target: str = "click", choices: dict | None = None) -> list[str]:
    """The README's command with the run's options, plus --events so the page can follow it."""
    pipeline = str(BASE_DIR)
    return ["docker", "run", "--rm", "--name", CONTAINER, "--env-file", f"{pipeline}/.env",
            "-v", "/var/run/docker.sock:/var/run/docker.sock", "-v", f"{pipeline}:{pipeline}", "-w", pipeline,
            IMAGE, "run", "--target", target, "--tasks", str(tasks), "--max-explorations", str(tasks + 2),
            *run_args({**DEFAULT_CHOICES, **(choices or {})}), "--events"]


class Limits:
    """Tasks requested per UTC day, kept on disk so a restart does not reset them."""

    def __init__(self) -> None:
        self.lock = threading.Lock()

    def _read(self) -> dict:
        today = datetime.now(timezone.utc).strftime("%Y-%m-%d")
        try:
            saved = json.loads(LIMITS_FILE.read_text())
        except (OSError, ValueError):
            saved = {}
        return saved if saved.get("date") == today else {"date": today, "used": 0}

    def status(self) -> dict:
        used = self._read()["used"]
        return {"limit": DAILY_LIMIT, "used": used, "left": max(DAILY_LIMIT - used, 0), "maxPerRun": MAX_PER_RUN}

    def take(self, n: int) -> bool:
        with self.lock:
            saved = self._read()
            if saved["used"] + n > DAILY_LIMIT:
                return False
            saved["used"] += n
            LIMITS_FILE.parent.mkdir(parents=True, exist_ok=True)
            LIMITS_FILE.write_text(json.dumps(saved))
            return True

    def give_back(self, n: int) -> None:
        with self.lock:
            saved = self._read()
            saved["used"] = max(saved["used"] - n, 0)
            LIMITS_FILE.write_text(json.dumps(saved))


class Runner:
    """One run at a time. The page polls `snapshot()` through server-sent events."""

    def __init__(self) -> None:
        self.lock = threading.Lock()
        self.limits = Limits()
        self.version = 0
        self.process: subprocess.Popen | None = None
        self.state = self._blank("idle")

    def _blank(self, status: str) -> dict:
        return {"status": status, "runId": None, "goal": 0, "maxExplorations": 0, "started": None, "finished": None,
                "exitCode": None, "error": None, "steps": {}, "tally": {}, "target": None, "baseRef": None,
                "baseCommit": None, "options": None, "log": deque(maxlen=40), "raw": deque(maxlen=300)}

    def _changed(self) -> None:
        self.version += 1

    def busy(self) -> bool:
        if self.process and self.process.poll() is None:
            return True
        found = subprocess.run(["docker", "ps", "-q", "-f", f"name=^{CONTAINER}$"], capture_output=True, text=True)
        return bool(found.stdout.strip())

    def start(self, tasks: int, target: str = "click", choices: dict | None = None) -> tuple[bool, str]:
        choices = {**DEFAULT_CHOICES, **(choices or {})}
        with self.lock:
            if not 1 <= tasks <= MAX_PER_RUN:
                return False, f"choose 1 to {MAX_PER_RUN} tasks"
            if target not in {t["name"] for t in targets()}:
                return False, f"no target {target!r}"
            if problem := invalid_choice(choices):
                return False, problem
            if self.busy():
                return False, "a run is already going"
            if not (BASE_DIR / ".env").is_file():
                return False, "the server's API key is not set up yet"
            if not self.limits.take(tasks):
                return False, "today's limit is used up"
            self.state = self._blank("starting")
            self.state.update(goal=tasks, started=time.time(),
                              options={"target": target, **choices})
            self._changed()
            try:
                self.process = subprocess.Popen(docker_command(tasks, target, choices), stdout=subprocess.PIPE,
                                                stderr=subprocess.PIPE, text=True, bufsize=1)
            except OSError as e:
                self.limits.give_back(tasks)
                self.state.update(status="failed", error=str(e), finished=time.time())
                self._changed()
                return False, "could not start docker"
            threading.Thread(target=self._read_events, daemon=True).start()
            threading.Thread(target=self._read_raw, daemon=True).start()
            return True, "started"

    def _read_raw(self) -> None:
        for line in self.process.stderr:
            self.state["raw"].append(line.rstrip("\n"))
            self._changed()

    def _read_events(self) -> None:
        process = self.process
        for line in process.stdout:
            try:
                event = json.loads(line)
            except ValueError:
                self.state["raw"].append(line.rstrip("\n"))
                self._changed()
                continue
            self._apply(event)
            self._changed()
        code = process.wait()
        self.state.update(exitCode=code, finished=time.time(),
                          status="finished" if code == 0 else "failed" if self.state["status"] != "finished" else "finished")
        data.sync_harbor_jobs()
        self._changed()

    def _apply(self, event: dict) -> None:
        kind, s = event.get("type"), self.state
        if kind == "start":
            s.update(status="running", runId=event["run_id"], goal=event["goal"],
                     maxExplorations=event["max_explorations"])
        elif kind == "step":
            node, status = event["node"], event["status"]
            if node in (N.EXPLORE.value, "escalate") and status == "running":  # a new feature: reset per-task steps
                s["steps"] = {k: v for k, v in s["steps"].items() if k in SETUP}
            s["steps"][node] = {"status": status, "runs": event.get("runs", 1)}
        elif kind == "state":
            s.update(target=event.get("target"), baseRef=event.get("base_ref"), baseCommit=event.get("base_commit"))
            attempt = event.get("attempt")
            s["tally"] = {"accepted": event.get("accepted", []), "dropped": event.get("dropped", []),
                          "explorations": event.get("explorations", 0), "attempt": attempt}
            for text in (attempt or {}).get("events", []):
                prefix, _, rest = text.partition(":")
                node = EVENT_NODES.get(prefix, prefix)
                if node in s["steps"]:
                    s["steps"][node]["result"] = rest.strip()
        elif kind == "log":
            s["log"].append({"time": event.get("time"), "level": event.get("level"), "message": event.get("message")})
        elif kind == "end":
            s["error"] = event.get("error")
            if not event.get("error"):
                s["status"] = "finished"

    def snapshot(self) -> dict:
        s = dict(self.state)
        s["log"], s["raw"] = list(s["log"]), list(s["raw"])
        s["steps"] = [{**step, **s["steps"].get(step["node"], {})} for step in STEPS]
        s["limits"] = self.limits.status()
        s["version"] = self.version
        return s


runner = Runner()
