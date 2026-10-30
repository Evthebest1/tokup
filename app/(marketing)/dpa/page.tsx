import type { Metadata } from "next";
import Link from "next/link";
import { LegalPage, Mail, a, h2, h3, p, table, td, th, ul } from "@/components/marketing/legal";

export const metadata: Metadata = { title: "Data Processing Addendum — Tokup" };

const UPDATED = "30 October 2026"; // bump on every content change

const SUBPROCESSORS: [name: string, purpose: string, location: string][] = [
  ["Supabase", "Database and authentication", "Paris, France (EU, eu-west-3)"],
  ["Vercel", "Website hosting and server functions", "Functions in Paris, France (EU, cdg1)"],
  ["Resend", "Transactional email (sign-in links, budget alerts)", "See Resend's terms; SCCs where applicable"],
  ["OVHcloud", "Domain name and email inbox", "France (EU)"],
  ["Google", "Optional sign-in with Google", "See Google's terms; SCCs where applicable"],
  ["Anthropic", "Only if the Customer connects its Anthropic Admin API key: Tokup reads the Customer's usage reports from Anthropic's API on its behalf", "See Anthropic's terms; SCCs where applicable"],
];

export default function DpaPage() {
  return (
    <LegalPage title="Data Processing Addendum" updated={UPDATED}>
      <p className={p}>
        This Data Processing Addendum (&quot;DPA&quot;) forms part of the{" "}
        <Link className={a} href="/terms">Terms of Service</Link> between Tokup, operated by Evan Budd, Paris, France
        (&quot;Tokup&quot;, the processor), and the organisation using Tokup (&quot;Customer&quot;, the controller). It
        meets the requirements of Article 28 of the GDPR. It applies automatically, without signature, as soon as the
        Customer sends team telemetry to Tokup. If you need a signed copy, email <Mail />.
      </p>

      <h2 className={h2}>1. Subject matter, duration, nature and purpose</h2>
      <ul className={ul}>
        <li><strong>Subject matter:</strong> processing of the Customer&apos;s Claude Code and Codex CLI usage telemetry to provide the Tokup service.</li>
        <li><strong>Duration:</strong> for as long as the Customer&apos;s account exists, until deletion as described in section 4.</li>
        <li><strong>Nature:</strong> receiving, storing, aggregating, analysing and displaying telemetry; sending budget email alerts.</li>
        <li><strong>Purpose:</strong> showing the Customer usage and cost dashboards, diagnostics, budgets, forecasts and alerts.</li>
      </ul>

      <h2 className={h2}>2. Data subjects and personal data</h2>
      <ul className={ul}>
        <li><strong>Data subjects:</strong> the Customer&apos;s developers whose Claude Code or Codex usage is sent to Tokup, and the Customer&apos;s workspace admin.</li>
        <li>
          <strong>Personal data:</strong> developer email address (or an anonymous user ID if no email is sent), session
          ID, tool, project name, terminal type, model, token counts, cost, duration, and tool names with
          success/failure. Tokup does not store prompts, code, commands, file contents or model responses, and
          discards any other fields on receipt, before anything is stored or logged. Codex CLI always includes the commands it runs (and, for its JavaScript tool, the code) in its telemetry export, with no setting to turn that off: Tokup removes those fields as soon as a request arrives, while reading it, so they are never stored, logged or passed on. See
          the <Link className={a} href="/privacy">Privacy Policy</Link>.
        </li>
        <li><strong>Special categories:</strong> none are intended or required. The Customer must not send them.</li>
      </ul>
      <p className={p}>
        <strong>Anonymized statistics.</strong> The Customer instructs and authorises Tokup to anonymize usage metadata
        (removing workspace, developer, email, project and session identifiers) and to combine it with other
        customers&apos; data into aggregated statistics. Once anonymized, that data is no longer personal data, and Tokup
        uses it as its own controller, as described in the <Link className={a} href="/privacy">Privacy Policy</Link>.
        The Customer can withdraw this instruction at any time in Settings (&quot;Exclude this workspace&apos;s
        usage&quot;).
      </p>

      <h2 className={h2}>3. Tokup&apos;s obligations</h2>
      <p className={p}>Tokup will:</p>
      <ul className={ul}>
        <li>process personal data only on the Customer&apos;s documented instructions, which are these terms and the Customer&apos;s use and configuration of the service, unless EU or member-state law requires otherwise (in which case Tokup will tell the Customer first, unless the law forbids it), and inform the Customer if it believes an instruction infringes data protection law;</li>
        <li>ensure that anyone authorised to process the data is bound by confidentiality;</li>
        <li>implement the technical and organisational measures in Annex 2;</li>
        <li>use only the sub-processors in Annex 1, under written terms that impose data protection obligations equivalent to this DPA, and remain responsible for them;</li>
        <li>assist the Customer, taking into account the nature of the processing, in responding to data-subject requests, and with security, data protection impact assessments and prior consultations;</li>
        <li>notify the Customer of a personal data breach without undue delay and in any case within 48 hours of becoming aware of it, with the information the Customer needs to meet its own obligations;</li>
        <li>make available on request the information needed to demonstrate compliance with this DPA, and allow for and contribute to audits, including inspections, by the Customer or an auditor it mandates, on reasonable notice.</li>
      </ul>

      <h2 className={h2}>4. Deletion and return</h2>
      <p className={p}>
        The Customer can export its data at any time from Settings in the app (&quot;Download my data&quot;, a JSON
        export), and delete its account from Settings, which immediately and permanently deletes the account, the
        workspace and all of its data. When the service ends, Tokup deletes the Customer&apos;s personal data unless EU
        or member-state law requires it to be kept.
      </p>

      <h2 className={h2}>5. Sub-processors</h2>
      <p className={p}>
        The Customer authorises the sub-processors listed in Annex 1. Tokup will notify the Customer by email before
        adding or replacing a sub-processor. The Customer may object on reasonable data-protection grounds within 30
        days of that notice; if the parties cannot resolve the objection, the Customer may stop using the service and
        delete its account.
      </p>

      <h2 className={h2}>6. International transfers</h2>
      <p className={p}>
        Tokup stores the Customer&apos;s data and runs its compute in the EU. Where a sub-processor processes personal
        data outside the EU/EEA, the transfer relies on an adequacy decision or the European Commission&apos;s Standard
        Contractual Clauses.
      </p>

      <h2 className={h2}>7. Customer obligations</h2>
      <p className={p}>
        The Customer is responsible for having a lawful basis for the processing and for informing its developers that
        their Claude Code or Codex usage telemetry is collected and sent to Tokup.
      </p>

      <h2 className={h2}>Annex 1: Sub-processors</h2>
      <div className="my-3 overflow-x-auto">
        <table className={table}>
          <thead>
            <tr><th className={th}>Sub-processor</th><th className={th}>Purpose</th><th className={th}>Location</th></tr>
          </thead>
          <tbody>
            {SUBPROCESSORS.map(([name, purpose, location]) => (
              <tr key={name}>
                <td className={`${td} font-semibold text-ink`}>{name}</td>
                <td className={td}>{purpose}</td>
                <td className={td}>{location}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <h2 className={h2}>Annex 2: Security measures</h2>
      <h3 className={h3}>Technical</h3>
      <ul className={ul}>
        <li>All traffic is encrypted in transit with HTTPS.</li>
        <li>Row-level security in Postgres restricts every query to the user&apos;s own workspace.</li>
        <li>Ingestion tokens are stored only as SHA-256 hashes.</li>
        <li>Anthropic Admin API keys, if provided, are stored encrypted in Supabase Vault.</li>
        <li>Service-role database keys are used only server-side and never sent to the browser.</li>
        <li>The database and compute are hosted in the EU (Paris, France).</li>
      </ul>
      <h3 className={h3}>Organisational</h3>
      <ul className={ul}>
        <li>Access to production systems and data is limited to the operator.</li>
        <li>Tokup collects only the telemetry fields listed in section 2 and discards everything else on receipt.</li>
      </ul>
    </LegalPage>
  );
}
