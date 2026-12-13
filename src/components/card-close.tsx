import Link from "next/link";

export function CardClose({ onClose, label = "Close" }: { onClose: () => void; label?: string }) {
  return (
    <button
      type="button"
      aria-label={label}
      className="inline-flex h-11 shrink-0 items-center justify-center gap-2 rounded-xl border border-[#c6f000]/50 bg-[#c6f000]/10 px-3 text-sm font-semibold text-[#c6f000]"
      onClick={onClose}
    >
      <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
        <path d="M6 6 18 18M18 6 6 18" strokeLinecap="round" />
      </svg>
      <span>{label}</span>
    </button>
  );
}

export function CardOpen({ label, onOpen }: { label: string; onOpen: () => void }) {
  return (
    <div className="mt-8 grid gap-3 sm:grid-cols-2">
      <Link href="/" className="flex items-center justify-center rounded-2xl border border-white/15 px-4 py-4 text-sm font-semibold text-white">
        Home
      </Link>
      <button
        type="button"
        className="rounded-2xl border border-[#c6f000]/50 px-4 py-4 text-sm font-semibold text-[#c6f000]"
        onClick={onOpen}
      >
        {label}
      </button>
    </div>
  );
}
