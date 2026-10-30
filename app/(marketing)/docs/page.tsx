import type { Metadata } from "next";
import Link from "next/link";
import { Fragment } from "react";
import { Logo } from "@/components/brand/logo";
import { Callout } from "@/components/dashboard/callout";
import { CodeBlock } from "@/components/dashboard/code-block";
import { wrap } from "@/components/marketing/ui";
import { docs, type DocBlock } from "@/lib/i18n/docs";
import { getLang } from "@/lib/i18n/lang";

export const metadata: Metadata = { title: "Docs — Tokup" };

const p = "my-3 text-[15px] leading-relaxed text-ink-muted";
const a = "text-brand-green underline-offset-2 hover:underline";
const code = "rounded-sm bg-surface-200 px-1 py-0.5 font-mono text-[13px] break-words text-ink";

// `code` → mono, **bold** → strong, [label](href) → link. Everything else is plain text.
function Inline({ text }: { text: string }) {
  return text.split(/(`[^`]+`|\*\*[^*]+\*\*|\[[^\]]+\]\([^)]+\))/).map((part, i) => {
    if (part.startsWith("`")) return <code key={i} className={code}>{part.slice(1, -1)}</code>;
    if (part.startsWith("**")) return <strong key={i} className="font-semibold text-ink">{part.slice(2, -2)}</strong>;
    const m = part.match(/^\[([^\]]+)\]\(([^)]+)\)$/);
    if (!m) return <Fragment key={i}>{part}</Fragment>;
    return m[2].startsWith("/") ? (
      <Link key={i} href={m[2]} className={a}>{m[1]}</Link>
    ) : (
      <a key={i} href={m[2]} className={a}>{m[1]}</a>
    );
  });
}

function Block({ b, copy, copied }: { b: DocBlock; copy: string; copied: string }) {
  if ("h3" in b) return <h3 className="mt-6 mb-2 text-base font-semibold text-ink">{b.h3}</h3>;
  if ("code" in b) return <div className="my-4"><CodeBlock code={b.code} copy={copy} copied={copied} /></div>;
  if ("note" in b) return <div className="my-4"><Callout lead={b.note.lead} body={b.note.body} /></div>;
  if ("ul" in b)
    return (
      <ul className="my-3 list-disc space-y-1.5 pl-6 text-[15px] leading-relaxed text-ink-muted">
        {b.ul.map((li) => <li key={li}><Inline text={li} /></li>)}
      </ul>
    );
  return <p className={p}><Inline text={b.p} /></p>;
}

export default async function DocsPage() {
  const t = docs[await getLang()];
  return (
    <main className={`${wrap} max-w-[760px] py-12`}>
      <Link href="/" aria-label={t.homeLabel} className="inline-block"><Logo size="sm" /></Link>
      <h1 className="mt-10 mb-2 text-[32px] font-bold leading-tight text-ink">{t.title}</h1>
      <p className={p}>{t.intro}</p>

      <nav aria-labelledby="toc" className="my-8 rounded-lg border border-line bg-surface-200 p-5">
        <div id="toc" className="mb-2 text-xs uppercase tracking-[0.03em] text-ink-faint">{t.tocLabel}</div>
        <ol className="m-0 list-decimal space-y-1 pl-5 text-[15px] text-ink-muted">
          {t.sections.map((s) => (
            <li key={s.id}><a href={`#${s.id}`} className={a}>{s.title}</a></li>
          ))}
        </ol>
      </nav>

      {t.sections.map((s) => (
        <section key={s.id} id={s.id} className="scroll-mt-8 min-w-0">
          <h2 className="mt-10 mb-3 text-xl font-semibold text-ink">{s.title}</h2>
          {s.blocks.map((b, i) => <Block key={i} b={b} copy={t.copy} copied={t.copied} />)}
        </section>
      ))}
    </main>
  );
}
