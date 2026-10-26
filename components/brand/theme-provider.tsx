"use client";

import { ThemeProvider as NextThemes } from "next-themes";

// Marketing defaults to light, the app to dark (spec §7). Separate storage keys
// so toggling one surface doesn't flip the other.
export function ThemeProvider({
  surface,
  children,
}: {
  surface: "site" | "app";
  children: React.ReactNode;
}) {
  return (
    <NextThemes
      attribute="class"
      defaultTheme={surface === "site" ? "light" : "dark"}
      enableSystem={false}
      storageKey={`tokup-theme-${surface}`}
      disableTransitionOnChange
    >
      {children}
    </NextThemes>
  );
}
