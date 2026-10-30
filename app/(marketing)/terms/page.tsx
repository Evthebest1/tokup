import type { Metadata } from "next";
import Link from "next/link";
import { LegalPage, Mail, a, h2, p, ul } from "@/components/marketing/legal";

export const metadata: Metadata = { title: "Terms of Service — Tokup" };

const UPDATED = "30 October 2026"; // bump on every content change

export default function TermsPage() {
  return (
    <LegalPage title="Terms of Service" updated={UPDATED}>
      <p className={p}>
        These terms govern your use of Tokup, the service available at tokup.dev. Tokup is operated by Evan Budd, an
        individual based in Paris, France (&quot;Tokup&quot;, &quot;we&quot;, &quot;us&quot;). Contact: <Mail />.
      </p>

      <h2 className={h2}>1. Acceptance</h2>
      <p className={p}>
        By creating an account or using Tokup, you agree to these terms on behalf of yourself and, if you use Tokup for
        an organisation, on behalf of that organisation (&quot;Customer&quot;). If you do not agree, do not use Tokup.
        Tokup is a business tool. It is not intended for consumers or for anyone under 16.
      </p>

      <h2 className={h2}>2. The service</h2>
      <p className={p}>
        Tokup is a hosted web application. A workspace admin connects Claude Code or Codex CLI to Tokup&apos;s ingestion endpoint via
        OpenTelemetry. Tokup then shows usage and cost dashboards, diagnostics with suggested fixes, budgets, forecasts
        and budget email alerts. Some fixes can be &quot;applied&quot; in one click: this produces a settings snippet that
        you apply yourself. Tokup never changes your Claude Code or Codex configuration on its own.
      </p>

      <h2 className={h2}>3. Plans, billing and cancellation</h2>
      <p className={p}>
        Tokup has a free plan and paid plans. The free plan includes the dashboard, usage, budgets, forecasts and the
        general diagnostic rules. The Individual plan adds model routing (recommendations to move work to a cheaper
        model, learned from your own usage, with one-click apply). Prices are shown on our website and in the app before
        you subscribe. Nobody is charged without explicitly subscribing.
      </p>
      <ul className={ul}>
        <li>Payments are processed by Stripe. Tokup never receives or stores your card details.</li>
        <li>Subscriptions renew automatically at the end of each billing period (monthly or yearly) until cancelled.</li>
        <li>You can cancel at any time from &quot;Manage billing&quot; in Settings. Your plan stays active until the end of the period already paid for; we don&apos;t refund partial periods unless the law requires it.</li>
        <li>Changing between monthly and yearly billing takes effect through Stripe, which credits or charges the difference for the current period.</li>
        <li>If a payment fails, Stripe retries it over the following days and your plan stays active meanwhile. If it still can&apos;t be collected, the subscription ends and your workspace returns to the free plan. Your data is kept.</li>
        <li>We will give you at least 30 days&apos; notice by email before changing the price of a plan you&apos;re subscribed to.</li>
      </ul>

      <h2 className={h2}>4. Accounts and security</h2>
      <ul className={ul}>
        <li>You sign in with a passwordless email link or with Google. Keep access to your email or Google account secure.</li>
        <li>You are responsible for activity in your workspace, including keeping your ingestion token confidential.</li>
        <li>
          If you connect your team&apos;s Claude Code or Codex usage, you confirm that you have the authority to do so for your
          organisation, and that your organisation has informed its developers that their usage telemetry is collected.
        </li>
      </ul>

      <h2 className={h2}>5. Acceptable use</h2>
      <p className={p}>You must not:</p>
      <ul className={ul}>
        <li>abuse the ingestion endpoint, for example by flooding it, sending data you are not entitled to send, or sending data for another workspace;</li>
        <li>probe, scan, reverse-engineer or test the service in order to attack it or bypass its security or access controls;</li>
        <li>use Tokup to store or process unlawful data, or in breach of applicable law or third-party rights.</li>
      </ul>

      <h2 className={h2}>6. Your data</h2>
      <p className={p}>
        You (the Customer) own the data you send to Tokup. You grant us a licence to host, process and display it only as
        needed to operate and secure the service for you, and to derive anonymized, aggregated statistics from usage
        metadata as described in the Privacy Policy (which never identify you or your developers, and which a workspace
        admin can opt out of in Settings). Tokup owns those aggregated statistics. We do not sell your data or use it
        for advertising. Where Tokup processes your developers&apos; telemetry, our{" "}
        <Link className={a} href="/dpa">Data Processing Addendum</Link> applies and forms part of these terms. Our{" "}
        <Link className={a} href="/privacy">Privacy Policy</Link> explains how we handle personal data.
      </p>

      <h2 className={h2}>7. Cost estimates</h2>
      <p className={p}>
        Cost figures, savings, forecasts and budget alerts in Tokup are <strong>estimates</strong>, computed from the
        telemetry you send and from our own model price catalog. They may differ from what Anthropic or any other
        provider actually invoices you, for example because of pricing changes, discounts, missing or delayed
        telemetry, or models we cannot price. Your provider&apos;s invoices are the only authoritative record of what
        you owe. Do not rely on Tokup alone for billing, accounting or financial decisions, and review any suggested
        fix before you apply it.
      </p>

      <h2 className={h2}>8. Availability</h2>
      <p className={p}>
        During the beta, Tokup is provided &quot;as is&quot; and &quot;as available&quot;, without any service level
        agreement or warranty of uninterrupted or error-free operation. Features may change or be removed.
      </p>

      <h2 className={h2}>9. Liability</h2>
      <p className={p}>
        To the extent permitted by law, we are not liable for indirect or consequential losses (such as lost profits,
        revenue or data), and our total liability arising out of or related to Tokup is limited to the amounts you paid
        us in the 12 months before the claim. While Tokup is free, that amount is zero. Nothing in these terms limits
        liability for gross negligence, wilful misconduct, death or personal injury, or any liability that cannot be
        limited under French law.
      </p>

      <h2 className={h2}>10. Suspension and termination</h2>
      <p className={p}>
        You can stop using Tokup and delete your account at any time from Settings in the app; deletion is immediate
        and permanent. You can download a copy of your data from Settings first. We may suspend or close an account that
        breaches these terms or abuses the service, and will tell you why where we can.
      </p>

      <h2 className={h2}>11. Changes to these terms</h2>
      <p className={p}>
        We will update the date above when these terms change, and notify account holders of material changes by
        email before they take effect. If you keep using Tokup after that, the new terms apply.
      </p>

      <h2 className={h2}>12. Governing law</h2>
      <p className={p}>
        These terms are governed by French law. Any dispute will be brought before the courts of Paris, France, without
        prejudice to any mandatory consumer protection that applies to you.
      </p>

      <h2 className={h2}>13. Contact</h2>
      <p className={p}>Questions about these terms: <Mail />.</p>
    </LegalPage>
  );
}
