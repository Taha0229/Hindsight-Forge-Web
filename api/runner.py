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
from hindsight_forge.config import BASE_DIR, TARGETS_DIR
from hindsight_forge.enums import ForgeNodes as N

import data

IMAGE = os.getenv("PIPELINE_IMAGE", "hindsight-forge")
CONTAINER = os.getenv("RUN_CONTAINER", "hindsight-forge-web-run")
DAILY_LIMIT = int(os.getenv("DAILY_TASK_LIMIT", "20"))
MAX_PER_RUN = int(os.getenv("MAX_TASKS_PER_RUN", "5"))
MAX_SCOPE_LEVEL = int(os.getenv("MAX_SCOPE_LEVEL", "3"))  # highest --breadth and --depth a visitor may pick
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


def docker_command(tasks: int, target: str = "click", breadth: int = 0, depth: int = 0) -> list[str]:
    """The README's command, plus --events so the page can follow it."""
    pipeline = str(BASE_DIR)
    scope = [*(["--breadth", str(breadth)] if breadth else []), *(["--depth", str(depth)] if depth else [])]
    return ["docker", "run", "--rm", "--name", CONTAINER, "--env-file", f"{pipeline}/.env",
            "-v", "/var/run/docker.sock:/var/run/docker.sock", "-v", f"{pipeline}:{pipeline}", "-w", pipeline,
            IMAGE, "run", "--target", target, "--tasks", str(tasks), "--max-explorations", str(tasks + 2), *scope,
            "--events"]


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

    def start(self, tasks: int, target: str = "click", breadth: int = 0, depth: int = 0) -> tuple[bool, str]:
        with self.lock:
            if not 1 <= tasks <= MAX_PER_RUN:
                return False, f"choose 1 to {MAX_PER_RUN} tasks"
            if target not in {t["name"] for t in targets()}:
                return False, f"no target {target!r}"
            if not (0 <= breadth <= MAX_SCOPE_LEVEL and 0 <= depth <= MAX_SCOPE_LEVEL):
                return False, f"breadth and depth go from 0 to {MAX_SCOPE_LEVEL}"
            if self.busy():
                return False, "a run is already going"
            if not (BASE_DIR / ".env").is_file():
                return False, "the server's API key is not set up yet"
            if not self.limits.take(tasks):
                return False, "today's limit is used up"
            self.state = self._blank("starting")
            self.state.update(goal=tasks, started=time.time(),
                              options={"target": target, "breadth": breadth, "depth": depth})
            self._changed()
            try:
                self.process = subprocess.Popen(docker_command(tasks, target, breadth, depth), stdout=subprocess.PIPE,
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
