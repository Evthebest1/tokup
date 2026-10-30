import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

// Refreshes the Supabase session cookie and gates /app. Deliberately not run
// on the ingestion endpoint (see matcher): it would add an auth round trip to
// every telemetry export.
export async function middleware(req: NextRequest) {
  let res = NextResponse.next({ request: req });
  const supabase = createServerClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    cookies: {
      getAll: () => req.cookies.getAll(),
      setAll: (list) => {
        for (const { name, value } of list) req.cookies.set(name, value);
        res = NextResponse.next({ request: req });
        for (const { name, value, options } of list) res.cookies.set(name, value, options);
      },
    },
  });
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const path = req.nextUrl.pathname;
  const goTo = (pathname: string) => {
    const url = req.nextUrl.clone();
    url.pathname = pathname;
    url.search = "";
    return NextResponse.redirect(url);
  };
  if (!user && path.startsWith("/app")) return goTo("/sign-in");
  // A plan picked on the pricing page before signing in (see app/subscribe):
  // forward once to the Billing card with it pre-selected.
  const plan = req.cookies.get("tokup_subscribe")?.value;
  if (user && plan && path.startsWith("/app")) {
    const url = req.nextUrl.clone();
    url.pathname = "/app/settings";
    url.search = `?subscribe=${encodeURIComponent(plan)}`;
    url.hash = "billing";
    const redirect = NextResponse.redirect(url);
    redirect.cookies.delete("tokup_subscribe");
    return redirect;
  }
  if (user && (path === "/sign-in" || path === "/sign-up")) return goTo("/app");
  return res;
}

export const config = { matcher: ["/app/:path*", "/sign-in", "/sign-up"] };
