"use client";

import { usePathname, useRouter } from "next/navigation";
import { StellarWalletsKit } from "@creit.tech/stellar-wallets-kit";
import { useWalletProfile } from "@/components/profile-card";
import { shortAddress } from "@/lib/format";
import { placeWalletPopup, useWallet } from "@/lib/wallet";

export function WalletButton({ className = "", label = "Connect wallet" }: { className?: string; label?: string }) {
  const { address, connect } = useWallet();
  const { profile, setEditing } = useWalletProfile();
  const router = useRouter();
  const pathname = usePathname();
  const wide = className.includes("w-full");
  const named = Boolean(address && profile?.name);

  return (
    <button
      type="button"
      onClick={(event) => {
        placeWalletPopup(event.currentTarget);
        if (!address) {
          void connect(event.currentTarget).catch(() => undefined);
          return;
        }
        void Promise.resolve(StellarWalletsKit.profileModal()).catch(() => undefined);
      }}
      className={`inline-flex max-w-full items-center justify-center rounded-xl bg-[#c6f000] px-3 py-2 text-sm font-semibold text-black hover:bg-[#e4ff5e] sm:px-4 sm:py-2.5 sm:text-base ${wide ? "w-full" : "max-w-[9.25rem] overflow-hidden sm:max-w-none"} ${named ? "gap-3" : ""}`}
    >
      {!address ? (
        <>
          <span className="sm:hidden">Connect</span>
          <span className="hidden sm:inline">{label}</span>
        </>
      ) : named ? (
        <span className="min-w-0 text-left leading-tight">
          <span className="block truncate">{profile?.name}</span>
          <span className="block truncate text-[11px] font-medium opacity-70">{shortAddress(address)}</span>
        </span>
      ) : (
        shortAddress(address)
      )}
      {named ? (
        <span
          role="presentation"
          className="text-[11px] font-medium opacity-60 hover:opacity-100"
          onClick={(event) => {
            event.stopPropagation();
            setEditing(true);
            if (pathname !== "/app") router.push("/app");
          }}
        >
          Edit
        </span>
      ) : null}
    </button>
  );
}
