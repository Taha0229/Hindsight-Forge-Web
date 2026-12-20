"use client";

import { useState } from "react";
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, Check, Copy } from "lucide-react";
import { Button } from "@/components/ui/button";
import { REPO_URL } from "@/lib/api";
import { GitHubMark } from "./brand";
import { Section, SectionHeader } from "./shared";

const FLOW_ALT = "Pipeline flow: 17 steps and the Harbor check run top to bottom. Failed test checks loop back to step 11; failed gates drop the exploration and start a new one.";

const LEGEND = [
  { icon: ArrowDown, tone: "bg-muted text-foreground", title: "Down: yes", text: "The check passed; go to the next step." },
  { icon: ArrowRight, tone: "bg-warn/15 text-warn", title: "Right: fix the tests", text: "Rewrite, add, strengthen or loosen the tests, then re-run every check from the trace." },
  { icon: ArrowLeft, tone: "bg-bad/15 text-bad", title: "Left: drop", text: "Remember the feature and explore a new one." },
  { icon: ArrowUp, tone: "bg-info/15 text-info", title: "Up: escalate", text: "A task the target model always solves goes back to the explorer, which builds a harder feature on top of it, as one new task." },
];

export function Pipeline() {
  return (
    <Section id="pipeline">
      <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)] lg:items-start">
        <div className="lg:sticky lg:top-24">
          <SectionHeader title="A task ships only after every check passes"
            description="Each check passes downward. A failed check sends the tests back to step 11 and re-runs every check after it. The instruction changes only to state a rule a test relies on: the trace and the fairness judge add it, quoting the test. A drop starts a new exploration until enough tasks are accepted or explorations run out." />
          <ul className="space-y-4">
            {LEGEND.map(({ icon: Icon, tone, title, text }) => (
              <li key={title} className="flex gap-3">
                <span className={`grid size-8 shrink-0 place-items-center rounded-md ${tone}`}><Icon className="size-4" /></span>
                <div className="text-sm">
                  <div className="font-medium">{title}</div>
                  <div className="text-muted-foreground">{text}</div>
                </div>
              </li>
            ))}
          </ul>
        </div>
        <figure className="overflow-hidden rounded-lg border bg-card">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/pipeline-flow.svg" className="w-full dark:hidden" width={760} height={1426} loading="lazy" alt={FLOW_ALT} />
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/pipeline-flow-dark.svg" className="hidden w-full dark:block" width={760} height={1426} loading="lazy" alt={FLOW_ALT} />
        </figure>
      </div>
    </Section>
  );
}

function CodeBlock({ title, code, children }: { title: string; code: string; children: React.ReactNode }) {
  const [copied, setCopied] = useState(false);
  async function copy() {
    await navigator.clipboard.writeText(code);
    setCopied(true);
    setTimeout(() => setCopied(false), 1600);
  }
  return (
    <div className="overflow-hidden rounded-lg border bg-terminal">
      <div className="flex items-center justify-between border-b px-4 py-2">
        <h3 className="text-[13px] font-medium">{title}</h3>
        <Button variant="ghost" size="icon-xs" onClick={copy} aria-label={copied ? "Copied" : `Copy: ${title}`}>
          {copied ? <Check className="text-ok" /> : <Copy />}
        </Button>
      </div>
      <pre className="overflow-x-auto p-4 font-mono text-[12.5px] leading-relaxed text-foreground/90">{children}</pre>
    </div>
  );
}

const C = ({ children }: { children: React.ReactNode }) => <span className="text-faint">{children}</span>;
const G = ({ children }: { children: React.ReactNode }) => <span className="text-ok">{children}</span>;

export function RunLocally() {
  const docker = `git clone ${REPO_URL}.git
cd Hindsight-Forge
docker build -t hindsight-forge .
docker run --rm -it --env-file .env \\
  -v /var/run/docker.sock:/var/run/docker.sock \\
  -v "$PWD":"$PWD" -w "$PWD" \\
  hindsight-forge run`;
  return (
    <Section id="run-locally">
      <SectionHeader title="Run it on your machine"
        description={<>You need Docker and an Anthropic API key. One run creates five tasks with their evidence. Every command is in <a className="underline underline-offset-2 hover:text-foreground" href={`${REPO_URL}/blob/main/docs/commands.md`} target="_blank" rel="noopener noreferrer">docs/commands.md</a>.</>}>
        <Button variant="outline" size="lg" className="h-10" asChild>
          <a href={REPO_URL} target="_blank" rel="noopener noreferrer"><GitHubMark className="size-4" />Taha0229/Hindsight-Forge<span className="sr-only">(opens in a new tab)</span></a>
        </Button>
      </SectionHeader>
      <div className="grid gap-4 md:grid-cols-2">
        <CodeBlock title="With Docker" code={docker}>{docker}</CodeBlock>
        <CodeBlock title="With uv" code={"uv sync\ncp .env.example .env\nuv run hindsight-forge run --live\nuv run hindsight-forge dashboard"}>
          {"uv sync\ncp .env.example .env  "}<C># add your key</C>{"\nuv run hindsight-forge run --live\nuv run hindsight-forge dashboard"}
        </CodeBlock>
        <CodeBlock title="Check a task with Harbor"
          code={"harbor run -p tasks/click-write-dl-sort -a oracle -k 1 -o jobs --no-delete -y\nharbor run -p tasks/click-write-dl-sort -a nop -k 1 -o jobs --no-delete -y"}>
          {"harbor run -p tasks/click-write-dl-sort \\\n  -a oracle -k 1 -o jobs --no-delete -y  "}<G># 1.0</G>
          {"\nharbor run -p tasks/click-write-dl-sort \\\n  -a nop -k 1 -o jobs --no-delete -y  "}<G># 0.0</G>
        </CodeBlock>
        <CodeBlock title="Browse with Harbor's viewer" code={"harbor view tasks --tasks\nharbor view jobs"}>
          {"harbor view tasks --tasks  "}<C># task packages</C>{"\nharbor view jobs  "}<C># oracle and nop trials</C>
        </CodeBlock>
        <CodeBlock title="Bigger, deeper features"
          code={"uv run hindsight-forge run --target zod --breadth 3 --depth 3 --live --tasks 1\nuv run hindsight-forge run --model explorer=opus --target-model haiku --live --tasks 1"}>
          {"uv run hindsight-forge run --target zod \\\n  --breadth 3 --depth 3 --live --tasks 1  "}<C># 9 files, ~400 lines</C>
          {"\nuv run hindsight-forge run --model explorer=opus \\\n  --target-model haiku --live --tasks 1  "}<C># Opus builds</C>
        </CodeBlock>
        <CodeBlock title="Inspect one task" code={"uv run hindsight-forge dashboard zod-deep-unknown-keys-policy\nuv run hindsight-forge measure --target zod zod-object-key-count --target-model sonnet"}>
          {"uv run hindsight-forge dashboard \\\n  zod-deep-unknown-keys-policy  "}<C># every check, one task</C>
          {"\nuv run hindsight-forge measure --target zod \\\n  zod-object-key-count --target-model sonnet  "}<C># measure a model</C>
        </CodeBlock>
      </div>
    </Section>
  );
}
