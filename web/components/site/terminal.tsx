"use client";

import { useEffect, useState } from "react";
import { Skeleton } from "@/components/ui/skeleton";
import { getJson } from "@/lib/api";

/** The CLI dashboard as Rich renders it, exported to HTML by the API (Rich escapes all text). */
export function TerminalHtml({ path, refresh }: { path: string; refresh?: number }) {
  const [html, setHtml] = useState("");
  const [error, setError] = useState("");
  useEffect(() => {
    let live = true;
    getJson<{ html: string }>(path)
      .then((r) => live && setHtml(r.html))
      .catch((e) => live && setError(String(e)));
    return () => {
      live = false;
    };
  }, [path, refresh]);
  if (error) return <div className="terminal"><pre className="term text-bad">{error}</pre></div>;
  if (!html) return <Skeleton className="h-96 w-full rounded-md" />;
  return <div className="terminal" dangerouslySetInnerHTML={{ __html: html }} />;
}
