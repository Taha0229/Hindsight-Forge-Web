import { FlaskConical, Gauge, MoveRight, ShieldCheck } from "lucide-react";
import { cn } from "cn";
import type { Overview } from "@/lib/types";
import { Section, SectionHeader } from "./shared";

function Block({ icon: Icon, title, featured, children }: {
  icon: React.ComponentType<{ className?: string }>;
  title: string;
  featured?: boolean;
  children: React.ReactNode;
}) {
  return (
    <article className={cn("flex flex-col gap-4 border bg-card p-6", featured && "border-foreground/70 lg:row-span-2")}>
      <div className="flex items-center gap-3">
        <span className={cn("grid size-8 shrink-0 place-items-center border", featured ? "bg-primary text-primary-foreground" : "bg-muted")}>
          <Icon className="size-4" />
        </span>
        <h3 className="text-base font-semibold">{title}</h3>
      </div>
      <div className="space-y-3 text-sm leading-relaxed text-muted-foreground">{children}</div>
    </article>
  );
}

function Point({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <li className="border-l-2 border-border pl-3">
      <span className="font-medium text-foreground">{title}</span> {children}
    </li>
  );
}

export function Why({ overview }: { overview: Overview | null }) {
  const t = overview?.tiles;
  const numbers: [string, string][] = [
    ["0", "human annotations"],
    ["6", "checks per task"],
    [t ? `${t.killed}/${t.mutants}` : "–", "mutants caught"],
    [t ? `${t.harborOk}/${t.tasks}` : "–", "pass Harbor oracle and nop"],
  ];
  return (
    <Section id="why">
      <SectionHeader title="Why Hindsight Forge"
        description="Most task generators break working code to make a task. Hindsight Forge builds something new, then writes down exactly what it proved." />

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.25fr)] lg:grid-rows-[auto_auto]">
        <Block icon={MoveRight} title="Forwards, not backwards">
          <p>
            The leading generators run code backwards. SWE-smith injects bugs into working code, FeatureBench deletes
            features that tests cover, and SWE-gen reverses merged pull requests. All three start from a modified
            repository, which this challenge forbids.
          </p>
          <p>
            <span className="text-foreground">Hindsight Forge runs forwards.</span> An agent adds new capability to the real,
            unmodified commit, and the task is written afterwards from what the code measurably does.
          </p>
        </Block>

        <Block icon={Gauge} title="A factory for RL playgrounds" featured>
          <p>
            Each task is a sandboxed environment with a reward a program computes: the share of feature tests that pass,
            and 0 if any existing test breaks. There&apos;s no learned judge and no human grader.
          </p>
          <ul className="space-y-3.5">
            <Point title="Built for group-based RL.">
              GRPO and its successors (DAPO, Dr. GRPO, GSPO) sample several attempts per task and learn from how those
              attempts differ. Partial credit gives that signal before any attempt fully succeeds. Each task also ships
              with a measured solve rate, so a trainer can keep the tasks a model sometimes solves and drop the ones it
              always or never solves, which is the filter DAPO applies.
            </Point>
            <Point title="Hack-tested before it ships.">
              Mutants prove the tests catch near-misses. A red team hunts for shortcuts. A planted{" "}
              <code className="bg-muted px-1 py-0.5 text-[12px] text-foreground">conftest.py</code> tries to force every test
              to pass. Blind solvers confirm the instruction alone is enough.
            </Point>
            <Point title="Fresh, not memorised.">
              The feature isn&apos;t in the repository&apos;s later history, so a model can&apos;t recall the answer from its training data.
            </Point>
            <Point title="Harder on demand.">
              Breadth and depth set how much code a feature must change and how far down the code&apos;s layers it must
              reach, measured in code. A task the target model always solves goes back to the explorer to grow.
            </Point>
            <Point title="Diverse by design.">
              A memory of accepted features steers the explorer elsewhere, and a diversity gate rejects near-duplicates,
              so each run adds new ground rather than variations.
            </Point>
          </ul>
        </Block>

        <Block icon={FlaskConical} title="Every requirement is a measured fact">
          <p>
            Each requirement is a probe that is false before the change and true after it, so the instruction never
            promises behaviour the code doesn&apos;t have.
          </p>
          <p>
            Weak tests are caught and rewritten automatically while the task is being made. They aren&apos;t discovered later
            by a model in training.
          </p>
        </Block>
      </div>

      <dl className="mt-4 grid grid-cols-2 gap-px overflow-hidden border bg-border md:grid-cols-4">
        {numbers.map(([value, label]) => (
          <div key={label} className="flex items-baseline gap-3 bg-background px-5 py-4">
            <dd className="font-mono text-2xl font-semibold tabular-nums">{value}</dd>
            <dt className="text-xs leading-snug text-muted-foreground">{label}</dt>
          </div>
        ))}
      </dl>
      <p className="mt-3 flex items-center gap-2 text-xs text-muted-foreground">
        <ShieldCheck className="size-3.5 text-ok" />Live numbers from the task library above.
      </p>
    </Section>
  );
}
