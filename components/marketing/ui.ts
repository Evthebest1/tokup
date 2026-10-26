// Shared class strings mirroring the prototype's .wrap / .btn-* / .card / .tag / .field.
export const wrap = "mx-auto w-full max-w-[1200px] px-6 min-[861px]:px-12";
const btn =
  "inline-flex items-center justify-center rounded-md px-6 py-3.5 text-[15px] font-semibold whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-green";
export const btnPrimary = `${btn} bg-brand-green text-on-green hover:bg-brand-green-strong disabled:opacity-60`;
export const btnOutline = `${btn} border border-line text-ink hover:border-ink`;
export const card = "rounded-lg border border-line bg-surface-200";
export const tag = "inline-flex w-fit items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium leading-[1.4]";
export const field =
  "w-full rounded-md border border-line bg-surface-100 px-3.5 py-[11px] text-sm text-ink placeholder:text-ink-faint focus-visible:outline-2 focus-visible:outline-brand-green";
export const h2Lg = "m-0 text-[32px] font-bold leading-[1.1] text-ink sm:text-[40px]";
export const h2Md = "m-0 text-[30px] font-bold leading-[1.15] text-ink sm:text-[36px]";
export const statLabel = "text-xs uppercase tracking-[0.03em] text-ink-faint";
