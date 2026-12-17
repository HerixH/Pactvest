import type { ReactNode } from "react";

export function MaterialCard({
  children,
  highlight = false,
  compact = false,
  tone,
  onClick,
  className = "",
}: {
  children: ReactNode;
  highlight?: boolean;
  compact?: boolean;
  tone?: "ink";
  onClick?: () => void;
  className?: string;
}) {
  const ink = tone === "ink" ? "card-ink" : "";
  const clickable = onClick ? "cursor-pointer" : "";
  const pad = compact ? "p-3 sm:p-3.5" : "p-3.5 sm:p-6";
  const radius = compact ? "rounded-2xl" : "rounded-[22px]";
  if (highlight) {
    return (
      <div className={`h-full ${radius} bg-[#c6f000] p-px shadow-[0_24px_80px_rgba(0,0,0,0.45)] ${clickable} ${className}`} onClick={onClick}>
        <div className={`flex h-full flex-col ${compact ? "rounded-[15px]" : "rounded-[21px]"} bg-[#141816] ${pad} shadow-[inset_0_1px_0_rgba(255,255,255,0.06)] ${ink}`}>
          {children}
        </div>
      </div>
    );
  }

  return (
    <div
      className={`flex h-full flex-col ${radius} border border-white/10 bg-[#141816] ${pad} shadow-[0_24px_80px_rgba(0,0,0,0.35),inset_0_1px_0_rgba(255,255,255,0.05)] ${ink} ${clickable} ${className}`}
      onClick={onClick}
    >
      {children}
    </div>
  );
}
