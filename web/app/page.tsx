"use client";

import { useCallback, useEffect, useState } from "react";
import { Forge } from "@/components/site/forge";
import { SiteFooter, SiteHeader } from "@/components/site/header";
import { Hero } from "@/components/site/hero";
import { Inspector } from "@/components/site/inspector";
import { Library } from "@/components/site/library";
import { Pipeline, RunLocally } from "@/components/site/pipeline";
import { Why } from "@/components/site/why";
import { getJson, scrollToId } from "@/lib/api";
import type { Config, Overview } from "@/lib/types";

const DEFAULT_TASK = "click-write-dl-sort";

export default function Page() {
  const [config, setConfig] = useState<Config | null>(null);
  const [overview, setOverview] = useState<Overview | null>(null);
  const [selected, setSelected] = useState("");
  const [refresh, setRefresh] = useState(0);

  const load = useCallback(() => {
    getJson<Overview>("/api/overview").then((o) => {
      setOverview(o);
      setSelected((current) => current || (o.tasks.some((t) => t.name === DEFAULT_TASK) ? DEFAULT_TASK : o.tasks[0]?.name || ""));
    }).catch(() => undefined);
  }, []);

  useEffect(() => {
    getJson<Config>("/api/config").then(setConfig).catch(() => undefined);
    load();
  }, [load]);

  // Tell the server about this visit once per browser session (it may post to Discord).
  useEffect(() => {
    try {
      if (sessionStorage.getItem("hf-visited")) return;
      sessionStorage.setItem("hf-visited", "1");
    } catch { /* storage blocked: still count the visit */ }
    fetch("/api/visit", {
      method: "POST", keepalive: true, headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ referrer: document.referrer }),
    }).catch(() => undefined);
  }, []);

  const onRunFinished = useCallback(() => {
    load();
    setRefresh((r) => r + 1);
  }, [load]);

  function inspect(name: string) {
    setSelected(name);
    scrollToId("inspector");
  }

  return (
    <>
      <a href="#forge" className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-md focus:bg-card focus:px-3 focus:py-2">
        Skip to the Forge
      </a>
      <SiteHeader />
      <main>
        <Hero overview={overview} videoId={config?.videoId ?? ""} />
        <Forge onRunFinished={onRunFinished} minutesPerTask={config?.minutesPerTask} targets={config?.targets} maxScopeLevel={config?.maxScopeLevel}
          maxEscalations={config?.maxEscalations} maxSolverRuns={config?.maxSolverRuns} runOptions={config?.runOptions} />
        <Library overview={overview} config={config} selected={selected} onInspect={inspect} refresh={refresh} />
        <Inspector overview={overview} config={config} selected={selected} onSelect={setSelected} />
        <Why overview={overview} />
        <Pipeline />
        <RunLocally />
      </main>
      <SiteFooter />
    </>
  );
}
