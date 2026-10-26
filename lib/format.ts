// Number formatting for data cells (mono). Dollar amounts stay US-formatted in
// both languages, as in the prototype, so columns of money read the same.
export function usd(n: number) {
  if (n > 0 && n < 0.01) return "<$0.01";
  const digits = Math.abs(n) >= 100 ? 0 : 2;
  return "$" + n.toLocaleString("en-US", { minimumFractionDigits: digits, maximumFractionDigits: digits });
}

export function compact(n: number) {
  if (n >= 1e9) return (n / 1e9).toFixed(1).replace(/\.0$/, "") + "B";
  if (n >= 1e6) return (n / 1e6).toFixed(1).replace(/\.0$/, "") + "M";
  if (n >= 1e3) return (n / 1e3).toFixed(n >= 1e4 ? 0 : 1).replace(/\.0$/, "") + "K";
  return String(Math.round(n));
}

export function dateTime(d: string | Date, lang: "en" | "fr") {
  return new Date(d).toLocaleString(lang === "fr" ? "fr-FR" : "en-US", {
    month: "short", day: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "UTC",
  }) + " UTC";
}
