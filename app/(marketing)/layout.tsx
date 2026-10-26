import { ThemeProvider } from "@/components/brand/theme-provider";

export default function MarketingLayout({ children }: { children: React.ReactNode }) {
  return <ThemeProvider surface="site">{children}</ThemeProvider>;
}
