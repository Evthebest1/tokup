// Entry point for the pricing page's "Subscribe" links. Signed in: go to the
// Billing card with the plan pre-selected. Signed out: remember the plan in a
// short-lived cookie and sign up first; middleware forwards to Billing after.
// Checkout itself always starts from an explicit click in Settings.
import { NextResponse, type NextRequest } from "next/server";
import { userClient } from "@/lib/supabase/server";

const SUBSCRIBE_COOKIE = "tokup_subscribe"; // also read in middleware.ts
const PLANS = new Set(["individual_monthly", "individual_annual"]);

export async function GET(req: NextRequest) {
  const plan = req.nextUrl.searchParams.get("plan") ?? "";
  if (!PLANS.has(plan)) return NextResponse.redirect(new URL("/#pricing", req.url));
  const {
    data: { user },
  } = await (await userClient()).auth.getUser();
  if (user) return NextResponse.redirect(new URL(`/app/settings?subscribe=${plan}#billing`, req.url));
  const res = NextResponse.redirect(new URL("/sign-up", req.url));
  res.cookies.set(SUBSCRIBE_COOKIE, plan, { path: "/", maxAge: 60 * 60, httpOnly: true, sameSite: "lax", secure: true });
  return res;
}
