export type TargetInfo = { name: string; ref: string; language: string };

export type Config = {
  harborTasksUrl: string; harborJobsUrl: string; videoId: string; repoUrl: string; minutesPerTask: number;
  targets?: TargetInfo[]; maxScopeLevel?: number; maxEscalations?: number; maxSolverRuns?: number;
  runOptions?: RunOptionsInfo;
};

/** What a run may be given beyond its target and task count, and the pipeline's default for each. */
export type RunOptionsInfo = {
  steps: { name: string; about: string }[]; models: string[]; ambitions: string[]; agents: string[]; checks: string[];
  defaults: { model: string; solvers: string[]; solverRuns: number; solverAgent: string; ambition: string; targetModel: string };
};

/** A run's choices; an empty value keeps the pipeline's default. */
export type RunChoices = {
  breadth: number; depth: number; escalate: number; solverRuns: number; ambition: string;
  models: Record<string, string>; solvers: string[] | null; solverAgent: string; targetModel: string; skip: string[];
};

/** Breadth and depth of a feature, measured in code: lines and files changed, and the deepest layer reached (0-3). */
export type Scope = { files: number; lines: number; depth: number };

export type ScopeDetail = Scope & {
  root: string;
  layers: { interface: string[]; middle: string[]; core: string[] };
  linesByFile: { file: string; lines: number }[];
};

export type TaskRow = {
  n: number;
  name: string;
  slug: string;
  title: string;
  files: string[];
  scope: Scope | null;
  f2p: number;
  oracle: number | null;
  nop: number | null;
  upstreamNew: boolean;
  mutants: string;
  redTeam: "held" | "hacked" | null;
  solvers: string[];
  target: Target | null;
  retries: number;
};

export type Target = {
  model: string; mean: number; label: "easy" | "medium" | "hard" | "unsolved"; rewards: number[];
  learnable: boolean; agent: string; self: boolean;
};

export type Overview = {
  meta: { repo: string; commit: string; harbor: string; pipeline: string; solvers: string[]; solverRuns: number };
  tiles: {
    tasks: number; runs: number; files: number; f2p: number; p2p: number;
    killed: number; mutants: number; harborOk: number;
    selfSolve: number | null; learnable: number; measured: number;
  };
  tasks: TaskRow[];
  variation: { file: string; count: number }[];
  interfaces: number;
  failures: { kind: string; who: string; what: string }[];
  failureSummary: { kind: string; count: number }[];
};

export type TaskDetail = {
  name: string;
  slug: string;
  title: string;
  package: string;
  commit: string;
  baseRef: string;
  runId: string;
  files: string[];
  instructionHtml: string;
  facts: { id: string; statement: string; s0: string; s1: string }[];
  harbor: { oracle?: number; nop?: number };
  f2p: number;
  p2p: number;
  upstream: { mainCommit: string; passingOnMain: number; verdict: string };
  redTeam: { shortcutFound: boolean | null; reward: number | null; conftestReward: number | null; judge: string };
  mutation: { score: string; mutants: { description: string; valid: boolean; killed: boolean }[] };
  solver: { difficulty: string; agent: string; runs: { model: string; reward: number | null; fairness: string | null }[] };
  target: Target | null;
  scope: ScopeDetail | null;
  trace: { tests: number; traced: number; added: string[]; loosened: string[] } | null;
  escalatedFrom: { slug: string; title: string; mean: number | null } | null;
  events: { text: string; repair: boolean }[];
  harborJobs: { oracle: string | null; nop: string | null };
};

export type Step = {
  node: string;
  number: string;
  label: string;
  status?: "running" | "done" | "error";
  runs?: number;
  result?: string;
};

export type RunState = {
  status: "idle" | "starting" | "running" | "finished" | "failed";
  runId: string | null;
  goal: number;
  maxExplorations: number;
  started: number | null;
  finished: number | null;
  exitCode: number | null;
  error: string | null;
  steps: Step[];
  tally: {
    accepted?: string[];
    dropped?: { slug: string | null; attempt: number; reason: string }[];
    explorations?: number;
    attempt?: { number: number; slug: string; title: string; events: string[] } | null;
  };
  target: string | null;
  baseRef: string | null;
  baseCommit: string | null;
  options: ({ target: string } & Partial<RunChoices>) | null;
  log: { time: number; level: string; message: string }[];
  raw: string[];
  limits: { limit: number; used: number; left: number; maxPerRun: number };
  version: number;
};
