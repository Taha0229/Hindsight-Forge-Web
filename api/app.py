"""HTTP API for the Hindsight Forge site: the dashboards as JSON, and one pipeline run at a time."""

import asyncio
import json
import os

from fastapi import BackgroundTasks, FastAPI, HTTPException, Request, Response
from fastapi.responses import StreamingResponse
from pydantic import BaseModel, ConfigDict, Field

import data
import notify
from runner import MAX_ESCALATIONS, MAX_SCOPE_LEVEL, MAX_SOLVER_RUNS, run_options, runner, targets

HARBOR_TASKS_URL = os.getenv("HARBOR_TASKS_URL", "").rstrip("/")
HARBOR_JOBS_URL = os.getenv("HARBOR_JOBS_URL", "").rstrip("/")

app = FastAPI(title="Hindsight Forge", docs_url=None, redoc_url=None)


@app.on_event("startup")
def startup() -> None:
    data.sync_harbor_jobs()


@app.get("/api/config")
def config() -> dict:
    return {"harborTasksUrl": HARBOR_TASKS_URL, "harborJobsUrl": HARBOR_JOBS_URL,
            "videoId": os.getenv("YOUTUBE_VIDEO_ID", ""), "repoUrl": os.getenv("REPO_URL", ""),
            "minutesPerTask": float(os.getenv("MINUTES_PER_TASK", "10")),
            "targets": targets(), "maxScopeLevel": MAX_SCOPE_LEVEL,
            "maxEscalations": MAX_ESCALATIONS, "maxSolverRuns": MAX_SOLVER_RUNS, "runOptions": run_options()}


@app.get("/api/overview")
def overview() -> dict:
    return data.overview()


@app.get("/api/tasks/{name}")
def task(name: str) -> dict:
    detail = data.task_detail(name, HARBOR_JOBS_URL)
    if detail is None:
        raise HTTPException(404, f"no task {name}")
    return detail


@app.get("/api/terminal/overview")
def terminal_overview() -> dict:
    return {"html": data.terminal_html()}


@app.get("/api/terminal/tasks/{name}")
def terminal_task(name: str) -> dict:
    html = data.terminal_html(name)
    if html is None:
        raise HTTPException(404, f"no task {name}")
    return {"html": html}


class Visit(BaseModel):
    referrer: str = ""


@app.post("/api/visit", status_code=204)
def visit(body: Visit, request: Request, background: BackgroundTasks) -> Response:
    """The page calls this once per browser session; it may post a line to Discord (see notify.py)."""
    user_agent = request.headers.get("user-agent", "")
    # Caddy replaces X-Forwarded-For with the real client address, so a visitor can't fake it.
    visitor = request.headers.get("x-forwarded-for", "").split(",")[0].strip() or (request.client.host if request.client else "")
    if notify.should_notify(visitor, user_agent):
        background.add_task(notify.send, notify.visit_message(body.referrer, user_agent, request.headers.get("host", "")))
    return Response(status_code=204)


class RunRequest(BaseModel):
    """`hindsight-forge run`'s options; an empty value keeps the pipeline's default."""
    model_config = ConfigDict(populate_by_name=True)
    tasks: int = 1
    target: str = "click"
    breadth: int = 0
    depth: int = 0
    escalate: int = 0  # rounds a task the target model always solves goes back to the explorer
    solver_runs: int = Field(2, alias="solverRuns")  # attempts per solver model
    ambition: str = ""
    models: dict[str, str] = {}  # step (or "all") -> model alias
    solvers: list[str] | None = None
    solver_agent: str = Field("", alias="solverAgent")
    target_model: str = Field("", alias="targetModel")
    skip: list[str] = []  # optional checks to turn off


@app.get("/api/run")
def run_state() -> dict:
    return runner.snapshot()


@app.post("/api/run")
def start_run(request: RunRequest) -> dict:
    ok, message = runner.start(request.tasks, request.target, request.model_dump(by_alias=True, exclude={"tasks", "target"}))
    if not ok:
        raise HTTPException(409, message)
    return runner.snapshot()


@app.get("/api/run/stream")
async def run_stream() -> StreamingResponse:
    async def events():
        seen, idle = -1, 0
        while True:
            if runner.version != seen:
                seen = runner.version
                yield f"data: {json.dumps(runner.snapshot(), default=str)}\n\n"
                idle = 0
            else:
                idle += 1
                if idle % 30 == 0:  # keep proxies from closing a quiet stream
                    yield ": ping\n\n"
            await asyncio.sleep(0.5)

    return StreamingResponse(events(), media_type="text/event-stream",
                             headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no"})
