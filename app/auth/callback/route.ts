import type { EmailOtpType } from "@supabase/supabase-js";
import { NextResponse, type NextRequest } from "next/server";
import { userClient } from "@/lib/supabase/server";

// Sign-in landing for Google OAuth and email links:
// - ?code=…  (Google OAuth, PKCE: same browser by design)
// - ?token_hash=…&type=… (works from any device — e.g. opening the email on a phone)
export async function GET(req: NextRequest) {
  const params = req.nextUrl.searchParams;
  // Google sends ?error=… when the user cancels or consent fails.
  if (params.get("error")) return NextResponse.redirect(new URL("/sign-in?error=oauth", req.url));
  const code = params.get("code");
  const tokenHash = params.get("token_hash");
  const type = params.get("type") as EmailOtpType | null;

  const supabase = await userClient();
  const { error } = code
    ? await supabase.auth.exchangeCodeForSession(code)
    : tokenHash && type
      ? await supabase.auth.verifyOtp({ type, token_hash: tokenHash })
      : { error: { status: 400, code: "missing_params" } };

  if (!error) return NextResponse.redirect(new URL("/app", req.url));
  console.error("auth callback failed", { status: error.status, code: error.code });
  return NextResponse.redirect(new URL("/sign-in?error=link", req.url));
}
