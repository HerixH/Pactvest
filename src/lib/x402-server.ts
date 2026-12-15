import "server-only";
import { HTTPFacilitatorClient } from "@x402/core/server";
import { x402ResourceServer } from "@x402/next";
import { ExactStellarScheme } from "@x402/stellar/exact/server";
import { isPublicKey, publicKey } from "@/lib/account";

/** x402 agent pay is a separate product layer. It never locks or releases pact milestone funds. */
export const X402_NETWORK = "stellar:testnet" as const;

export function x402PayTo(): string | null {
  const configured = process.env.X402_PAY_TO?.trim() || "";
  if (isPublicKey(configured)) return publicKey(configured);
  const admin = (process.env.ADMIN_WALLETS ?? "")
    .split(",")
    .map((wallet) => wallet.trim())
    .find(isPublicKey);
  return admin ? publicKey(admin) : null;
}

export function x402Price(): string {
  return process.env.X402_PRICE?.trim() || "$0.01";
}

export function x402FacilitatorUrl(): string {
  return process.env.X402_FACILITATOR_URL?.trim() || "https://x402.org/facilitator";
}

export function x402Enabled(): boolean {
  return Boolean(x402PayTo());
}

let cached: x402ResourceServer | null = null;

export function x402Server(): x402ResourceServer {
  if (cached) return cached;
  const facilitator = new HTTPFacilitatorClient({ url: x402FacilitatorUrl() });
  cached = new x402ResourceServer(facilitator).register(X402_NETWORK, new ExactStellarScheme());
  return cached;
}

export function agentAdviceAccepts() {
  const payTo = x402PayTo();
  if (!payTo) throw new Error("Set X402_PAY_TO to a Stellar testnet G address to enable agent pay.");
  return {
    accepts: [
      {
        scheme: "exact" as const,
        price: x402Price(),
        network: X402_NETWORK,
        payTo,
      },
    ],
    description:
      "Pactvest agent advice: paid AI judgment over criteria and evidence. Payment is a small USDC x402 transfer. It does not lock, release, or refund pact escrow.",
  };
}
