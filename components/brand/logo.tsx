import { cn } from "@/lib/utils";

const SIZES = {
  sm: { chip: "size-7 rounded-[8px] text-[13px]", word: "text-base" },
  md: { chip: "size-9 rounded-[10px] text-base", word: "text-xl" },
};

// The mark is typed, not drawn: `>_` on an ink chip, wordmark `tokup_` (spec §7).
export function Logo({ size = "md", wordmark = true }: { size?: keyof typeof SIZES; wordmark?: boolean }) {
  const s = SIZES[size];
  return (
    <span className="flex items-center gap-2.5">
      <span
        aria-hidden
        className={cn("flex shrink-0 items-center justify-center bg-chip font-mono font-bold text-brand-green", s.chip)}
      >
        &gt;_
      </span>
      {wordmark && (
        <span className={cn("whitespace-nowrap font-mono font-bold", s.word)}>
          <span className="text-ink">tokup</span>
          <span className="text-brand-green">_</span>
        </span>
      )}
      {!wordmark && <span className="sr-only">Tokup</span>}
    </span>
  );
}
