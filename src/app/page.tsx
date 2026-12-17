import Link from "next/link";
import { Mark } from "@/components/mark";
import { MaterialCard } from "@/components/material-card";
import { PlatformFacts } from "@/components/platform-facts";
import { IconBadge } from "@/components/ui";
import { flow, products } from "@/lib/content";
import { platformStats } from "@/lib/platform";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const stats = await platformStats().catch(() => ({
    pacts: "0",
    released: "0",
    usdc: "0",
    xlm: "0",
    payments: "0",
  }));
  return (
    <main>
      <section className="mx-auto flex max-w-5xl flex-col items-center px-4 pt-5 text-center sm:px-5 sm:pt-10 md:pt-16">
        <h1 className="flex w-full max-w-full flex-col items-center gap-2 text-white sm:flex-row sm:gap-5">
          <Mark className="h-12 w-12 shrink-0 sm:h-36 sm:w-36" />
          <span className="max-w-full font-display text-[clamp(2.35rem,12vw,6rem)] uppercase leading-[0.9]">Pactvest</span>
        </h1>
        <p className="mt-4 max-w-3xl text-base font-semibold leading-snug text-white sm:mt-6 sm:text-3xl md:text-4xl">
          The trust infrastructure for digital commerce.
        </p>
        <p className="mt-5 max-w-2xl text-sm leading-6 text-zinc-400 sm:text-base">
          AI can review evidence; it never moves money. Clients lock USDC or XLM in Soroban escrow, freelancers submit work, and only a
          client wallet signature releases or refunds. Disputes need matching votes. Every payout leaves a receipt you can open on Stellar
          testnet. Agent advice is a separate x402 purchase and never touches escrow.
        </p>
        <div className="mt-5 flex w-full max-w-md flex-col gap-2 sm:mt-8 sm:max-w-none sm:flex-row sm:justify-center sm:gap-3">
          <Link href="/app/new" className="rounded-xl bg-[#c6f000] px-6 py-3.5 text-center text-sm font-semibold text-black">
            Start a pact
          </Link>
          <Link href="/app" className="rounded-xl border border-[#c6f000]/50 px-6 py-3.5 text-center text-sm font-semibold text-[#c6f000]">
            Open pacts
          </Link>
        </div>
      </section>

      <section className="mx-auto mt-10 max-w-3xl px-4 sm:px-5" aria-label="Pactvest settlement">
        <MaterialCard className="relative">
          <div className="pointer-events-none absolute inset-0 overflow-hidden rounded-[22px]" aria-hidden="true">
            <Mark className="logo-swing absolute -left-8 top-6 h-40 w-40 opacity-50 sm:h-48 sm:w-48" />
            <Mark className="logo-swing logo-swing-late absolute -right-6 bottom-2 h-44 w-44 opacity-60 sm:h-52 sm:w-52" />
          </div>
          <div className="relative text-left">
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-white">Settlement</p>
            <p className="mt-2 max-w-xl text-sm leading-6 text-zinc-400">
              Funds lock in Soroban. Freelancers submit evidence. Clients release, refund, or dispute. AI never moves money. Live totals
              below come from completed releases and Pay receipts on this deployment.
            </p>
            <PlatformFacts className="mt-6 border-t border-white/10 pt-5" stats={stats} />
          </div>
        </MaterialCard>
      </section>

      <section className="mx-auto mt-10 max-w-6xl px-4 sm:px-5 md:mt-14">
        <nav aria-label="Products" className="mb-6 flex flex-wrap justify-center gap-3">
          {products.map((product) =>
            "href" in product ? (
              <Link
                key={product.name}
                href={product.href}
                className="flex w-[calc(50%-0.375rem)] min-h-0 flex-col items-center justify-center gap-2 overflow-hidden rounded-2xl border border-white/10 bg-[#141816] px-2 py-3 text-center font-display text-sm uppercase leading-none text-[#c6f000] sm:min-h-44 sm:w-[calc(50%-0.375rem)] sm:gap-3 sm:px-4 sm:py-6 sm:text-4xl lg:w-[calc((100%-1.5rem)/3)]"
              >
                <Mark className="h-8 w-8 sm:h-20 sm:w-20" />
                {product.name.replace("Pactvest ", "")}
              </Link>
            ) : null,
          )}
        </nav>
        <div className="grid items-stretch gap-3 lg:grid-cols-3">
        <MaterialCard>
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-zinc-500">Agreement</p>
          <p className="mt-1 text-lg font-semibold text-white">AI structures the deal</p>
          <div className="py-8">
            <IconBadge>
              <DocumentIcon />
            </IconBadge>
            <p className="mt-4 text-center text-sm text-zinc-400">A brief becomes milestones with acceptance criteria.</p>
          </div>
        </MaterialCard>
        <MaterialCard highlight>
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-zinc-400">Soroban</p>
          <p className="mt-1 text-lg font-semibold text-white">Funds lock on chain</p>
          <div className="py-8">
            <IconBadge>
              <Mark className="h-10 w-10" />
            </IconBadge>
            <p className="mt-4 text-center text-sm text-zinc-300">
              Testnet USDC or XLM locks in the Pactvest Soroban contract until the client signs a release.
            </p>
          </div>
          <Link href="/app" className="mt-auto flex w-full items-center justify-center rounded-xl bg-[#c6f000] px-4 py-3 text-sm font-semibold text-black">
            Open pacts
          </Link>
        </MaterialCard>
        <MaterialCard>
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-zinc-500">Release</p>
          <p className="mt-1 text-lg font-semibold text-white">Client signs on Stellar</p>
          <div className="py-8">
            <IconBadge>
              <NodesIcon />
            </IconBadge>
            <p className="mt-4 text-center text-sm text-zinc-400">
              AI can advise. Only the client wallet release moves funds out of Soroban.
            </p>
          </div>
        </MaterialCard>
        </div>
      </section>

      <section id="flow" className="mx-auto mt-14 max-w-6xl px-4 sm:px-5 md:mt-16">
        <h2 className="font-display text-2xl uppercase tracking-wide text-white sm:text-3xl">How a pact moves</h2>
        <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {flow.map((item) => (
            <MaterialCard key={item.step}>
              <p className="text-xs font-semibold text-[#c6f000]">{item.step}</p>
              <p className="mt-3 text-base font-semibold text-white">{item.title}</p>
              <p className="mt-2 text-sm leading-5 text-zinc-400">{item.detail}</p>
            </MaterialCard>
          ))}
        </div>
      </section>

      <section id="products" className="mx-auto mt-14 max-w-6xl px-4 pb-16 sm:px-5 md:mt-16 md:pb-20">
        <h2 className="font-display text-2xl uppercase tracking-wide text-white sm:text-3xl">Product ecosystem</h2>
        <p className="mt-3 max-w-2xl text-sm leading-6 text-zinc-400">
          Escrow, Pay, Verify, Risk, Reputation, and the API run on Stellar.
        </p>
        <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {products.map((product) => {
            const card = (
              <MaterialCard key={product.name} highlight={product.available}>
                <div className="flex items-start justify-between gap-3">
                  <p className="text-lg font-semibold text-white">{product.name}</p>
                  <span className={`rounded-full px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wide ${product.available ? "bg-[#c6f000] text-black" : "bg-white/10 text-zinc-300"}`}>
                    {product.available ? "Available" : "Coming"}
                  </span>
                </div>
                <p className="mt-4 text-sm text-zinc-400">{product.detail}</p>
              </MaterialCard>
            );
            return "href" in product ? (
              <Link key={product.name} href={product.href} className="block h-full">
                {card}
              </Link>
            ) : (
              card
            );
          })}
        </div>
      </section>
    </main>
  );
}

function DocumentIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-9 w-9" fill="none" stroke="currentColor" strokeWidth="1.6">
      <path d="M7 3.5h7l4 4V20a1.5 1.5 0 0 1-1.5 1.5h-9.5A1.5 1.5 0 0 1 5.5 20V5A1.5 1.5 0 0 1 7 3.5Z" />
      <path d="M14 3.8V8h4.2M8.5 12h7M8.5 15.5h7" />
    </svg>
  );
}

function NodesIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-9 w-9" fill="none" stroke="currentColor" strokeWidth="1.6">
      <circle cx="6" cy="12" r="2" />
      <circle cx="18" cy="6" r="2" />
      <circle cx="18" cy="18" r="2" />
      <path d="m8 11 8-4M8 13l8 4" />
    </svg>
  );
}
