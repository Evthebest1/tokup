import { NextResponse, type NextRequest } from "next/server";
import { userClient } from "@/lib/supabase/server";

// POST only, so a link or prefetch can't sign someone out.
export async function POST(req: NextRequest) {
  await (await userClient()).auth.signOut();
  return NextResponse.redirect(new URL("/", req.url), { status: 303 });
}
