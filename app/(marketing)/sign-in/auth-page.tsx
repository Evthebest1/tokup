import Link from "next/link";
import { Logo } from "@/components/brand/logo";
import { LangToggle, ThemeToggle } from "@/components/brand/toggles";
import { card } from "@/components/marketing/ui";
import { app } from "@/lib/i18n/app";
import { getLang } from "@/lib/i18n/lang";
import { signInWithGoogle, type AuthMode } from "./actions";
import { SignInForm } from "./sign-in-form";

// Shared shell for /sign-in (returning users) and /sign-up ("Start free").
// Passwordless either way; the difference is that only sign-up creates accounts.
export async function AuthPage({ mode, error }: { mode: AuthMode; error?: string }) {
  const lang = await getLang();
  const t = app[lang];
  const signup = mode === "signup";
  // Hidden until the Google provider is configured in Supabase, so the live
  // site never shows a button that fails.
  const google = process.env.AUTH_GOOGLE_ENABLED === "1";

  return (
    <main className="flex min-h-screen flex-col bg-surface-100">
      <header className="flex items-center justify-between px-6 py-5">
        <Link href="/" aria-label="Tokup home"><Logo size="sm" /></Link>
        <div className="flex items-center gap-2.5">
          <LangToggle lang={lang} label={t.langToggleLabel} />
          <ThemeToggle label={t.themeToggleLabel} />
        </div>
      </header>
      <div className="flex flex-1 items-center justify-center px-4 pb-24">
        <div className="w-full max-w-[400px]">
          <div className={`${card} flex flex-col gap-6 p-8`}>
            <div className="flex flex-col gap-2">
              <h1 className="m-0 text-2xl font-bold text-ink">{signup ? t.signUpTitle : t.signInTitle}</h1>
              <p className="m-0 text-sm leading-relaxed text-ink-muted">{signup ? t.signUpSub : t.signInSub}</p>
            </div>

            {google && (
              <>
                <form action={signInWithGoogle}>
                  <button className="flex w-full items-center justify-center gap-3 rounded-md border border-line bg-surface-200 px-6 py-3 text-[15px] font-semibold text-ink hover:border-ink-faint">
                    <GoogleMark />
                    {t.continueGoogle}
                  </button>
                </form>
                <div className="flex items-center gap-3 text-xs text-ink-faint">
                  <span className="h-px flex-1 bg-line" />
                  {t.orEmail}
                  <span className="h-px flex-1 bg-line" />
                </div>
              </>
            )}

            <SignInForm t={t} mode={mode} linkError={error === "link" || error === "oauth" ? error : null} />
            {signup && (
              <p className="m-0 text-xs leading-relaxed text-ink-faint">
                {t.signUpLegal.split(/({terms}|{privacy})/).map((part) =>
                  part === "{terms}" ? <Link key={part} href="/terms" className="underline hover:text-ink">{t.legalTerms}</Link>
                  : part === "{privacy}" ? <Link key={part} href="/privacy" className="underline hover:text-ink">{t.legalPrivacy}</Link>
                  : part,
                )}
              </p>
            )}
          </div>

          <p className="mt-5 text-center text-[13px] text-ink-muted">
            {signup ? t.haveAccount : t.noAccountYet}{" "}
            <Link href={signup ? "/sign-in" : "/sign-up"} className="font-semibold text-brand-green hover:underline">
              {signup ? t.goSignIn : t.goSignUp}
            </Link>
          </p>
          <Link href="/" className="mt-3 block text-center text-[13px] text-ink-faint hover:text-ink">{t.backHome}</Link>
        </div>
      </div>
    </main>
  );
}

// Google's "G" mark, as their sign-in branding guidelines require.
function GoogleMark() {
  return (
    <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden>
      <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
      <path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
      <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z" />
      <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
    </svg>
  );
}
