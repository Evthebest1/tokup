"use server";

import { createClient } from "@supabase/supabase-js";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { userClient } from "@/lib/supabase/server";

export type AuthMode = "signin" | "signup";
export type SignInState =
  | { status: "idle" }
  | { status: "sent"; email: string }
  | { status: "error"; error: "invalid" | "rate" | "generic" | "no_account"; email: string };

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// Supabase only honors redirect URLs on the project's allow-list, so a spoofed
// Origin header can't send anyone anywhere unexpected.
async function requestOrigin() {
  const origin = (await headers()).get("origin") ?? "";
  return /^https?:\/\/[^/]+$/.test(origin) ? origin : null;
}

export async function sendMagicLink(_prev: SignInState, form: FormData): Promise<SignInState> {
  const email = String(form.get("email") ?? "").trim().toLowerCase();
  const mode: AuthMode = form.get("mode") === "signup" ? "signup" : "signin";
  if (email.length > 320 || !EMAIL_RE.test(email)) return { status: "error", error: "invalid", email };
  const origin = await requestOrigin();
  if (!origin) return { status: "error", error: "generic", email };

  // The email templates (custom SMTP via Resend) send ?token_hash= links that
  // work in any browser. Implicit flow is kept so Supabase's default template,
  // should it ever be restored, still yields a link that works cross-device.
  const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    auth: { flowType: "implicit", persistSession: false, autoRefreshToken: false },
  });
  const { error } = await supabase.auth.signInWithOtp({
    email,
    // Sign-in never creates accounts: a typo gets "no account" instead of a
    // stray empty workspace. Sign-up for an existing email just signs them in.
    options: { emailRedirectTo: `${origin}/auth/confirm`, shouldCreateUser: mode === "signup" },
  });
  if (error) {
    if (error.status === 429) return { status: "error", error: "rate", email };
    if (mode === "signin" && (error.code === "otp_disabled" || error.status === 422)) {
      return { status: "error", error: "no_account", email };
    }
    console.error("signInWithOtp failed", { status: error.status, code: error.code });
    return { status: "error", error: "generic", email };
  }
  return { status: "sent", email };
}

// Google OAuth: same-browser redirect flow, so PKCE (cookie set here, checked
// in /auth/callback) is the right fit. Signs in or creates the account.
export async function signInWithGoogle() {
  const origin = await requestOrigin();
  if (!origin || process.env.AUTH_GOOGLE_ENABLED !== "1") redirect("/sign-in?error=oauth");
  const { data, error } = await (await userClient()).auth.signInWithOAuth({
    provider: "google",
    options: { redirectTo: `${origin}/auth/callback` },
  });
  if (error || !data.url) {
    console.error("signInWithOAuth failed", { status: error?.status, code: error?.code });
    redirect("/sign-in?error=oauth");
  }
  redirect(data.url);
}
