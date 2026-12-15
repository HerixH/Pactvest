import { isPublicKey, publicKey } from "@/lib/account";

export const TESTNET_PASSPHRASE = "Test SDF Network ; September 2015";

export const FAUCETS = {
  xlm: "https://lab.stellar.org/account/fund?network=testnet",
  usdc: "https://faucet.circle.com/",
} as const;

export function usdcCode(): string {
  return process.env.NEXT_PUBLIC_USDC_CODE?.trim() || process.env.USDC_CODE?.trim() || "USDC";
}

export function usdcIssuer(): string {
  return (
    process.env.NEXT_PUBLIC_USDC_ISSUER?.trim() ||
    process.env.USDC_ISSUER?.trim() ||
    "GBBD47IF6LWK7P7MDEVSCWR7DPUWV3NY3DTQEVFL4NAT4AQH3ZLLFLA5"
  );
}

export function horizonUrl(): string {
  return process.env.HORIZON_URL?.trim() || "https://horizon-testnet.stellar.org";
}

export function escrowContractId(): string | null {
  const value = process.env.NEXT_PUBLIC_ESCROW_ADDRESS?.trim() || process.env.ESCROW_ADDRESS?.trim() || "";
  return value.startsWith("C") && value.length >= 56 ? value : null;
}

export function friendbotUrl(account: string): string {
  return `https://friendbot.stellar.org/?addr=${encodeURIComponent(account)}`;
}

export function isAdminWallet(wallet: string): boolean {
  if (!isPublicKey(wallet)) return false;
  const key = publicKey(wallet);
  return adminWallets().includes(key);
}

function adminWallets(): string[] {
  return (process.env.ADMIN_WALLETS ?? "")
    .split(",")
    .map((wallet) => wallet.trim())
    .filter(isPublicKey)
    .map((wallet) => publicKey(wallet));
}
