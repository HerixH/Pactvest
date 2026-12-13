"use client";

import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { Mark } from "@/components/mark";

export function SiteLoader() {
  const pathname = usePathname();
  const [route, setRoute] = useState(pathname);
  const [phase, setPhase] = useState<"show" | "leave" | "gone">("show");

  if (route !== pathname) {
    setRoute(pathname);
    setPhase("show");
  }

  useEffect(() => {
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const zoom = window.setTimeout(() => setPhase("leave"), reduce ? 80 : 900);
    const done = window.setTimeout(() => setPhase("gone"), reduce ? 160 : 1300);
    return () => {
      window.clearTimeout(zoom);
      window.clearTimeout(done);
    };
  }, [pathname]);

  if (phase === "gone") return null;

  return (
    <div className={`site-loader ${phase === "leave" ? "site-loader-leave" : ""}`} role="status" aria-live="polite" aria-label="Loading Pactvest">
      <span className="flex flex-col items-center gap-5">
        <span className="loader-mark">
          <span className="loader-ring" />
          <Mark className="loader-mark-pulse h-16 w-16 sm:h-20 sm:w-20" />
        </span>
        <span className="font-display text-3xl uppercase leading-none tracking-wide sm:text-5xl">Pactvest</span>
      </span>
    </div>
  );
}
