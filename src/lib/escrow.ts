import {
  Address,
  Asset,
  Contract,
  Keypair,
  nativeToScVal,
  Networks,
  rpc,
  scValToNative,
  TransactionBuilder,
  xdr,
} from "@stellar/stellar-sdk";
import { isPublicKey, publicKey } from "@/lib/account";
import { horizonUrl, TESTNET_PASSPHRASE, usdcCode, usdcIssuer } from "@/lib/config";
import { horizon } from "@/lib/stellar";

const USDC_SAC_TESTNET = "CBIELTK6YBZJU5UP2WWQEUCYKLPU6AUNZ2BQ4WWFEIE3USCIHMXQDAMA";

/** Verify SAC id matches classic USDC issuer when possible. */
export function expectedUsdcSac(): string {
  try {
    return new Asset(usdcCode(), usdcIssuer()).contractId(Networks.TESTNET);
  } catch {
    return USDC_SAC_TESTNET;
  }
}

export function escrowAddress(): string | null {
  const value = process.env.NEXT_PUBLIC_ESCROW_ADDRESS?.trim() || process.env.ESCROW_ADDRESS?.trim() || "";
  return value.startsWith("C") && value.length >= 56 ? value : null;
}

export function escrowEnabled(): boolean {
  return Boolean(escrowAddress());
}

export function sorobanRpcUrl(): string {
  return process.env.SOROBAN_RPC_URL?.trim() || "https://soroban-testnet.stellar.org";
}

export function usdcTokenContract(): string {
  return process.env.NEXT_PUBLIC_USDC_SAC?.trim() || process.env.USDC_SAC?.trim() || expectedUsdcSac() || USDC_SAC_TESTNET;
}

export function xlmTokenContract(): string {
  return process.env.NEXT_PUBLIC_XLM_SAC?.trim() || process.env.XLM_SAC?.trim() || Asset.native().contractId(Networks.TESTNET);
}

/** App USDC uses 6 decimals; Stellar SAC amounts use 7. */
export function toTokenAmount(asset: "USDC" | "XLM", appAmount: bigint): bigint {
  if (asset === "XLM") return appAmount;
  return appAmount * 10n;
}

export function tokenContractFor(asset: "USDC" | "XLM"): string {
  return asset === "XLM" ? xlmTokenContract() : usdcTokenContract();
}

function server() {
  return new rpc.Server(sorobanRpcUrl(), { allowHttp: false });
}

async function sourceAccount(address: string) {
  return horizon().loadAccount(publicKey(address));
}

async function prepareInvoke(source: string, contractId: string, method: string, args: xdr.ScVal[]): Promise<string> {
  if (!isPublicKey(source)) throw new Error("A funded Stellar testnet wallet is required");
  const account = await sourceAccount(source);
  const contract = new Contract(contractId);
  const tx = new TransactionBuilder(account, {
    fee: "200000",
    networkPassphrase: TESTNET_PASSPHRASE,
  })
    .addOperation(contract.call(method, ...args))
    .setTimeout(180)
    .build();

  const prepared = await server().prepareTransaction(tx);
  return prepared.toXDR();
}

export async function buildCreateAndFundXdr(input: {
  client: string;
  freelancer: string;
  asset: "USDC" | "XLM";
  amounts: bigint[];
  termsHashHex: string;
}): Promise<string> {
  const contractId = escrowAddress();
  if (!contractId) throw new Error("Soroban escrow is not configured (NEXT_PUBLIC_ESCROW_ADDRESS)");
  if (input.amounts.length === 0 || input.amounts.length > 10) throw new Error("Escrow supports 1–10 milestones");

  const token = tokenContractFor(input.asset);
  const amounts = input.amounts.map((amount) => toTokenAmount(input.asset, amount));
  const hash = Buffer.from(input.termsHashHex.replace(/^0x/, ""), "hex");
  if (hash.length !== 32) throw new Error("termsHash must be 32 bytes");

  return prepareInvoke(input.client, contractId, "create_and_fund", [
    Address.fromString(publicKey(input.client)).toScVal(),
    Address.fromString(publicKey(input.freelancer)).toScVal(),
    Address.fromString(token).toScVal(),
    xdr.ScVal.scvVec(amounts.map((amount) => nativeToScVal(amount, { type: "i128" }))),
    xdr.ScVal.scvBytes(hash),
  ]);
}

export async function buildReleaseXdr(input: {
  client: string;
  escrowPactId: string;
  index: number;
}): Promise<string> {
  const contractId = escrowAddress();
  if (!contractId) throw new Error("Soroban escrow is not configured");
  return prepareInvoke(input.client, contractId, "release", [
    Address.fromString(publicKey(input.client)).toScVal(),
    nativeToScVal(BigInt(input.escrowPactId), { type: "u64" }),
    nativeToScVal(input.index, { type: "u32" }),
  ]);
}

export async function buildRefundXdr(input: {
  client: string;
  escrowPactId: string;
  index: number;
}): Promise<string> {
  const contractId = escrowAddress();
  if (!contractId) throw new Error("Soroban escrow is not configured");
  return prepareInvoke(input.client, contractId, "refund", [
    Address.fromString(publicKey(input.client)).toScVal(),
    nativeToScVal(BigInt(input.escrowPactId), { type: "u64" }),
    nativeToScVal(input.index, { type: "u32" }),
  ]);
}

export async function submitSorobanXdr(signedXdr: string): Promise<{ hash: string; returnValue?: unknown }> {
  const tx = TransactionBuilder.fromXDR(signedXdr, TESTNET_PASSPHRASE);
  const sent = await server().sendTransaction(tx);
  if (sent.status === "ERROR") {
    throw new Error(sent.errorResult?.toXDR("base64") || "Soroban rejected the transaction");
  }
  if (sent.status === "DUPLICATE") {
    return { hash: sent.hash };
  }

  const hash = sent.hash;
  for (let attempt = 0; attempt < 30; attempt += 1) {
    await new Promise((resolve) => setTimeout(resolve, 1500));
    const got = await server().getTransaction(hash);
    if (got.status === "SUCCESS") {
      let returnValue: unknown;
      try {
        if (got.returnValue) returnValue = scValToNative(got.returnValue);
      } catch {
        returnValue = undefined;
      }
      return { hash, returnValue };
    }
    if (got.status === "FAILED") {
      throw new Error("Soroban transaction failed on testnet");
    }
  }
  throw new Error("Timed out waiting for the Soroban transaction. Check Stellar Expert with the hash.");
}

export function parseEscrowPactId(returnValue: unknown): string {
  if (typeof returnValue === "bigint" || typeof returnValue === "number") return returnValue.toString();
  if (typeof returnValue === "string" && /^\d+$/.test(returnValue)) return returnValue;
  throw new Error("Could not read on-chain escrow pact id from the transaction result");
}

export function deployerHint(): string {
  return `RPC ${sorobanRpcUrl()} · Horizon ${horizonUrl()} · USDC SAC ${expectedUsdcSac()}`;
}

/** Used only by deploy scripts — never import secrets into the Next app. */
export function randomKeypair() {
  return Keypair.random();
}
