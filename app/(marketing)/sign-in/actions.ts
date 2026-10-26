"use server";

import { headers } from "next/headers";
import { userClient } from "@/lib/supabase/server";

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

  const supabase = await userClient();
  const { error } = await supabase.auth.signInWithOtp({
    email,
    options: { emailRedirectTo: `${origin}/auth/callback` },
  });
  if (error) {
    if (error.status === 429) return { status: "error", error: "rate", email };
    console.error("signInWithOtp failed", { status: error.status, code: error.code });
    return { status: "error", error: "generic", email };
  }
  return { status: "sent", email };
}
