import { ThemeProvider } from "@/components/brand/theme-provider";

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return <ThemeProvider surface="app">{children}</ThemeProvider>;
}
