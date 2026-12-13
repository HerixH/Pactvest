import { Prisma } from "@prisma/client";
import { Keypair, hash } from "@stellar/stellar-sdk";
import { isPublicKey, publicKey } from "@/lib/account";
import { prisma } from "@/lib/prisma";
import { pactMessage, payloadHash, SIGNATURE_TTL_MS } from "@/lib/signature";

export class AuthError extends Error {}

export async function assertSignature(
  action: string,
  wallet: string,
  nonce: number,
  payload: unknown,
  signature: string,
): Promise<string> {
  if (!isPublicKey(wallet)) throw new AuthError("Connect a Stellar wallet");
  if (!Number.isInteger(nonce)) throw new AuthError("Missing signature nonce");
  const signer = publicKey(wallet);
  const bytes = signatureBytes(signature);
  if (!bytes) throw new AuthError("Missing signature");

  const drift = Date.now() - nonce;
  if (drift > SIGNATURE_TTL_MS || drift < -60_000) throw new AuthError("Signature expired. Sign again.");

  const message = pactMessage(action, signer, nonce, await payloadHash(payload));
  if (!verify(signer, message, bytes)) throw new AuthError("Invalid signature");

  try {
    await prisma.usedSignature.create({ data: { signature: signature.trim() } });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      throw new AuthError("Signature already used");
    }
    throw error;
  }

  return signer;
}

function signatureBytes(signature: string): Buffer | null {
  const trimmed = signature.trim();
  if (/^[0-9a-fA-F]{128}$/.test(trimmed)) return Buffer.from(trimmed, "hex");
  try {
    const decoded = Buffer.from(trimmed, "base64");
    if (decoded.length === 64) return decoded;
  } catch {
    return null;
  }
  return null;
}

function verify(signer: string, message: string, signature: Buffer): boolean {
  try {
    const key = Keypair.fromPublicKey(signer);
    const raw = Buffer.from(message, "utf8");
    if (key.verify(raw, signature)) return true;
    const prefixed = Buffer.concat([Buffer.from("Stellar Signed Message:\n", "utf8"), raw]);
    if (key.verify(prefixed, signature)) return true;
    return key.verify(hash(prefixed), signature);
  } catch {
    return false;
  }
}
