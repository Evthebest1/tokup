import Link from "next/link";
import { Logo } from "@/components/brand/logo";
import { LangToggle, ThemeToggle } from "@/components/brand/toggles";
import type { Lang } from "@/lib/i18n/lang";
import type { SiteCopy } from "@/lib/i18n/site";
import { cn } from "@/lib/utils";
import { ContactForm } from "./contact-form";
import { HeroCard } from "./hero-card";
import marquee from "./marquee.module.css";
import motion from "./motion.module.css";
import { Reveal } from "./reveal";
import { RoiCalculator } from "./roi-calculator";
import { SiteHeader } from "./site-header";
import { ToolLogo, type ToolLogoName } from "./tool-logos";
import { btnOutline, btnPrimary, card, h2Lg, h2Md, tag, wrap } from "./ui";

type P = { t: SiteCopy };

const tagGreen = cn(tag, "bg-surface-300 text-brand-green-strong");
const navLink = "text-sm font-medium text-ink-muted hover:text-brand-green";
const band = "w-full border-y border-line bg-surface-200 py-[88px]";
const lead = "m-0 text-base leading-normal text-ink-muted";
const hoverLift = "transition-[translate,border-color] duration-200 hover:-translate-y-0.5 hover:border-brand-green motion-reduce:hover:translate-y-0";
const at = (i: number, d?: string) => ({ "--i": i, "--d": d }) as React.CSSProperties;
/** Renders *phrase* segments of a copy string as scroll-triggered highlights. */
const hl = (text: string) =>
  text.split("*").map((part, i) => (i % 2 ? <Reveal key={i} as="span" className={motion.hl}>{part}</Reveal> : part));
const Prompt = () => <span className="font-mono font-bold text-brand-green">&gt;_</span>;

function Icon({ children, size = 20, className = "text-brand-green" }: { children: React.ReactNode; size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}
      className={cn("shrink-0", className)} aria-hidden>
      {children}
    </svg>
  );
}

function SectionIntro({ tagText, title, sub, centered }: { tagText: string; title: string; sub: string; centered?: boolean }) {
  return (
    <div className={cn("mb-12", centered ? "mx-auto max-w-[560px] text-center" : "max-w-[640px]")}>
      <div className={cn(tagGreen, "mb-4")}>{tagText}</div>
      <h2 className={cn(h2Lg, "mb-3")}>{hl(title)}</h2>
      <p className={lead}>{sub}</p>
    </div>
  );
}

function Bullets({ items }: { items: string[] }) {
  return (
    <ul className="m-0 flex list-none flex-col gap-3 p-0">
      {items.map((b) => (
        <li key={b} className="flex gap-2.5 text-sm text-ink">
          <Prompt />
          {b}
        </li>
      ))}
    </ul>
  );
}

/* ---------------- Header ---------------- */
function Header({ t, lang }: P & { lang: Lang }) {
  return (
    <SiteHeader>
      <div className={cn(wrap, "flex h-[72px] flex-nowrap items-center justify-between gap-3 max-sm:px-4 sm:gap-4")}>
        <Link href="/" className="shrink-0" aria-label="Tokup">
          <span className="hidden sm:block"><Logo /></span>
          <span className="sm:hidden"><Logo size="sm" /></span>
        </Link>
        <nav className="hidden shrink-0 flex-nowrap items-center gap-6 whitespace-nowrap lg:flex">
          <a href="#pillars" className={navLink}>{t.navProduct}</a>
          <a href="#roi" className={navLink}>{t.navRoi}</a>
          <a href="#pricing" className={navLink}>{t.navPricing}</a>
          <Link href="/docs" className={navLink}>{t.navDocs}</Link>
        </nav>
        <div className="flex shrink-0 flex-nowrap items-center gap-2 whitespace-nowrap sm:gap-2.5">
          <LangToggle lang={lang} label={t.langToggleLabel} />
          <ThemeToggle label={t.themeToggleLabel} />
          <Link href="/sign-in" className="hidden px-1.5 py-2.5 text-sm font-semibold text-ink hover:text-brand-green sm:inline">
            {t.signIn}
          </Link>
          <Link href="/sign-up"
            className="rounded-[8px] bg-[#1c2420] px-3 py-2.5 text-[13px] font-semibold whitespace-nowrap text-white hover:bg-[#29251c] sm:px-[18px] sm:text-sm">
            {t.headerCta}
          </Link>
        </div>
      </div>
    </SiteHeader>
  );
}

/* ---------------- Hero ---------------- */
function Hero({ t }: P) {
  return (
    <section className="w-full overflow-x-clip pt-14 pb-[72px] sm:pt-[88px]">
      <div className={cn(wrap, "flex flex-wrap items-center gap-14")}>
        <div className="flex min-w-0 flex-[1_1_480px] flex-col gap-6">
          <div className={tagGreen}>
            <span className="font-mono font-bold">&gt;_</span> {t.heroEyebrow}
          </div>
          <h1 className="m-0 text-[40px] leading-[1.05] font-bold tracking-[-0.5px] text-ink sm:text-[56px]">{hl(t.heroHeadline)}</h1>
          <p className="m-0 max-w-[480px] text-base leading-normal text-ink-muted">{t.heroSub}</p>
          <div className="mt-2 flex flex-wrap gap-3">
            <Link href="/sign-up" className={btnPrimary}>{t.startFree}</Link>
            <a href="#pillars" className={btnOutline}>{t.heroCta2}</a>
          </div>
          <div className="mt-3 flex flex-wrap gap-6 text-[13px] text-ink-faint">
            <span>{t.heroNote1}</span>
            <span>{t.heroNote2}</span>
            <span>{t.heroNote3}</span>
          </div>
        </div>

        <div className="min-w-0 flex-[1_1_440px]">
          <HeroCard t={t} />
        </div>
      </div>
    </section>
  );
}

/* ---------------- Pain quotes marquee ---------------- */
function PainQuotes({ t }: P) {
  const quotes = [
    [t.q1, t.q1Who], [t.q2, t.q2Who], [t.q3, t.q3Who],
    [t.q4, t.q4Who], [t.q5, t.q5Who], [t.q6, t.q6Who],
  ];
  const set = (dup: boolean) => (
    <div className={cn(marquee.set, dup && marquee.duplicate)} aria-hidden={dup || undefined}>
      {quotes.map(([q, who]) => (
        <figure key={who} className={cn(card, "m-0 flex w-[340px] shrink-0 flex-col gap-3.5 p-[22px]")}>
          <blockquote className="m-0 text-sm leading-normal text-ink">{q}</blockquote>
          <figcaption className="text-xs text-ink-faint">{who}</figcaption>
        </figure>
      ))}
    </div>
  );
  return (
    <section className="w-full overflow-hidden border-y border-line pt-12 pb-14">
      <div className={cn(wrap, "mb-7")}>
        <h2 className="m-0 mb-1.5 text-2xl font-bold text-ink">{t.painHeadline}</h2>
        <p className="m-0 max-w-[560px] text-sm text-ink-muted">{t.painSub}</p>
      </div>
      <div className={marquee.viewport}>
        <div className={marquee.track}>
          {set(false)}
          {set(true)}
        </div>
      </div>
    </section>
  );
}

/* ---------------- Logo strip ---------------- */
function LogoStrip({ t }: P) {
  const tools: [ToolLogoName, string][] = [
    ["Claude Code", "Claude Code"], ["Codex CLI", "Codex CLI"], ["Cursor", "Cursor"],
    ["Windsurf", "Windsurf"], ["Gemini CLI", "Gemini CLI"], ["MCP", t.plusMcp],
  ];
  return (
    <section className="w-full border-y border-line bg-surface-200 py-12">
      <div className={cn(wrap, "flex flex-col items-center gap-5 text-center")}>
        <span className="text-sm font-semibold tracking-[0.04em] text-ink-muted uppercase">{t.worksWith}</span>
        <div className="flex flex-wrap justify-center gap-3">
          {tools.map(([logo, label], i) => (
            <span key={label}
              className={cn(
                "inline-flex items-center gap-2.5 rounded-full border px-4 py-2.5 text-[15px] font-semibold",
                // Claude Code and Codex CLI are wired up today (worksWithNote); the rest read as roadmap.
                i < 2 ? "border-brand-green bg-surface-100 text-ink"
                  : i === tools.length - 1 ? "border-dashed border-line bg-surface-100 text-ink-muted"
                  : "border-line bg-surface-100 text-ink-muted",
              )}>
              <ToolLogo name={logo} />
              {label}
              {i === 0 && <span className="size-2 rounded-full bg-brand-green" aria-hidden />}
            </span>
          ))}
        </div>
        <span className="text-sm text-ink-muted">{t.worksWithNote}</span>
      </div>
    </section>
  );
}

/* ---------------- Pillars ---------------- */
function Pillars({ t }: P) {
  // Each pillar gets its own brand accent; Intervene is filled solid because it's the one that acts.
  const pillars = [
    { tone: "bg-brand-green/12 text-brand-green", title: t.observeTitle, body: t.observeBody, icon: <><circle cx="12" cy="12" r="3" /><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7Z" /></> },
    { tone: "bg-brand-yellow/18 text-brand-yellow", title: t.diagnoseTitle, body: t.diagnoseBody, icon: <><path d="M12 2v4M12 18v4M4.9 4.9l2.8 2.8M16.3 16.3l2.8 2.8M2 12h4M18 12h4M4.9 19.1l2.8-2.8M16.3 7.7l2.8-2.8" /><circle cx="12" cy="12" r="4" /></> },
    { tone: "bg-brand-orange/14 text-brand-orange", title: t.aggregateTitle, body: t.aggregateBody, icon: <><rect x="3" y="11" width="4" height="10" /><rect x="10" y="6" width="4" height="15" /><rect x="17" y="3" width="4" height="18" /></> },
    { tone: "bg-brand-green text-on-green", title: t.intervTitle, body: t.intervBody, icon: <path d="M13 2 4 14h6l-1 8 9-12h-6l1-8Z" /> },
  ];
  return (
    <section id="pillars" className="w-full scroll-mt-4 py-[88px]">
      <div className={wrap}>
        <SectionIntro tagText={t.productTag} title={t.pillarsHeadline} sub={t.pillarsSub} />
        {/* Grid, not flex-wrap: four 260px-basis cards overflow the 1104px column and orphan the 4th. */}
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {pillars.map((p) => (
            <div key={p.title} className={cn(card, hoverLift, "flex min-w-0 flex-col gap-3.5 p-7")}>
              <div className={cn("flex size-10 items-center justify-center rounded-md", p.tone)}>
                <Icon className="">{p.icon}</Icon>
              </div>
              <h3 className="m-0 text-lg font-semibold text-ink">{p.title}</h3>
              <p className="m-0 text-sm leading-normal text-ink-muted">{p.body}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

/* ---------------- Fleet ---------------- */
const fleetRows = [
  // The two tools Tokup ingests today, by model (sample numbers).
  { tool: "Claude Code · Opus", adoption: "82%", spend: "$2,190", trend: "↓ 12%", color: "text-brand-green" },
  { tool: "Claude Code · Sonnet", adoption: "64%", spend: "$640", trend: "↓ 3%", color: "text-brand-green" },
  { tool: "Codex · GPT-6 Sol", adoption: "41%", spend: "$1,340", trend: "↑ 6%", color: "text-brand-orange" },
  { tool: "Codex · GPT-6 Luna", adoption: "29%", spend: "$90", trend: "↓ 2%", color: "text-brand-green" },
];

function Fleet({ t }: P) {
  const envs = [
    { title: t.envWorkstations, sub: t.envWorkstationsSub, icon: <><rect x="2" y="4" width="20" height="13" rx="2" /><path d="M8 21h8M12 17v4" /></> },
    { title: t.envHosted, sub: t.envHostedSub, icon: <path d="M18 10h-1.26A8 8 0 1 0 9 20h9a5 5 0 0 0 0-10Z" /> },
  ];
  return (
    <section id="fleet" className={cn(band, "scroll-mt-4")}>
      <div className={cn(wrap, "flex flex-wrap items-center gap-14")}>
        <div className="flex min-w-0 flex-[1_1_420px] flex-col gap-5">
          <div className={cn(tag, "bg-surface-300 text-brand-orange")}>{t.fleetTag}</div>
          <h2 className={h2Md}>{hl(t.fleetHeadline)}</h2>
          <p className={lead}>{t.fleetSub}</p>
          <div className="flex flex-wrap gap-3">
            {envs.map((e) => (
              <div key={e.title} className="flex flex-[1_1_220px] items-center gap-2.5 rounded-md bg-surface-300 px-3.5 py-2.5">
                <Icon size={18}>{e.icon}</Icon>
                <div>
                  <div className="text-[13px] font-semibold text-ink">{e.title}</div>
                  <div className="text-xs text-ink-faint">{e.sub}</div>
                </div>
              </div>
            ))}
          </div>
          <Bullets items={[t.fleetBullet1, t.fleetBullet2, t.fleetBullet3]} />
        </div>
        <Reveal className="min-w-0 flex-[1_1_460px]">
          <div className={cn(card, "overflow-hidden")}>
            <div className="flex gap-2 bg-surface-300 px-5 py-3.5 text-xs font-semibold text-ink-muted">
              <span className="flex-[2]">{t.colTool}</span>
              <span className="flex-1 text-right">{t.colAdoption}</span>
              <span className="flex-1 text-right">{t.colSpend}</span>
              <span className="flex-1 text-right">{t.colTrend}</span>
            </div>
            {fleetRows.map((r, i) => (
              <div key={r.tool} className={cn("flex items-center gap-2 border-t border-line px-5 py-3.5 text-sm text-ink", motion.slideIn)} style={at(i, "150ms")}>
                <span className="flex-[2] font-medium">{r.tool}</span>
                <span className="flex-1 text-right font-mono text-ink-muted">{r.adoption}</span>
                <span className="flex-1 text-right font-mono">{r.spend}</span>
                <span className={cn("flex-1 text-right", r.trend && "font-mono", r.color)}>{r.trend ?? t.needsReview}</span>
              </div>
            ))}
          </div>
        </Reveal>
      </div>
    </section>
  );
}

/* ---------------- "Couldn't I just..." ---------------- */
function WhyNot({ t }: P) {
  const items = [[t.why1Q, t.why1A], [t.why2Q, t.why2A], [t.why3Q, t.why3A]];
  return (
    <section className={band}>
      <div className={wrap}>
        <SectionIntro centered tagText={t.whyNotTag} title={t.whyNotHeadline} sub={t.whyNotSub} />
        <Reveal className="flex flex-wrap items-stretch gap-6">
          {items.map(([q, a], i) => (
            <div key={q} style={at(i)}
              className={cn(card, hoverLift, motion.dealIn, "relative flex min-w-0 flex-[1_1_300px] flex-col gap-3 overflow-hidden p-7 sm:min-w-[260px]")}>
              {/* Accent sweeps across once the card has landed. */}
              <span className={cn("absolute inset-x-0 top-0 h-[3px] bg-brand-green", motion.growX)} style={at(0, `${600 + i * 150}ms`)} aria-hidden />
              <h3 className="m-0 flex items-start gap-2.5 text-base font-semibold text-ink">
                <span className={cn(motion.pop, "mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full bg-signal-red/12 text-signal-red")}
                  style={at(0, `${600 + i * 150}ms`)} aria-hidden>
                  <svg width={10} height={10} viewBox="0 0 10 10" stroke="currentColor" strokeWidth={2} strokeLinecap="round"><path d="M2 2l6 6M8 2 2 8" /></svg>
                </span>
                {q}
              </h3>
              <p className="m-0 grow text-sm leading-[1.55] text-ink-muted">{a}</p>
            </div>
          ))}
        </Reveal>
      </div>
    </section>
  );
}

/* ---------------- Budgets & forecasting ---------------- */
const forecastBars = [
  { h: "40%", c: "bg-surface-300" },
  { h: "55%", c: "bg-surface-300" },
  { h: "68%", c: "bg-surface-300" },
  { h: "80%", c: "bg-surface-300" },
  { h: "96%", c: "bg-brand-orange" },
  { h: "108%", c: "bg-brand-orange opacity-55" },
];

function Budgets({ t }: P) {
  return (
    <section className="w-full py-[88px]">
      <div className={cn(wrap, "flex flex-wrap items-center gap-14")}>
        <Reveal className="min-w-0 flex-[1_1_460px]">
          <div className={cn(card, "p-6")}>
            <div className="mb-[18px] flex flex-wrap items-baseline justify-between gap-3">
              <div>
                <div className="text-xs font-medium text-ink-faint">{t.budgetLabel}</div>
                <div className="font-mono text-xl font-semibold text-ink">
                  $300 <span className="text-sm font-medium text-ink-faint">{t.cap}</span>
                </div>
              </div>
              <div className={cn(tag, "bg-surface-300 text-brand-yellow")}>{t.onTrack}</div>
            </div>
            <div className="mb-2 h-2.5 overflow-hidden rounded-full bg-surface-300">
              <div className={cn("h-full w-[68%] bg-brand-yellow", motion.growX)} />
            </div>
            <div className="mb-6 flex justify-between text-xs text-ink-faint">
              <span>{t.spentSoFar}</span>
              <span>{t.dayOf}</span>
            </div>
            <div className="mb-2.5 text-xs font-medium text-ink-faint">{t.forecastLabel}</div>
            <div className="flex h-[90px] items-end gap-2">
              {forecastBars.map((b, i) => (
                <div key={i} className={cn("flex-1 rounded-t-[4px]", motion.growY, b.c)} style={{ height: b.h, ...at(i, "700ms") }} />
              ))}
            </div>
            <div className={cn("mt-2 text-xs text-ink-faint", motion.slideIn)} style={at(0, "1300ms")}>
              {t.projectedLabel} <span className="font-mono font-semibold text-brand-orange">$332</span> {t.overCap}
            </div>
          </div>
        </Reveal>
        <div className="flex min-w-0 flex-[1_1_420px] flex-col gap-5">
          <div className={tagGreen}>{t.budgetsTag}</div>
          <h2 className={h2Md}>{hl(t.budgetsHeadline)}</h2>
          <p className={lead}>{t.budgetsSub}</p>
          <Bullets items={[t.budgetsBullet1, t.budgetsBullet2, t.budgetsBullet3]} />
        </div>
      </div>
    </section>
  );
}

/* ---------------- Ask Tokup ---------------- */
function Chat({ t }: P) {
  // `at` = when each bubble appears; answers show typing dots for ~0.9s first (motion.module.css).
  const msgs = [
    { q: true, text: t.chatQ1, at: "0ms" }, { q: false, text: t.chatA1, at: "500ms" },
    { q: true, text: t.chatQ2, at: "2100ms" }, { q: false, text: t.chatA2, at: "2600ms" },
  ];
  return (
    <section className={band}>
      <div className={cn(wrap, "flex flex-wrap items-center gap-14")}>
        <div className="flex min-w-0 flex-[1_1_420px] flex-col gap-5">
          <div className={tagGreen}>{t.chatTag}</div>
          <h2 className={h2Md}>{hl(t.chatHeadline)}</h2>
          <p className={lead}>{t.chatSub}</p>
        </div>
        <Reveal className="min-w-0 flex-[1_1_460px]">
          <div className={cn(card, "flex flex-col gap-3.5 p-5")}>
            {msgs.map((m) => (
              <div key={m.text} className={cn("flex", motion.msg, m.q ? "justify-end" : "justify-start")}
                style={{ "--d": m.at } as React.CSSProperties}>
                <div
                  className={cn(
                    "grid px-4 py-3 text-sm",
                    m.q
                      ? "max-w-[320px] rounded-[12px_12px_2px_12px] bg-[#1c2420] text-white"
                      : "max-w-[360px] rounded-[12px_12px_12px_2px] bg-surface-300 leading-normal text-ink",
                  )}
                >
                  {!m.q && (
                    <span className={cn(motion.typing, "items-center gap-1 [grid-area:1/1]")} aria-hidden>
                      {[0, 1, 2].map((d) => <span key={d} className={cn(motion.dot, "size-1.5 rounded-full bg-ink-faint")} />)}
                    </span>
                  )}
                  <span className={cn("[grid-area:1/1]", !m.q && motion.msgText)}>{m.text}</span>
                </div>
              </div>
            ))}
          </div>
        </Reveal>
      </div>
    </section>
  );
}

/* ---------------- ROI ---------------- */
function Roi({ t }: P) {
  return (
    <section id="roi" className={cn(band, "scroll-mt-4")}>
      <div className={wrap}>
        <SectionIntro centered tagText={t.roiTag} title={t.roiHeadline} sub={t.roiSub} />
        <RoiCalculator t={t} />
      </div>
    </section>
  );
}

/* ---------------- Pricing ---------------- */
function Pricing({ t }: P) {
  const tiers = [
    {
      name: t.tierIndiv,
      price: <>{t.tierIndivPrice}<span className="text-base font-medium text-ink-faint">/{t.perMo}</span></>,
      note: t.tierIndivNote, features: [t.indivF1, t.indivF2, t.indivF3, t.indivF4], cta: t.startFree, href: "/sign-up", primary: true,
    },
    {
      name: t.tierTeam,
      price: <>{t.tierTeamPrice}<span className="text-base font-medium text-ink-faint">/{t.perSeatMo}</span></>,
      note: t.tierTeamNote, features: [t.teamF1, t.teamF2, t.teamF3, t.teamF4], cta: t.startTeam, href: "/sign-up", primary: false,
    },
  ];
  return (
    <section id="pricing" className="w-full scroll-mt-4 py-[88px]">
      <div className={wrap}>
        <SectionIntro centered tagText={t.pricingTag} title={t.pricingHeadline} sub={t.pricingSub} />
        <div className="flex flex-wrap items-stretch gap-6">
          {tiers.map((tier) => (
            <div key={tier.name}
              className={cn(card, hoverLift, "relative flex min-w-0 flex-[1_1_300px] flex-col gap-5 p-8 sm:min-w-[260px]", tier.primary && "border-2 border-brand-green")}>
              {tier.primary && (
                <div className={cn(tag, "absolute -top-3.5 left-7 bg-brand-green text-on-green")}>{t.mostTeams}</div>
              )}
              <div>
                <h3 className="m-0 mb-1.5 text-lg font-semibold text-ink">{tier.name}</h3>
                <div className="font-mono text-[32px] font-bold text-ink">{tier.price}</div>
                <div className="mt-0.5 text-[13px] text-ink-faint">{tier.note}</div>
              </div>
              <ul className="m-0 flex grow list-none flex-col gap-2.5 p-0">
                {tier.features.map((f) => (
                  <li key={f} className="text-sm text-ink-muted">✓ {f}</li>
                ))}
              </ul>
              {tier.href.startsWith("/") ? (
                <Link href={tier.href} className={cn(tier.primary ? btnPrimary : btnOutline, "w-full")}>{tier.cta}</Link>
              ) : (
                <a href={tier.href} className={cn(btnOutline, "w-full")}>{tier.cta}</a>
              )}
              {tier.primary && (
                // Individual: straight to Stripe Checkout via sign-in (app/subscribe).
                <p className="m-0 -mt-2 text-center text-[13px] text-ink-muted">
                  <a href="/subscribe?plan=individual_monthly" className="font-semibold text-ink hover:text-brand-green">{t.subscribeMonthlyLink}</a>
                  {" · "}
                  <a href="/subscribe?plan=individual_annual" className="font-semibold text-ink hover:text-brand-green">{t.subscribeAnnualLink}</a>
                </p>
              )}
            </div>
          ))}
        </div>
        <p className="m-0 mt-7 text-center text-[13px] text-ink-faint">
          {t.entLine} <a href="#contact" className="font-semibold text-ink hover:text-brand-green">{t.talkToUs}</a>
        </p>
      </div>
    </section>
  );
}

/* ---------------- Final CTA ---------------- */
function FinalCta({ t }: P) {
  return (
    <section className="w-full py-16">
      <div className={wrap}>
        {/* Warm brand glow from the top-right corner; the card is dark in both themes, so fixed alphas work. */}
        <div className="flex flex-wrap items-center justify-between gap-6 rounded-lg p-8 sm:p-14
          bg-[#1c2420] bg-[image:radial-gradient(ellipse_55%_140%_at_100%_0%,rgb(240_138_60/0.40),rgb(232_172_18/0.14)_45%,transparent_75%)]">
          <div className="min-w-0 flex-[1_1_320px]">
            <h2 className="m-0 mb-2 text-[28px] font-bold text-[#f3efe6]">{t.finalHeadline}</h2>
            <p className="m-0 text-[15px] text-[#b7ae9c]">{t.finalSub}</p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Link href="/sign-up" className={btnPrimary}>{t.startFree}</Link>
            <a href="#contact"
              className="inline-flex items-center justify-center rounded-md border border-[#5a5040] px-6 py-3.5 text-[15px] font-semibold whitespace-nowrap text-[#f3efe6] hover:border-[#f3efe6]">
              {t.talkToUs}
            </a>
          </div>
        </div>
      </div>
    </section>
  );
}

/* ---------------- Contact ---------------- */
function Contact({ t }: P) {
  return (
    <section id="contact" className="w-full scroll-mt-24 pb-16">
      <div className={wrap}>
        <div className={cn(card, "flex flex-wrap gap-10 p-6 sm:p-10")}>
          <div className="flex min-w-0 flex-[1_1_280px] flex-col gap-2.5 sm:min-w-[240px]">
            <h2 className="m-0 text-[26px] font-bold text-ink">{t.contactHeadline}</h2>
            <p className="m-0 max-w-[320px] text-sm leading-normal text-ink-muted">{t.contactSub}</p>
            <a href={`mailto:${t.contactEmail}`} className="mt-2.5 text-[13px] text-ink-faint hover:text-brand-green">{t.contactEmail}</a>
          </div>
          <ContactForm t={t} />
        </div>
      </div>
    </section>
  );
}

/* ---------------- Footer ---------------- */
function Footer({ t }: P) {
  const colHead = "mb-1 text-xs font-semibold tracking-[0.04em] text-ink-faint uppercase";
  const link = "text-sm text-ink-muted hover:text-brand-green";
  const cols = [
    { head: t.colProduct, links: [[t.linkHowItWorks, "#pillars"], [t.navFleet, "#fleet"], [t.navPricing, "#pricing"]] },
    { head: t.colCompany, links: [[t.navDocs, "/docs"], [t.linkContact, "#contact"]] },
    { head: t.colLegal, links: [[t.linkPrivacy, "/privacy"], [t.linkTerms, "/terms"], [t.linkCookies, "/cookies"], [t.linkDpa, "/dpa"]] },
  ];
  return (
    <footer className="w-full border-t border-line pt-14 pb-8">
      <div className={cn(wrap, "flex flex-wrap justify-between gap-12")}>
        <div className="flex min-w-[200px] flex-[1_1_240px] flex-col gap-3">
          <Logo size="sm" />
          <p className="m-0 max-w-[240px] text-[13px] leading-normal text-ink-faint">{t.footerTagline}</p>
        </div>
        {cols.map((c) => (
          <div key={c.head} className="flex min-w-[120px] flex-[1_1_140px] flex-col gap-2.5">
            <span className={colHead}>{c.head}</span>
            {c.links.map(([label, href]) => (
              <a key={label} href={href} className={link}>{label}</a>
            ))}
          </div>
        ))}
      </div>
      <div className={cn(wrap, "mt-10")}>
        <div className="mb-5 h-px bg-line" />
        <span className="text-[13px] text-ink-faint">{t.copyright}</span>
      </div>
    </footer>
  );
}

export function Homepage({ t, lang }: P & { lang: Lang }) {
  return (
    <div className="w-full min-w-0 bg-surface-100 text-ink">
      <Header t={t} lang={lang} />
      <main>
        <Hero t={t} />
        <PainQuotes t={t} />
        <LogoStrip t={t} />
        <Pillars t={t} />
        <WhyNot t={t} />
        <Budgets t={t} />
        <Chat t={t} />
        <Roi t={t} />
        <Fleet t={t} />
        <Pricing t={t} />
        <FinalCta t={t} />
        <Contact t={t} />
      </main>
      <Footer t={t} />
    </div>
  );
}
