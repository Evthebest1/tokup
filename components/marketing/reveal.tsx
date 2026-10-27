"use client";

import { useEffect, useRef } from "react";
import { cn } from "@/lib/utils";
import motion from "./motion.module.css";

// Plays the .reveal animations in motion.module.css once the element scrolls into view.
// Nothing is hidden until this mounts, so content stays visible without JS or with reduced motion.
export function Reveal({ className, children }: { className?: string; children: React.ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    el.dataset.armed = "";
    const io = new IntersectionObserver(
      ([e]) => {
        if (!e.isIntersecting) return;
        el.dataset.in = "";
        io.disconnect();
      },
      { threshold: 0.3 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return <div ref={ref} className={cn(motion.reveal, className)}>{children}</div>;
}
