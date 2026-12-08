"use client";

import { useEffect, useState } from "react";
import { getJson } from "@/lib/api";

export type View = "web" | "terminal";

export function ViewToggle({ value, onChange, label }: { value: View; onChange: (v: View) => void; label: string }) {
  return (
    <div className="seg" role="group" aria-label={label}>
      <button aria-pressed={value === "web"} onClick={() => onChange("web")}>Web view</button>
      <button aria-pressed={value === "terminal"} onClick={() => onChange("terminal")}>Terminal view</button>
    </div>
  );
}

/** The CLI dashboard as Rich renders it, exported to HTML by the API (Rich escapes all text). */
export function TerminalHtml({ path, refresh }: { path: string; refresh?: number }) {
  const [html, setHtml] = useState<string>("");
  const [error, setError] = useState<string>("");
  useEffect(() => {
    let live = true;
    getJson<{ html: string }>(path)
      .then((r) => live && setHtml(r.html))
      .catch((e) => live && setError(String(e)));
    return () => {
      live = false;
    };
  }, [path, refresh]);
  if (error) return <div className="terminal"><pre className="term">{error}</pre></div>;
  return <div className="terminal" dangerouslySetInnerHTML={{ __html: html || '<pre class="term">Loading…</pre>' }} />;
}
