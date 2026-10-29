import type { Metadata } from "next";
import { Inter, JetBrains_Mono } from "next/font/google";
import { getLang } from "@/lib/i18n/lang";
import "./globals.css";

const inter = Inter({ variable: "--font-inter", subsets: ["latin"] });
const jetbrains = JetBrains_Mono({
  variable: "--font-jetbrains",
  subsets: ["latin"],
  weight: ["500", "600", "700"],
});

export const metadata: Metadata = {
  title: "Tokup",
  description: "Token cost observability for AI coding tools, for solo developers and small teams.",
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    // suppressHydrationWarning: next-themes sets the class on <html> before hydration.
    <html lang={await getLang()} suppressHydrationWarning>
      <body className={`${inter.variable} ${jetbrains.variable}`}>{children}</body>
    </html>
  );
}
