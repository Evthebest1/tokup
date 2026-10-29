"use client";

import { useEffect, useRef, useState } from "react";
import type { SiteCopy } from "@/lib/i18n/site";
import { cn } from "@/lib/utils";
import motion from "./motion.module.css";
import { card, tag } from "./ui";

const tagGreen = cn(tag, "bg-surface-300 text-brand-green-strong");
const label = "mb-2.5 text-xs font-medium text-ink-faint";

const SAVED = 86; // a solo developer's month, not a team's
const bars = [
  { tool: "Opus", pct: "72%", color: "bg-brand-green", value: "$312" },
  { tool: "Sonnet", pct: "44%", color: "bg-brand-yellow", value: "$148" },
  { tool: "Haiku", pct: "26%", color: "bg-brand-orange", value: "$21" },
];
// Fixed order (no randomness) so the server and client render the same first frame.
const sessions = [
  // Claude Code only: the one tool Tokup ingests today.
  ["payments-api", "opus", "$0.42"],
  ["web-app", "sonnet", "$0.08"],
  ["cli", "sonnet", "$0.17"],
  ["payments-api", "sonnet", "$0.11"],
  ["web-app", "haiku", "$0.02"],
  ["cli", "haiku", "$0.04"],
  ["web-app", "opus", "$0.36"],
  ["payments-api", "opus", "$1.12"],
];
const FEED_ROWS = 3;

const reducedMotion = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

function useCountUp(target: number) {
  const [value, setValue] = useState(0);
  useEffect(() => {
    if (reducedMotion()) return setValue(target);
    let raf = 0;
    const start = performance.now() + 200;
    const step = (now: number) => {
      const p = Math.min(Math.max((now - start) / 1200, 0), 1);
      setValue(Math.round(target * (1 - (1 - p) ** 3)));
      if (p < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [target]);
  return value;
}

// Newest session sequence number; a new one arrives every 3.5s while the card is on screen.
function useFeed(cardRef: React.RefObject<HTMLDivElement | null>) {
  const [head, setHead] = useState(FEED_ROWS - 1);
  useEffect(() => {
    const el = cardRef.current;
    if (!el || reducedMotion()) return;
    let onScreen = true;
    const io = new IntersectionObserver(([e]) => { onScreen = e.isIntersecting; });
    io.observe(el);
    const id = setInterval(() => {
      if (onScreen && !document.hidden) setHead((h) => h + 1);
    }, 3500);
    return () => { clearInterval(id); io.disconnect(); };
  }, [cardRef]);
  return head;
}

export function HeroCard({ t }: { t: SiteCopy }) {
  const ref = useRef<HTMLDivElement>(null);
  const saved = useCountUp(SAVED);
  const head = useFeed(ref);
  const firstRender = head === FEED_ROWS - 1;

  return (
    <div className={cn(motion.load, "relative isolate")}>
      <div className={motion.blob} aria-hidden />
      <div className={motion.float}>
        <div ref={ref} className={cn(card, "flex flex-col gap-5 p-6")}>
          <div className="flex items-start justify-between gap-3">
            <div>
              <div className="mb-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs font-medium text-ink-faint">
                {t.savedThisMonth}
                <span className="inline-flex items-center gap-1.5 text-brand-green-strong">
                  <span className="relative flex size-1.5">
                    <span className="absolute inset-0 animate-ping rounded-full bg-brand-green opacity-60 motion-reduce:animate-none" />
                    <span className="relative size-1.5 rounded-full bg-brand-green" />
                  </span>
                  {t.live}
                </span>
              </div>
              <div className="font-mono text-2xl font-semibold text-brand-green tabular-nums">
                <span aria-hidden>${saved.toLocaleString("en-US")}</span>
                <span className="sr-only">${SAVED.toLocaleString("en-US")}</span>
              </div>
            </div>
            <div className={cn(tagGreen, "shrink-0 whitespace-nowrap")}>
              <span className="font-mono">↓ 18%</span> {t.vsLastMonth}
            </div>
          </div>
          <div className="h-px bg-line" />
          <div>
            <div className={label}>{t.spendByTool}</div>
            <div className="flex flex-col gap-2.5">
              {bars.map((b, i) => (
                <div key={b.tool} className="flex items-center gap-2.5">
                  <span className="w-[86px] shrink-0 text-[13px] text-ink">{b.tool}</span>
                  <div className="h-2 flex-1 overflow-hidden rounded-full bg-surface-300">
                    <div className={cn("h-full", motion.growX, b.color)}
                      style={{ width: b.pct, "--d": "300ms", "--i": i } as React.CSSProperties} />
                  </div>
                  <span className="w-[54px] text-right font-mono text-xs text-ink-muted">{b.value}</span>
                </div>
              ))}
            </div>
          </div>
          <div className="h-px bg-line" />
          <div aria-hidden>
            <div className={label}>{t.latestSessions}</div>
            <div className="flex flex-col gap-2">
              {Array.from({ length: FEED_ROWS }, (_, pos) => {
                const seq = head - pos;
                const [tool, model, cost] = sessions[seq % sessions.length];
                return (
                  <div key={seq} className={cn("flex items-center gap-2.5 text-[13px]", motion.slideIn)}
                    style={{ "--d": firstRender ? "700ms" : "0ms", "--i": firstRender ? pos : 0 } as React.CSSProperties}>
                    <span className="w-[86px] shrink-0 text-ink">{tool}</span>
                    <span className="flex-1 truncate font-mono text-xs text-ink-faint">{model}</span>
                    <span className="font-mono text-xs text-ink-muted">{cost}</span>
                  </div>
                );
              })}
            </div>
          </div>
          <div className={cn("flex items-start gap-2.5 rounded-md bg-surface-300 p-3", motion.slideIn)}
            style={{ "--d": "1400ms" } as React.CSSProperties}>
            <span className="shrink-0 font-mono font-bold text-brand-yellow">!</span>
            <span className="text-[13px] leading-[1.45] text-ink-muted">{t.heroAlert}</span>
          </div>
        </div>
      </div>
    </div>
  );
}
