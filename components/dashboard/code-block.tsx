"use client";

import { useState } from "react";

export function CodeBlock({ code, copy, copied }: { code: string; copy: string; copied: string }) {
  const [done, setDone] = useState(false);
  return (
    <div className="relative">
      <pre className="m-0 overflow-x-auto rounded-md border border-line bg-surface-100 p-4 pr-20 font-mono text-xs leading-relaxed text-ink">
        {code}
      </pre>
      <button
        type="button"
        onClick={() =>
          navigator.clipboard.writeText(code).then(() => {
            setDone(true);
            setTimeout(() => setDone(false), 1500);
          })
        }
        className="absolute top-2 right-2 rounded-sm border border-line bg-surface-200 px-2.5 py-1 text-xs font-semibold text-ink-muted hover:text-ink"
      >
        {done ? copied : copy}
      </button>
    </div>
  );
}
