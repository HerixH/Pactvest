"use client";

import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { BrandLoader } from "@/components/brand-loader";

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

  return <BrandLoader className={phase === "leave" ? "site-loader-leave" : ""} />;
}
