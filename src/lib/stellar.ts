import {
  Asset,
  BASE_FEE,
  Horizon,
  Keypair,
  Networks,
  Operation,
  Transaction,
  TransactionBuilder,
  type Horizon as HorizonNamespace,
} from "@stellar/stellar-sdk";
import { isPublicKey, isTxHash, publicKey, txHash } from "@/lib/account";
import { horizonUrl, usdcCode, usdcIssuer } from "@/lib/config";
import { formatUsdc } from "@/lib/usdc";
import { formatXlm, XLM_RESERVE } from "@/lib/xlm";

export type PaymentAsset = "USDC" | "XLM";

export type UsdcPayment = {
  from: string;
  to: string;
  amount: bigint;
  asset: PaymentAsset;
  hash: string;
  successful: boolean;
};

type LoadedAccount = Awaited<ReturnType<Horizon.Server["loadAccount"]>>;
type BalanceLine = { asset_type: string; asset_code?: string; asset_issuer?: string; balance: string };

export function horizon() {
  return new Horizon.Server(horizonUrl());
}

export async function withHorizonRetry<T>(run: () => Promise<T>, attempts = 4): Promise<T> {
  let last: unknown;
  for (let attempt = 1; attempt <= attempts; attempt += 1) {
    try {
      return await run();
    } catch (error) {
      last = error;
      const status =
        typeof error === "object" && error && "response" in error
          ? (error as { response?: { status?: number } }).response?.status
          : undefined;
      if (status === 404) throw error;
      if (attempt === attempts) break;
      await new Promise((resolve) => setTimeout(resolve, attempt * 1200));
    }
  }
  throw last instanceof Error ? last : new Error("Horizon could not be reached.");
}

export function usdcAsset() {
  return new Asset(usdcCode(), usdcIssuer());
}

export function stroops(amount: string): bigint {
  const trimmed = amount.trim();
  if (!/^\d+(\.\d+)?$/.test(trimmed)) throw new Error("Enter a USDC amount");
  const [whole, fraction = ""] = trimmed.split(".");
  return BigInt(whole) * 1_000_000n + BigInt((fraction + "000000").slice(0, 6));
}

export async function usdcBalance(accountId: string): Promise<bigint> {
  return (await accountHoldings(accountId)).usdc;
}

export async function accountHoldings(accountId: string): Promise<{ usdc: bigint; xlm: string | null; usdcText: string | null; found: boolean }> {
  if (!isPublicKey(accountId)) return { usdc: 0n, xlm: null, usdcText: null, found: false };
  let last: unknown;
  for (let attempt = 0; attempt < 3; attempt += 1) {
    try {
      const account = await horizon().loadAccount(publicKey(accountId));
      const lines = account.balances as BalanceLine[];
      const native = lines.find((line) => line.asset_type === "native");
      const usdc = usdcLine(lines);
      return {
        usdc: usdc ? stroops(usdc.balance) : 0n,
        xlm: native ? displayAmount(native.balance) : "0",
        usdcText: usdc ? displayAmount(usdc.balance) : "0",
        found: true,
      };
    } catch (error) {
      if (missingAccount(error)) return { usdc: 0n, xlm: null, usdcText: null, found: false };
      last = error;
    }
  }
  throw last instanceof Error ? last : new Error("Horizon could not be reached.");
}

function displayAmount(amount: string): string {
  const [whole, fraction = ""] = amount.trim().split(".");
  const trimmed = fraction.replace(/0+$/, "");
  return trimmed ? `${whole}.${trimmed}` : whole || "0";
}

export async function buildUsdcPayment(from: string, to: string, amount: bigint): Promise<string> {
  const source = publicKey(from);
  const destination = publicKey(to);
  if (source === destination) throw new Error("Choose a different recipient");
  if (amount <= 0n) throw new Error("Amount must be greater than zero");
  await assertCanReceive(destination);
  const account = await loadFunded(source, "The paying wallet");
  if (balanceOf(account) < amount) {
    throw new Error("This wallet does not have enough testnet USDC. Use the Circle faucet after adding a USDC trustline.");
  }
  const tx = new TransactionBuilder(account, { fee: BASE_FEE, networkPassphrase: Networks.TESTNET })
    .addOperation(
      Operation.payment({
        destination,
        asset: usdcAsset(),
        amount: formatUsdc(amount),
      }),
    )
    .setTimeout(180)
    .build();
  return tx.toXDR();
}

export async function buildXlmPayment(from: string, to: string, amount: bigint): Promise<string> {
  const source = publicKey(from);
  const destination = publicKey(to);
  if (source === destination) throw new Error("Choose a different recipient");
  if (amount <= 0n) throw new Error("Amount must be greater than zero");
  const account = await loadAccount(source, "The paying wallet");
  const available = nativeBalance(account);
  if (available < amount + XLM_RESERVE) {
    throw new Error("Leave at least 1 XLM in the wallet for the account reserve and the fee.");
  }
  await loadAccount(destination, "The recipient");
  const tx = new TransactionBuilder(account, { fee: BASE_FEE, networkPassphrase: Networks.TESTNET })
    .addOperation(
      Operation.payment({
        destination,
        asset: Asset.native(),
        amount: formatXlm(amount),
      }),
    )
    .setTimeout(180)
    .build();
  return tx.toXDR();
}

export async function submitSignedPayment(signedXdr: string): Promise<UsdcPayment> {
  const tx = parseSignedPayment(signedXdr);
  const parsed = paymentFromTx(tx);
  assertSourceSigned(tx, parsed.from);
  try {
    const result = await horizon().submitTransaction(tx);
    return { ...parsed, hash: result.hash, successful: result.successful };
  } catch (error) {
    throw new Error(horizonMessage(error));
  }
}

export async function submitUsdcPayment(signedXdr: string, expected: { from: string; to: string; amount: bigint }): Promise<UsdcPayment> {
  const tx = parseSignedPayment(signedXdr);
  const parsed = paymentFromTx(tx);
  if (parsed.asset !== "USDC") throw new Error("The payment is not testnet USDC");
  if (parsed.from !== publicKey(expected.from) || parsed.to !== publicKey(expected.to) || parsed.amount !== expected.amount) {
    throw new Error("The signed transaction does not match this payment");
  }
  assertSourceSigned(tx, parsed.from);
  try {
    const result = await horizon().submitTransaction(tx);
    return { ...parsed, hash: result.hash, successful: result.successful };
  } catch (error) {
    throw new Error(horizonMessage(error));
  }
}

export async function readUsdcPayment(hash: string): Promise<UsdcPayment | null> {
  if (!isTxHash(hash)) return null;
  const id = txHash(hash);
  try {
    const tx = await horizon().transactions().transaction(id).call();
    const ops = await horizon().operations().forTransaction(id).limit(20).call();
    const payment = ops.records.find((record) => record.type === "payment" && (isUsdcRecord(record) || record.asset_type === "native"));
    if (!payment || payment.type !== "payment") {
      return { from: tx.source_account, to: "", amount: 0n, asset: "USDC", hash: id, successful: tx.successful };
    }
    const native = payment.asset_type === "native";
    return {
      from: payment.from,
      to: payment.to,
      amount: native ? xlmUnits(payment.amount) : stroops(payment.amount),
      asset: native ? "XLM" : "USDC",
      hash: id,
      successful: tx.successful,
    };
  } catch {
    return null;
  }
}

export function readPayment(signedXdr: string): { from: string; to: string; amount: bigint; asset: PaymentAsset } {
  return paymentFromTx(parseSignedPayment(signedXdr));
}

function parseSignedPayment(signedXdr: string): Transaction {
  let tx: ReturnType<typeof TransactionBuilder.fromXDR>;
  try {
    tx = TransactionBuilder.fromXDR(signedXdr, Networks.TESTNET);
  } catch {
    throw new Error("The wallet returned a transaction this network cannot read");
  }
  if (!(tx instanceof Transaction)) throw new Error("Fee bump transactions are not accepted");
  return tx;
}

function paymentFromTx(tx: Transaction): { from: string; to: string; amount: bigint; asset: PaymentAsset } {
  if (tx.operations.length !== 1) throw new Error("The payment must contain one operation");
  const operation = tx.operations[0];
  if (operation.type !== "payment") throw new Error("The transaction is not a payment");
  const asset = operation.asset;
  const from = operation.source || tx.source;
  if (asset?.isNative()) {
    return { from, to: operation.destination, amount: xlmUnits(operation.amount), asset: "XLM" };
  }
  if (!asset || asset.getCode() !== usdcCode() || asset.getIssuer() !== usdcIssuer()) {
    throw new Error("The payment is not testnet USDC or XLM");
  }
  return { from, to: operation.destination, amount: stroops(operation.amount), asset: "USDC" };
}

function signatureBytes(entry: { signature?: { value?: Uint8Array }; toXdrObject?: () => { signature?: Uint8Array } }) {
  if (entry.signature?.value) return entry.signature.value;
  const raw = entry.toXdrObject?.().signature;
  return raw ?? null;
}

function assertSourceSigned(tx: Transaction, account: string) {
  if (tx.signatures.length === 0) throw new Error("The wallet returned this payment without a signature.");
  const hash = tx.hash();
  const key = Keypair.fromPublicKey(account);
  const ok = tx.signatures.some((entry) => {
    try {
      const bytes = signatureBytes(entry);
      return Boolean(bytes && key.verify(hash, bytes));
    } catch {
      return false;
    }
  });
  if (ok) return;
  try {
    const mainnet = TransactionBuilder.fromXDR(tx.toXDR(), Networks.PUBLIC);
    if (mainnet instanceof Transaction) {
      const mainHash = mainnet.hash();
      const signedMain = mainnet.signatures.some((entry) => {
        try {
          const bytes = signatureBytes(entry);
          return Boolean(bytes && key.verify(mainHash, bytes));
        } catch {
          return false;
        }
      });
      if (signedMain) throw new Error("That wallet signed on Stellar mainnet. Switch it to testnet, then send again.");
    }
  } catch (error) {
    if (error instanceof Error && error.message.includes("mainnet")) throw error;
  }
  throw new Error(`Approve the payment as ${account.slice(0, 6)}…${account.slice(-4)} in the connected wallet.`);
}

function xlmUnits(amount: string): bigint {
  const [whole, fraction = ""] = amount.trim().split(".");
  return BigInt(whole || "0") * 10_000_000n + BigInt((fraction + "0000000").slice(0, 7));
}

function nativeBalance(account: LoadedAccount): bigint {
  const line = (account.balances as BalanceLine[]).find((balance) => balance.asset_type === "native");
  return line ? xlmUnits(line.balance) : 0n;
}

function horizonStatus(error: unknown): number | undefined {
  if (typeof error !== "object" || !error || !("response" in error)) return undefined;
  const status = (error as { response?: { status?: number } }).response?.status;
  return typeof status === "number" ? status : undefined;
}

function missingAccount(error: unknown): boolean {
  if (horizonStatus(error) === 404) return true;
  return typeof error === "object" && error !== null && "name" in error && (error as { name?: string }).name === "NotFoundError";
}

async function loadAccount(accountId: string, role: string): Promise<LoadedAccount> {
  try {
    return await horizon().loadAccount(accountId);
  } catch (error) {
    if (missingAccount(error)) {
      throw new Error(`${role} is not on Stellar testnet yet. Fund it with Friendbot first.`);
    }
    throw new Error("Horizon could not be reached. Try the payment again.");
  }
}

function balanceOf(account: LoadedAccount): bigint {
  const line = usdcLine(account.balances as BalanceLine[]);
  if (!line) return 0n;
  return stroops(line.balance);
}

async function loadFunded(accountId: string, role: string): Promise<LoadedAccount> {
  try {
    const account = await horizon().loadAccount(accountId);
    if (balanceOf(account) === 0n && !hasTrustline(account)) {
      throw new Error(`${role} needs a USDC trustline on Stellar testnet. Add one in the wallet, then use the Circle faucet.`);
    }
    return account;
  } catch (error) {
    if (error instanceof Error && error.message.includes("trustline")) throw error;
    if (missingAccount(error)) {
      throw new Error(`${role} is not on Stellar testnet yet. Fund it with Friendbot, add a USDC trustline, then use the Circle faucet.`);
    }
    throw new Error("Horizon could not be reached. Try the payment again.");
  }
}

async function assertCanReceive(accountId: string) {
  try {
    const account = await horizon().loadAccount(accountId);
    if (!hasTrustline(account)) {
      throw new Error("The recipient needs a USDC trustline on Stellar testnet before they can be paid.");
    }
  } catch (error) {
    if (error instanceof Error && error.message.includes("trustline")) throw error;
    if (missingAccount(error)) throw new Error("The recipient is not on Stellar testnet yet. They need Friendbot, then a USDC trustline.");
    throw new Error("Horizon could not be reached. Try the payment again.");
  }
}

function hasTrustline(account: LoadedAccount): boolean {
  return Boolean(usdcLine(account.balances as BalanceLine[]));
}

function usdcLine(balances: BalanceLine[]): BalanceLine | undefined {
  return balances.find((balance) => balance.asset_code === usdcCode() && balance.asset_issuer === usdcIssuer());
}

function isUsdcRecord(record: HorizonNamespace.ServerApi.OperationRecord): boolean {
  if (record.type !== "payment") return false;
  return record.asset_type !== "native" && record.asset_code === usdcCode() && record.asset_issuer === usdcIssuer();
}

function horizonMessage(error: unknown): string {
  const data = (error as { response?: { data?: { extras?: { result_codes?: { transaction?: string; operations?: string[] } } } } }).response?.data;
  const codes = data?.extras?.result_codes;
  const operation = codes?.operations?.[0];
  if (operation === "op_no_trust") return "The recipient has not added a USDC trustline.";
  if (operation === "op_underfunded") return "This wallet does not have enough testnet USDC.";
  if (operation === "op_no_destination") return "The recipient account does not exist on Stellar testnet.";
  if (codes?.transaction === "tx_bad_auth") {
    return "Approve the payment as the connected account in that wallet, on Stellar testnet.";
  }
  if (codes?.transaction === "tx_bad_seq") return "The account changed. Sign the payment again.";
  if (codes?.transaction === "tx_insufficient_fee" || codes?.transaction === "tx_insufficient_balance") {
    return "The wallet needs a little test XLM for the fee. Fund it with Friendbot.";
  }
  if (error instanceof Error && error.message) return error.message;
  return "Stellar testnet rejected the payment";
}
