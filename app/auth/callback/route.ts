import type { EmailOtpType } from "@supabase/supabase-js";
import { NextResponse, type NextRequest } from "next/server";
import { userClient } from "@/lib/supabase/server";

// Magic-link landing. Accepts both link styles Supabase can send:
// - ?code=…  (default PKCE template; only works in the browser that asked for it)
// - ?token_hash=…&type=… (works from any device — e.g. opening the email on a phone)
export async function GET(req: NextRequest) {
  const params = req.nextUrl.searchParams;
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
