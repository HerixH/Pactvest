export function isPublicKey(value: string): boolean {
  return /^G[A-Z2-7]{55}$/.test(value.trim());
}

export function publicKey(value: string): string {
  const key = value.trim();
  if (!isPublicKey(key)) throw new Error("Enter a Stellar public key");
  return key;
}

export function isTxHash(value: string): boolean {
  return /^[0-9a-fA-F]{64}$/.test(value.trim());
}

export function txHash(value: string): string {
  const hash = value.trim().toLowerCase();
  if (!isTxHash(hash)) throw new Error("Enter a Stellar transaction hash");
  return hash;
}
