import type { PlatformStats } from "@/lib/platform";

export function PlatformFacts({ className = "", stats }: { className?: string; stats: PlatformStats }) {
  const facts = [
    ["~5s", "Settlement time"],
    ["<$0.001", "Average cost"],
    [stats.usdc, "USDC"],
    [stats.xlm, "XLM"],
    [stats.pacts, "Pacts"],
    [stats.released, "Released"],
    [stats.payments, "Payments"],
  ];

  return (
    <dl className={`grid grid-cols-2 gap-x-6 gap-y-4 text-left sm:grid-cols-4 ${className}`}>
      {facts.map(([value, label]) => (
        <div key={label} className="min-w-0">
          <dt className="text-lg font-semibold text-white">{value}</dt>
          <dd className="mt-0.5 text-xs leading-4 text-zinc-400">{label}</dd>
        </div>
      ))}
    </dl>
  );
}
