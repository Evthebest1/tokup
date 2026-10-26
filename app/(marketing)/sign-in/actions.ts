"use server";

import { createClient } from "@supabase/supabase-js";
import { headers } from "next/headers";

export type SignInState =
  | { status: "idle" }
  | { status: "sent"; email: string }
  | { status: "error"; error: "invalid" | "rate" | "generic"; email: string };

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function sendMagicLink(_prev: SignInState, form: FormData): Promise<SignInState> {
  const email = String(form.get("email") ?? "").trim().toLowerCase();
  if (email.length > 320 || !EMAIL_RE.test(email)) return { status: "error", error: "invalid", email };

  // Supabase only honors redirect URLs on the project's allow-list, so a
  // spoofed Origin header can't send the link anywhere unexpected.
  const origin = (await headers()).get("origin") ?? "";
  if (!/^https?:\/\/[^/]+$/.test(origin)) return { status: "error", error: "generic", email };

  // Implicit flow: the emailed link carries the session itself, so it works in
  // whatever browser opens it (phone, email app's in-app browser). The default
  // PKCE link only works in the browser that requested it — real users hit
  // `pkce_code_verifier_not_found` with it.
  // ponytail: once custom SMTP lets us edit the email template, switch to the
  // token_hash link (/auth/callback already handles it) and drop this.
  const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    auth: { flowType: "implicit", persistSession: false, autoRefreshToken: false },
  });
  const { error } = await supabase.auth.signInWithOtp({
    email,
    options: { emailRedirectTo: `${origin}/auth/confirm` },
  });
  if (error) {
    if (error.status === 429) return { status: "error", error: "rate", email };
    console.error("signInWithOtp failed", { status: error.status, code: error.code });
    return { status: "error", error: "generic", email };
  }
  return { status: "sent", email };
}
