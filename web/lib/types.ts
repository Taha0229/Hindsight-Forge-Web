export type Config = { harborTasksUrl: string; harborJobsUrl: string; videoId: string; repoUrl: string; minutesPerTask: number };

export type TaskRow = {
  n: number;
  name: string;
  slug: string;
  title: string;
  files: string[];
  f2p: number;
  oracle: number | null;
  nop: number | null;
  upstreamNew: boolean;
  mutants: string;
  redTeam: "held" | "hacked" | null;
  solvers: string[];
  retries: number;
};

export type Overview = {
  meta: { repo: string; commit: string; harbor: string; pipeline: string; solvers: string[]; solverRuns: number };
  tiles: {
    tasks: number; runs: number; files: number; f2p: number; p2p: number;
    killed: number; mutants: number; harborOk: number;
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
  solver: { difficulty: string; runs: { model: string; reward: number; fairness: string | null }[] };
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
  log: { time: number; level: string; message: string }[];
  raw: string[];
  limits: { limit: number; used: number; left: number; maxPerRun: number };
  version: number;
};
