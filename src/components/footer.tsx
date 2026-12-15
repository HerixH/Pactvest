import Link from "next/link";
import { Logo, Mark, StellarMark } from "@/components/mark";

export function Footer() {
  return (
    <footer className="no-print mt-auto hidden border-t border-white/10 md:block">
      <div className="mx-auto grid w-full max-w-6xl items-start gap-x-10 gap-y-10 px-4 py-12 sm:px-6 md:grid-cols-2 lg:grid-cols-4">
        <div>
          <Link href="/" className="inline-flex h-9 items-center">
            <Logo className="h-9 w-auto" />
          </Link>
          <p className="mt-4 text-sm leading-6 text-zinc-400">
            AI judgment plus non custodial Stellar settlement. Reviews never move money. Milestone funds lock in Soroban until the client
            signs the release.
          </p>
        </div>
        <div>
          <p className="flex h-9 items-center text-xs font-semibold uppercase tracking-[0.16em] text-white">Product</p>
          <ul className="mt-4 grid gap-3 text-sm">
            <li>
              <a className="text-zinc-300 hover:text-white" href="/#flow">
                How a pact moves
              </a>
            </li>
            <li>
              <a className="text-zinc-300 hover:text-white" href="/#products">
                Ecosystem
              </a>
            </li>
            <li>
              <Link className="text-zinc-300 hover:text-white" href="/app">
                Pacts
              </Link>
            </li>
            <li>
              <Link className="text-zinc-300 hover:text-white" href="/app/new">
                New pact
              </Link>
            </li>
            <li>
              <Link className="text-zinc-300 hover:text-white" href="/pay">
                Pay
              </Link>
            </li>
            <li>
              <Link className="text-zinc-300 hover:text-white" href="/reputation">
                Reputation
              </Link>
            </li>
          </ul>
        </div>
        <div>
          <p className="flex h-9 items-center text-xs font-semibold uppercase tracking-[0.16em] text-white">Tools</p>
          <ul className="mt-4 grid gap-3 text-sm">
            <li>
              <Link className="text-zinc-300 hover:text-white" href="/verify">
                Verify
              </Link>
            </li>
            <li>
              <Link className="text-zinc-300 hover:text-white" href="/risk">
                Risk
              </Link>
            </li>
            <li>
              <Link className="text-zinc-300 hover:text-white" href="/agent">
                Agent
              </Link>
            </li>
            <li>
              <Link className="text-zinc-300 hover:text-white" href="/api">
                API
              </Link>
            </li>
            <li>
              <Link className="text-zinc-300 hover:text-white" href="/api/docs">
                API docs
              </Link>
            </li>
          </ul>
        </div>
        <div>
          <p className="flex h-9 items-center text-xs font-semibold uppercase tracking-[0.16em] text-white">Pactvest</p>
          <ul className="mt-4 grid gap-3 text-sm">
            <li>
              <Link className="text-zinc-300 hover:text-white" href="/about">
                About
              </Link>
            </li>
            <li>
              <Link className="text-zinc-300 hover:text-white" href="/privacy">
                Privacy
              </Link>
            </li>
            <li>
              <Link className="text-zinc-300 hover:text-white" href="/terms">
                Terms and conditions
              </Link>
            </li>
          </ul>
        </div>
      </div>
      <div className="border-t border-white/10">
        <div className="mx-auto grid w-full max-w-6xl items-center gap-x-10 gap-y-3 px-4 py-5 sm:px-6 md:grid-cols-2 lg:grid-cols-4">
          <div className="brand-marquee md:col-span-1 lg:col-span-3">
            <div className="brand-marquee-track">
              <BrandPair />
              <BrandPair />
            </div>
          </div>
          <nav className="flex flex-wrap gap-x-4 gap-y-2 text-sm text-zinc-500 lg:justify-start">
            <Link className="hover:text-white" href="/about">
              About
            </Link>
            <Link className="hover:text-white" href="/privacy">
              Privacy
            </Link>
            <Link className="hover:text-white" href="/terms">
              Terms
            </Link>
          </nav>
        </div>
      </div>
    </footer>
  );
}

function BrandPair() {
  return (
    <div className="flex items-center gap-8 pr-8 text-zinc-500">
      <Link href="/" className="inline-flex items-center gap-2">
        <Mark className="h-7 w-7" />
        <span className="font-display text-sm uppercase tracking-wide">Pactvest</span>
      </Link>
      <a href="https://stellar.org" target="_blank" rel="noreferrer" className="inline-flex items-center gap-2">
        <StellarMark className="h-7 w-7" />
        <span className="font-display text-sm uppercase tracking-wide">Built on Stellar</span>
      </a>
    </div>
  );
}
