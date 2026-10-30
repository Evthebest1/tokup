import type { Metadata } from "next";
import Link from "next/link";
import { LegalPage, Mail, a, h2, h3, p, ul } from "@/components/marketing/legal";

export const metadata: Metadata = { title: "Privacy Policy — Tokup" };

const UPDATED = "30 October 2026"; // bump on every content change

export default function PrivacyPage() {
  return (
    <LegalPage title="Privacy Policy" updated={UPDATED}>

      <p className={p}>
        Tokup (&quot;we&quot;, &quot;us&quot;) helps teams understand and reduce the token spend of AI coding tools.
        This policy explains what personal data we collect through tokup.dev, why, and what rights you have.
        Tokup is operated by Evan Budd, Paris, France, who is the data controller. Contact:{" "}
        <Mail />.
      </p>

      <h2 className={h2}>1. Data we collect</h2>
      <ul className={ul}>
        <li><strong>Account data:</strong> your email address (we use passwordless sign-in links, so we store no password), or, if you sign in with Google, the email address, name and profile picture Google shares with us.</li>
        <li><strong>Usage telemetry you send us:</strong> when you connect Claude Code or Codex CLI via OpenTelemetry, we store metadata about each request: the developer&apos;s email address (or an anonymous user ID if no email is sent), session ID, which tool it came from, project name, terminal type, model, token counts, cost, duration, and tool names with success/failure. <strong>We do not store prompts, code, commands, file contents or model responses.</strong> Any other field your tools send is discarded on receipt, before anything is stored or logged. Codex CLI always includes the commands it runs (and, for its JavaScript tool, the code) in its telemetry export, with no setting to turn that off: Tokup removes those fields as soon as a request arrives, while reading it, so they are never stored, logged or passed on.</li>
        <li><strong>Billing:</strong> if you subscribe, your plan, billing interval, renewal date and payment status, and the Stripe identifiers that link your workspace to its Stripe customer and subscription. Your card details go directly to Stripe; Tokup never receives or stores them. Stripe keeps your billing details and invoices as required by tax and accounting law.</li>
        <li><strong>Contact form:</strong> your name, email address and message.</li>
        <li><strong>Technical data:</strong> server logs (IP address, browser user agent, timestamps) kept by our hosting provider for security and debugging.</li>
      </ul>

      <h2 className={h2}>2. How we use it</h2>
      <ul className={ul}>
        <li>To create and secure your account and sign you in (performance of a contract).</li>
        <li>To show your dashboard, diagnostics, budgets and forecasts (performance of a contract).</li>
        <li>To reply to messages you send us (legitimate interest).</li>
        <li>To keep the service secure and working (legitimate interest).</li>
        <li>To produce anonymized, aggregated statistics, as described below (legitimate interest; you can opt out).</li>
      </ul>
      <p className={p}>We do not sell your data or use it for advertising.</p>

      <h3 className={h3}>Anonymized, aggregated statistics</h3>
      <p className={p}>
        We may take usage telemetry metadata (model, token counts, cost, duration, tool names and outcomes, and the
        shape of sessions), remove workspace, developer, email, project and session identifiers, and combine it across
        many accounts. We use the result to improve Tokup&apos;s diagnostic rules, to train Tokup&apos;s own models (for
        example, classifiers that recognise which kinds of requests a cheaper model handles well), and to publish
        aggregate benchmarks about the cost of AI coding tools. Nothing published or used this way identifies you, your
        organisation or your developers, and it never contains prompts, code or responses, because we never store them.
      </p>
      <p className={p}>
        A workspace admin can opt out at any time in Settings (&quot;Exclude this workspace&apos;s usage&quot;). From then
        on that workspace&apos;s data is left out of any new aggregate dataset. We do not license or sell this data to
        third parties; if that ever changes, we will update this policy and notify account holders first.
      </p>
      <p className={p}>
        An email address is required to create an account; without it we cannot provide the service. We do not make
        decisions about you based solely on automated processing.
      </p>

      <h2 className={h2}>3. Team telemetry</h2>
      <p className={p}>
        When a workspace admin connects their team&apos;s Claude Code or Codex usage, the organisation that admin represents is
        the controller of its developers&apos; telemetry, and Tokup processes it on that organisation&apos;s behalf and
        only on its instructions, except for producing the anonymized statistics described in section 2, which Tokup
        does as its own controller and which the admin can switch off. Developers whose usage is tracked should contact their organisation first to exercise
        their rights; we will help the organisation respond.
      </p>

      <h2 className={h2}>4. Google user data</h2>
      <p className={p}>
        If you choose &quot;Continue with Google&quot;, we request only your basic profile (email, name, profile picture) to
        create and identify your account. We do not access any other Google data. Our use of information received from
        Google APIs adheres to the{" "}
        <a className={a} href="https://developers.google.com/terms/api-services-user-data-policy">
          Google API Services User Data Policy
        </a>
        , including the Limited Use requirements. Google user data is not shared with third parties except the
        service providers listed below, solely to operate Tokup.
      </p>

      <h2 className={h2}>5. Service providers</h2>
      <ul className={ul}>
        <li><strong>Supabase</strong>: database and authentication, hosted in Paris, France (EU).</li>
        <li><strong>Vercel</strong>: website hosting; functions run in Paris, France.</li>
        <li><strong>Resend</strong>: transactional email delivery.</li>
        <li><strong>Stripe</strong>: payment processing, subscriptions and invoices, for paid plans only.</li>
        <li><strong>OVHcloud</strong>: domain and email inbox (France).</li>
        <li><strong>Google</strong>: optional sign-in.</li>
      </ul>
      <p className={p}>
        Where a provider processes data outside the EU, transfers rely on the European Commission&apos;s Standard
        Contractual Clauses or an adequacy decision.
      </p>

      <h2 className={h2}>6. Cookies</h2>
      <p className={p}>
        We use only strictly necessary storage: a session cookie to keep you signed in, a cookie for your language, and
        your browser&apos;s local storage for your light/dark theme. No advertising or third-party tracking cookies. See
        our <Link className={a} href="/cookies">Cookie Policy</Link> for the full list.
      </p>

      <h2 className={h2}>7. Retention</h2>
      <p className={p}>
        We keep account and telemetry data for as long as your account exists. You can delete your account at any time
        from Settings in the app: this immediately and permanently deletes your account, your workspace and all of its
        data. If you prefer, email us and we will do it within 30 days. Contact-form messages are kept only as long as
        needed to handle your request.
      </p>

      <h2 className={h2}>8. Your rights</h2>
      <p className={p}>
        Under the GDPR you can access, correct, delete or export your data, and object to or restrict its processing.
        You can download a copy of your data at any time from Settings in the app (&quot;Download my data&quot;, a JSON
        export). For any request, email <Mail /> and we will respond within one month. You can also lodge a complaint
        with the CNIL (cnil.fr).
      </p>

      <h2 className={h2}>9. Security</h2>
      <p className={p}>
        Data is encrypted in transit (HTTPS), access is restricted per workspace with row-level security, and ingestion
        tokens are stored only as hashes.
      </p>

      <h2 className={h2}>10. Children</h2>
      <p className={p}>Tokup is a business tool and is not intended for anyone under 16.</p>

      <h2 className={h2}>11. Changes</h2>
      <p className={p}>We will update the date above when this policy changes, and notify account holders of material changes by email.</p>
    </LegalPage>
  );
}
