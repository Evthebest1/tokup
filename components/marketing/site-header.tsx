"use client";

import { useEffect, useState } from "react";
import { cn } from "@/lib/utils";

// Sticky header that turns translucent once the page is scrolled.
export function SiteHeader({ children }: { children: React.ReactNode }) {
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);
  return (
    <header
      className={cn(
        "sticky top-0 z-40 w-full border-b border-line bg-surface-100 transition-[background-color,box-shadow] duration-200",
        scrolled && "bg-surface-100/80 shadow-[0_1px_12px_rgba(0,0,0,0.06)] backdrop-blur-md",
      )}
    >
      {children}
    </header>
  );
}
