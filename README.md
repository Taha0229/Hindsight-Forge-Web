# Hindsight Forge · web

The deployed prototype of [Hindsight Forge](https://github.com/Taha0229/Hindsight-Forge): one page where you can
forge a new coding task live, browse every accepted task and how it was validated, and open each one in
Harbor's own viewer.

The page has five sections:

- **The Forge** starts a run on the server and shows it live: the pipeline's steps, the current task, and the log.
  A visitor picks the repository (each file in the pipeline's `targets/`) and the breadth and depth of the feature.
  The server runs the README's own command, `docker run … hindsight-forge run`, with `--events` so the page
  can follow it.
- **Task library** is `hindsight-forge dashboard`: headline numbers, the validation matrix, features per file and
  every failure the pipeline caught.
- **Task inspector** is `hindsight-forge dashboard <task>`: the instruction, the facts measured before and after,
  Harbor and upstream results, the red team, mutants, blind solvers and the timeline.
- **Pipeline** shows the flow, and **Run locally** gives the commands to run it yourself.

Each dashboard has a **Terminal view** that shows the CLI's own output (Rich exported to HTML), and buttons that open
the task or its oracle and nop trials in Harbor's viewer.

The page is built with Next.js (static export), shadcn/ui and Tailwind. Its look follows Harbor's viewer: zinc
greys, square corners and Google Sans Code, light or dark from the system setting.

## How it fits together

```
Browser ──HTTPS──► Caddy (web)
                    ├── /          the static Next.js page
                    ├── /api/*  ─► api: FastAPI, reads tasks/ evidence/ runs/ with the pipeline's own code
                    │                 └── docker run … hindsight-forge run --tasks N --events
                    │                       (through the host's Docker socket, one run at a time)
                    ├── harbor-tasks.<host>  ─► harbor view tasks --tasks   (read-only)
                    └── harbor.<host>        ─► harbor view <jobs> --jobs   (read-only)
```

The API, both viewers and every run use the pipeline's image (`hindsight-forge`). The pipeline repo is mounted at
the same path in every container, so the containers a run starts through the host's Docker can mount its folders.

Harbor saves each task's oracle and nop trials inside its run folder. The API copies them into `data/harbor-jobs`
under the task's name (Harbor's viewer refuses a job whose real path is outside its jobs folder, so links do not work).

Runs are limited to one at a time and `DAILY_TASK_LIMIT` tasks a day (20 by default). `MAX_SCOPE_LEVEL` caps the
breadth and depth a visitor may choose (3 by default), since larger features take much longer. `MAX_ESCALATIONS` and
`MAX_SOLVER_RUNS` cap the escalation rounds (2) and blind attempts per solver model (2); the page starts with escalation off.
The Forge's "All options" dialog sets the rest of `hindsight-forge run`: ambition, a model per step, the solvers, their
agent, the target model and the optional checks. `SITE_MODELS` lists the models a visitor may pick (haiku, sonnet, opus). The Harbor viewers accept only
`GET` requests, because they can also start jobs and AI summaries.

With `DISCORD_WEBHOOK_URL` set, the API posts a line to that Discord channel when someone opens the site: once per
visitor per half hour, at most 30 an hour, and never for bots. The page only calls `/api/visit`, so the webhook URL
stays on the server.

## Deploy on a VM

You need Docker with the Compose plugin, ports 80 and 443 open, and a hostname for the machine. Without a domain,
`<ip-with-dashes>.sslip.io` resolves to the IP, and Caddy gets HTTPS certificates for it.

```bash
git clone https://github.com/Taha0229/Hindsight-Forge.git
cd Hindsight-Forge && cp .env.example .env    # add ANTHROPIC_API_KEY
docker build -t hindsight-forge . && cd ..

git clone https://github.com/Taha0229/Hindsight-Forge-Web.git
cd Hindsight-Forge-Web && cp .env.example .env  # set the paths and addresses
docker compose up -d --build
```

To update: `git pull` in both repos, then `docker compose up -d --build`.

## Run it locally

```bash
docker compose -f docker-compose.yml -f compose.local.yml --env-file .env.local up -d --build
```

`.env.local` takes the same keys as `.env.example`, with `SITE_ADDRESS=http://localhost:8080`,
`HARBOR_TASKS_ADDRESS=http://localhost:8081` and `HARBOR_JOBS_ADDRESS=http://localhost:8082`
(and the same values in `HARBOR_TASKS_URL` and `HARBOR_JOBS_URL`).

For work on the page alone: run the API with uvicorn on port 8000 and `npm run dev` in `web/`, which proxies
`/api` to it.
