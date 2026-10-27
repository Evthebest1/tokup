import type { Metadata } from "next";
import Link from "next/link";
import { LegalPage, Mail, a, h2, p, table, td, th } from "@/components/marketing/legal";

export const metadata: Metadata = { title: "Cookie Policy — Tokup" };

const UPDATED = "27 October 2026"; // bump on every content change

const ROWS: [name: string, type: string, purpose: string, duration: string][] = [
  ["sb-bqjjjfskfkxnfuziugmr-auth-token (may be split into .0, .1 …)", "Cookie, strictly necessary", "Keeps you signed in (Supabase authentication session).", "Up to 400 days; removed when you sign out"],
  ["sb-bqjjjfskfkxnfuziugmr-auth-token-code-verifier", "Cookie, strictly necessary", "Secures the Google sign-in flow (PKCE). Set only when you continue with Google.", "Removed once sign-in completes"],
  ["lang", "Cookie, preference", "Remembers your language (English or French).", "1 year"],
  ["tokup-theme-site, tokup-theme-app", "Local storage, preference", "Remembers your light or dark theme.", "Until you clear it"],
];

export default function CookiesPage() {
  return (
    <LegalPage title="Cookie Policy" updated={UPDATED}>
      <p className={p}>
        This policy lists the cookies and similar browser storage that tokup.dev uses. Tokup is operated by Evan Budd,
        Paris, France. Contact: <Mail />.
      </p>

      <h2 className={h2}>What we use</h2>
      <div className="my-3 overflow-x-auto">
        <table className={table}>
          <thead>
            <tr><th className={th}>Name</th><th className={th}>Type</th><th className={th}>Purpose</th><th className={th}>Duration</th></tr>
          </thead>
          <tbody>
            {ROWS.map(([name, type, purpose, duration]) => (
              <tr key={name}>
                <td className={`${td} font-mono text-[13px] break-all`}>{name}</td>
                <td className={td}>{type}</td>
                <td className={td}>{purpose}</td>
                <td className={td}>{duration}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <h2 className={h2}>What we don&apos;t use</h2>
      <p className={p}>
        No analytics, advertising or third-party tracking cookies, and no similar tracking technologies.
      </p>

      <h2 className={h2}>Consent</h2>
      <p className={p}>
        Everything above is either strictly necessary to provide the service you asked for or stores a preference you
        chose. Under the French and EU rules on cookies (as applied by the CNIL), this storage does not require consent,
        which is why tokup.dev shows no cookie banner. If we ever add non-essential cookies, we will ask for your
        consent first and update this policy.
      </p>

      <h2 className={h2}>Managing cookies</h2>
      <p className={p}>
        You can delete or block cookies and local storage in your browser settings. If you block the authentication
        cookies, you will not be able to sign in.
      </p>

      <h2 className={h2}>More information</h2>
      <p className={p}>
        See our <Link className={a} href="/privacy">Privacy Policy</Link> for how we handle personal data.
      </p>
    </LegalPage>
  );
}
