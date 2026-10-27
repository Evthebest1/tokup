"use client";

import { useEffect, useRef } from "react";
import { cn } from "@/lib/utils";
import motion from "./motion.module.css";

// Plays the .reveal animations in motion.module.css once the element scrolls into view.
// Nothing is hidden until this mounts, so content stays visible without JS or with reduced motion.
export function Reveal({ as: Tag = "div", className, children }: { as?: "div" | "span"; className?: string; children: React.ReactNode }) {
  const ref = useRef<HTMLElement>(null);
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
      // Fire a bit before the bottom edge, so it plays where the eye is, not as it peeks in.
      { threshold: 0.3, rootMargin: "0px 0px -15% 0px" },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return <Tag ref={ref as React.Ref<never>} className={cn(motion.reveal, className)}>{children}</Tag>;
}
