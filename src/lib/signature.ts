import { publicKey } from "@/lib/account";

export const SIGNATURE_TTL_MS = 10 * 60 * 1000;

export async function payloadHash(value: unknown): Promise<string> {
  const bytes = new TextEncoder().encode(stableStringify(value));
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

export function pactMessage(action: string, wallet: string, nonce: number, payload: string): string {
  return [
    "Pactvest v0.1",
    `Action: ${action}`,
    `Wallet: ${publicKey(wallet)}`,
    `Nonce: ${nonce}`,
    `Payload: ${payload}`,
  ].join("\n");
}

function stableStringify(value: unknown): string {
  if (value === null || typeof value !== "object") return JSON.stringify(value) ?? "null";
  if (Array.isArray(value)) return `[${value.map((item) => stableStringify(item)).join(",")}]`;
  const entries = Object.entries(value as Record<string, unknown>)
    .filter(([, entry]) => entry !== undefined)
    .sort(([left], [right]) => (left < right ? -1 : left > right ? 1 : 0));
  return `{${entries.map(([key, entry]) => `${JSON.stringify(key)}:${stableStringify(entry)}`).join(",")}}`;
}
