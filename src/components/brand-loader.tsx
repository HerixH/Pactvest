"use client";

import { Mark } from "@/components/mark";

export function BrandLoader({
  label = "Loading Pactvest",
  detail,
  className = "",
}: {
  label?: string;
  detail?: string;
  className?: string;
}) {
  return (
    <div className={`site-loader ${className}`.trim()} role="status" aria-live="polite" aria-label={label}>
      <span className="flex flex-col items-center gap-5 px-6 text-center">
        <span className="loader-mark">
          <span className="loader-ring" aria-hidden="true" />
          <Mark className="loader-mark-pulse h-16 w-16 sm:h-20 sm:w-20" />
        </span>
        <span className="font-display text-3xl uppercase leading-none tracking-wide sm:text-5xl">Pactvest</span>
        {detail ? <span className="max-w-sm text-sm leading-6 text-zinc-400">{detail}</span> : null}
      </span>
    </div>
  );
}
