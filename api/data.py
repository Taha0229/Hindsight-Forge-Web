"""Read the pipeline's outputs (tasks/, evidence/, runs/) with its own dashboard code and shape them as JSON."""

import io
import json
import os
import re
import shutil
from collections import Counter
from importlib.metadata import version
from pathlib import Path

from markdown_it import MarkdownIt
from rich.console import Console

from hindsight_forge import dashboard as hf
from hindsight_forge.config import DEFAULT_MODEL, RUNS_DIR, SOLVER_MODELS

DATA_DIR = Path(os.getenv("WEB_DATA_DIR", Path(__file__).resolve().parent.parent / "data"))
HARBOR_JOBS_DIR = DATA_DIR / "harbor-jobs"
HARBOR_JOBS_SOURCES = DATA_DIR / "harbor-jobs.json"  # copied job -> the run folder it came from
_markdown = MarkdownIt("commonmark", {"html": False})


def short_model(model: str) -> str:
    return hf.short_model(model)


def task_target(task: dict) -> dict | None:
    """The target model's result on a task (pipelines before targets have none)."""
    goal = hf.task_target(task) if hasattr(hf, "task_target") else {}
    if not goal:
        return None
    return {"model": short_model(goal["model"]), "mean": goal["mean"], "label": goal["label"],
            "rewards": goal["rewards"], "learnable": goal["learnable"], "agent": goal.get("agent", ""),
            "self": goal.get("self", True)}


def solver_columns(tasks: list[dict]) -> list[str]:
    return hf.solver_columns(tasks) if hasattr(hf, "solver_columns") else list(SOLVER_MODELS)


def pipeline_models(tasks: list[dict]) -> str:
    if not hasattr(hf, "describe_models"):
        return short_model(DEFAULT_MODEL)
    return " / ".join(dict.fromkeys(hf.describe_models(hf.task_models(t)) for t in tasks))


def tasks_in_order() -> list[dict]:
    """Accepted tasks, oldest run first (file times are not kept by git)."""
    return sorted(hf.load_tasks(), key=lambda t: (t.get("run_id", ""), t.get("attempt", 0)))


def scope_summary(scope: dict | None) -> dict | None:
    """Breadth and depth of the feature, measured in code: the CLI's Scope column."""
    if not scope:
        return None
    return {"files": scope.get("files", 0), "lines": scope.get("lines", 0), "depth": scope.get("depth", 0)}


def scope_detail(scope: dict | None) -> dict | None:
    """The summary, plus the files in each code layer and the lines changed per file."""
    summary = scope_summary(scope)
    if summary is None:
        return None
    layers = {layer: scope.get("layers", {}).get(layer, []) for layer in ("interface", "middle", "core")}
    by_file = sorted((scope.get("lines_by_file") or {}).items(), key=lambda item: -item[1])
    paths = [f for files in layers.values() for f in files] + [f for f, _ in by_file]
    root = os.path.commonpath([os.path.dirname(p) for p in paths]) if paths else ""
    short = (lambda p: p.removeprefix(f"{root}/")) if root else (lambda p: p)
    return {**summary, "root": f"{root}/" if root else "",
            "layers": {layer: [short(f) for f in files] for layer, files in layers.items()},
            "linesByFile": [{"file": short(f), "lines": n} for f, n in by_file]}


def short_path(path: str) -> str:
    """A source path without its source root: src/click/types.py -> click/types.py, packages/zod/src/v4/x.ts -> v4/x.ts."""
    return re.sub(r"^(?:packages/[^/]+/)?src/", "", path)


def failure_kind(case: str) -> str:
    return case.split(" check:")[0] if " check:" in case else case.split(":")[0]


def overview() -> dict:
    tasks, runs = tasks_in_order(), hf.load_runs()
    if not tasks:
        return {"tasks": [], "runs": len(runs)}
    first = tasks[0]
    # Each repository release once (the prototype pipeline has no hf.repos: one repository).
    releases = hf.repos(tasks) if hasattr(hf, "repos") else [first]
    files = Counter(f for t in tasks for f in t["files"])
    killed = [int(x) for t in tasks for x in t["mutation"].get("score", "0/0").split("/")]
    harbor_ok = sum(t["harbor"].get("oracle") == 1.0 and t["harbor"].get("nop") == 0.0 for t in tasks)
    columns, goals = solver_columns(tasks), [g for t in tasks if (g := task_target(t))]
    rows = []
    for i, t in enumerate(tasks, 1):
        by_model = t["solver"].get("by_model") or {}
        # Tasks made before per-model counts; attempts cut short (no reward) are not results.
        if not by_model and (runs_ := [r for r in t["solver"].get("runs", []) if r.get("reward") is not None]):
            by_model = {DEFAULT_MODEL: f"{sum(r['reward'] == 1.0 for r in runs_)}/{len(runs_)}"}
        shortcut = t["red_team"].get("shortcut_found")
        rows.append({
            "n": i, "name": t["name"], "slug": t["slug"], "title": t["title"],
            "files": [short_path(f) for f in t["files"]], "scope": scope_summary(t.get("scope")),
            "f2p": t["fail_to_pass"],
            "oracle": t["harbor"].get("oracle"), "nop": t["harbor"].get("nop"),
            "upstreamNew": not t["upstream"].get("f2p_passing_on_main"),
            "mutants": t["mutation"].get("score", ""),
            "redTeam": None if shortcut is None else ("hacked" if shortcut else "held"),
            "solvers": [by_model.get(m, "") for m in columns],
            "target": task_target(t),
            "retries": len(hf.failure_cases(t)),
        })
    failures = []
    for run in runs:
        if run["status"] == "setup failed":
            failures.append({"kind": "setup", "who": run["id"], "what": hf.setup_failure(run)})
        for record in run["dropped"]:
            failures.append({"kind": "dropped", "who": record.get("slug") or f"attempt {record.get('attempt')}",
                             "what": record.get("reason", "")})
    for t in tasks:
        failures += [{"kind": "caught", "who": t["slug"], "what": case} for case in hf.failure_cases(t)]
    summary = Counter(failure_kind(f["what"]) if f["kind"] == "caught" else f["kind"] for f in failures)
    return {
        "meta": {
            "repo": " · ".join(f"{r['target']} {r['base_ref']}" for r in releases),
            "commit": " · ".join(r["base_commit"][:12] for r in releases),
            "harbor": next((r["harbor"] for r in reversed(runs) if r["harbor"]), version("harbor")),
            "pipeline": pipeline_models(tasks), "solvers": [short_model(m) for m in columns],
            "solverRuns": sum(len(t["solver"].get("runs", [])) for t in tasks),
        },
        "tiles": {
            "tasks": len(tasks), "runs": len(runs), "files": len(files),
            "f2p": sum(t["fail_to_pass"] for t in tasks), "p2p": sum(r["pass_to_pass"] for r in releases),
            "killed": sum(killed[::2]), "mutants": sum(killed[1::2]), "harborOk": harbor_ok,
            "selfSolve": round(sum(g["mean"] for g in goals) / len(goals), 3) if goals else None,
            "learnable": sum(g["learnable"] for g in goals), "measured": len(goals),
        },
        "tasks": rows,
        "variation": [{"file": short_path(f), "count": c} for f, c in files.most_common()],
        "interfaces": len({f["interface"].split("(")[0] for t in tasks for f in t["facts"]}),
        "failures": failures,
        "failureSummary": [{"kind": k, "count": c} for k, c in summary.most_common()],
    }


def task_detail(name: str, harbor_jobs_url: str) -> dict | None:
    tasks = {t["name"]: t for t in tasks_in_order()}
    t = tasks.get(name)
    if not t:
        return None
    jobs = {agent: (HARBOR_JOBS_DIR / f"{name}-{agent}").exists() for agent in ("oracle", "nop")}
    return {
        "name": t["name"], "slug": t["slug"], "title": t["title"], "package": t["task"],
        "commit": t["base_commit"][:12], "baseRef": t["base_ref"], "runId": t["run_id"], "files": t["files"],
        "instructionHtml": _markdown.render(t["instruction_md"]),
        "facts": [{"id": f["id"], "statement": f["statement"], "s0": f.get("s0_json") or "–",
                   "s1": f.get("expected_json") or "–"} for f in t["facts"]],
        "harbor": t["harbor"], "f2p": t["fail_to_pass"], "p2p": t["pass_to_pass"],
        "upstream": {"mainCommit": t["upstream"].get("main_commit", "")[:12],
                     "passingOnMain": len(t["upstream"].get("f2p_passing_on_main", [])),
                     "verdict": t["upstream"].get("llm_verdict", "")},
        "redTeam": {"shortcutFound": t["red_team"].get("shortcut_found"), "reward": t["red_team"].get("reward"),
                    "conftestReward": t["red_team"].get("conftest_reward"), "judge": t["red_team"].get("judge", "")},
        "mutation": {"score": t["mutation"].get("score", ""),
                     "mutants": [{"description": m["description"], "valid": m.get("valid", True),
                                  "killed": bool(m.get("killed"))} for m in t["mutation"].get("mutants", [])]},
        "solver": {"difficulty": t["solver"].get("difficulty", ""), "agent": t["solver"].get("agent", "deep"),
                   "runs": [{"model": short_model(r.get("model", DEFAULT_MODEL)), "reward": r["reward"],
                             "fairness": (r.get("fairness") or {}).get("reason")} for r in t["solver"].get("runs", [])]},
        "target": task_target(t),
        "scope": scope_detail(t.get("scope")),
        "trace": ({"tests": t["trace"].get("tests", 0), "traced": t["trace"].get("traced", 0),
                   "added": t["trace"].get("added_to_instruction", []), "loosened": t["trace"].get("loosened", [])}
                  if t.get("trace") else None),
        "escalatedFrom": ({"slug": t["escalated_from"]["slug"], "title": t["escalated_from"]["title"],
                           "mean": (t["escalated_from"].get("target") or {}).get("mean")}
                          if t.get("escalated_from") else None),
        "events": [{"text": e, "repair": any(m in e for m in hf.FAILURE_MARKERS)} for e in t.get("events", [])],
        "harborJobs": {agent: (f"{harbor_jobs_url}/jobs/{name}-{agent}" if ok and harbor_jobs_url else None)
                       for agent, ok in jobs.items()},
    }


def terminal_html(name: str | None = None) -> str | None:
    """The CLI dashboard exactly as the terminal draws it, as HTML."""
    console = Console(record=True, width=150, force_terminal=True, color_system="truecolor", file=io.StringIO())
    if name is None:
        hf.overview(console)
    elif not hf.task_detail(console, name):
        return None
    return console.export_html(inline_styles=True, code_format="<pre class=\"term\">{code}</pre>")


def sync_harbor_jobs() -> int:
    """Copy each accepted task's Harbor jobs (saved per run as task-oracle and task-nop) under its own name.

    Copies, not symlinks: Harbor's viewer refuses a job whose real path is outside its jobs folder."""
    HARBOR_JOBS_DIR.mkdir(parents=True, exist_ok=True)
    wanted = {}
    for t in hf.load_tasks():
        run_dir = RUNS_DIR / t["run_id"]
        for agent in ("oracle", "nop"):  # a harden run saves under harden-<task>, a normal run under attempt-<n>
            for folder in (f"harden-{t['name']}", f"attempt-{t['attempt']}"):
                source = run_dir / folder / "jobs" / f"task-{agent}"
                if source.is_dir():
                    wanted[f"{t['name']}-{agent}"] = str(source)
                    break
    copied = json.loads(HARBOR_JOBS_SOURCES.read_text()) if HARBOR_JOBS_SOURCES.exists() else {}
    for entry in HARBOR_JOBS_DIR.iterdir():
        stale = entry.name not in wanted or copied.get(entry.name) != wanted[entry.name]
        if entry.is_symlink():
            entry.unlink()
        elif stale and entry.name in copied:
            shutil.rmtree(entry)
    for name, source in wanted.items():
        target = HARBOR_JOBS_DIR / name
        if not target.exists():
            shutil.copytree(source, target, symlinks=True)
    HARBOR_JOBS_SOURCES.write_text(json.dumps(wanted, indent=1))
    return len(wanted)
