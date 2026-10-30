import { Fragment } from "react";

const code = "rounded-sm bg-surface-200 px-1 py-0.5 font-mono text-[12.5px] break-words text-ink";

// An attention note that must not be skimmed past (same "!" mark as the hero
// alert). Yellow = attention per the brand: on the border and mark only, text
// stays ink for contrast. `code` in body renders mono.
export function Callout({ lead, body }: { lead: string; body: string }) {
  return (
    <div role="note" className="flex items-start gap-2.5 rounded-md border border-brand-yellow bg-surface-300 p-3">
      <span aria-hidden className="shrink-0 font-mono font-bold text-brand-yellow">!</span>
      <p className="m-0 text-[13px] leading-[1.5] text-ink-muted">
        <strong className="font-semibold text-ink">{lead}</strong>{" "}
        {body.split(/(`[^`]+`)/).map((part, i) =>
          part.startsWith("`") ? <code key={i} className={code}>{part.slice(1, -1)}</code> : <Fragment key={i}>{part}</Fragment>,
        )}
      </p>
    </div>
  );
}
