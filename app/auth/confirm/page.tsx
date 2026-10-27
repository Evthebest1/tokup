"use client";

import { createBrowserClient } from "@supabase/ssr";
import { useEffect } from "react";

// Landing page for emailed sign-in links. The session arrives in the URL
// fragment (#access_token=…&refresh_token=…), which only the browser can read.
// @supabase/ssr's browser client is hard-wired to PKCE and silently ignores
// fragment sessions, so we hand the tokens to setSession() ourselves; it
// validates them with Supabase and stores the session as cookies.
export default function ConfirmSignIn() {
  useEffect(() => {
    // Custom email templates send ?token_hash=… instead; the server route
    // verifies those, so hand them over unchanged.
    if (new URLSearchParams(window.location.search).has("token_hash")) {
      window.location.replace(`/auth/callback${window.location.search}`);
      return;
    }
    const hash = new URLSearchParams(window.location.hash.slice(1));
    // Drop the tokens from the address bar and history right away.
    window.history.replaceState(null, "", window.location.pathname);

    const access_token = hash.get("access_token");
    const refresh_token = hash.get("refresh_token");
    const fail = () => window.location.replace("/sign-in?error=link");
    if (!access_token || !refresh_token) return fail();

    const supabase = createBrowserClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
      auth: { detectSessionInUrl: false },
    });
    supabase.auth
      .setSession({ access_token, refresh_token })
      // Full navigation (not router.push) so the server sees the new cookies.
      .then(({ data, error }) => (data.session && !error ? window.location.replace("/app") : fail()), fail);
  }, []);
  return <main className="min-h-screen bg-surface-100" aria-busy="true" />;
}
