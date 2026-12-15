#!/usr/bin/env node
/**
 * Upload + deploy Pactvest escrow WASM to Stellar testnet via JS SDK.
 * Prints NEXT_PUBLIC_ESCROW_ADDRESS=C...
 * Does not write secrets into the repo.
 */
import * as StellarSdk from "@stellar/stellar-sdk";
import { createHash, randomBytes } from "node:crypto";
import { readFileSync, writeFileSync, existsSync, mkdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const wasmPath =
  process.env.ESCROW_WASM ||
  path.join(root, "contracts", "pactvest-escrow", "target", "wasm32v1-none", "release", "pactvest_escrow.wasm");

const RPC = process.env.SOROBAN_RPC_URL || "https://soroban-testnet.stellar.org";
const server = new StellarSdk.rpc.Server(RPC, { allowHttp: false });
const networkPassphrase = StellarSdk.Networks.TESTNET;

function loadOrCreateDeployer() {
  const fromEnv = process.env.STELLAR_SECRET_KEY?.trim();
  if (fromEnv) return StellarSdk.Keypair.fromSecret(fromEnv);

  const dir = path.join(root, ".local");
  const file = path.join(dir, "escrow-deployer.json");
  if (existsSync(file)) {
    const saved = JSON.parse(readFileSync(file, "utf8"));
    return StellarSdk.Keypair.fromSecret(saved.secret);
  }
  mkdirSync(dir, { recursive: true });
  const kp = StellarSdk.Keypair.random();
  writeFileSync(
    file,
    JSON.stringify({ public: kp.publicKey(), secret: kp.secret(), note: "testnet deployer only — do not commit" }, null, 2),
    { mode: 0o600 },
  );
  console.log(`Created testnet deployer ${kp.publicKey()} (saved under .local/ — gitignored)`);
  return kp;
}

async function fund(pubkey) {
  const url = `https://friendbot.stellar.org?addr=${encodeURIComponent(pubkey)}`;
  const res = await fetch(url);
  if (!res.ok) {
    const text = await res.text();
    if (!/already|op_already_exists/i.test(text)) {
      console.warn(`Friendbot: ${res.status} ${text.slice(0, 200)}`);
    }
  } else {
    console.log("Funded deployer with Friendbot XLM");
  }
}

async function send(account, operation) {
  const { sorobanInclusionFee } = await server.getFeeStats();
  const fee = String(Math.min(Number(sorobanInclusionFee?.p90 || 100000), 1_000_000));
  let tx = new StellarSdk.TransactionBuilder(account, { fee, networkPassphrase })
    .addOperation(operation)
    .setTimeout(180)
    .build();
  tx = await server.prepareTransaction(tx);
  tx.sign(sourceKeypair);
  const sent = await server.sendTransaction(tx);
  if (sent.status === "ERROR" || sent.status === "TRY_AGAIN_LATER") {
    throw new Error(`Send failed: ${sent.status} ${sent.errorResult?.toXDR?.("base64") || ""}`);
  }
  for (let i = 0; i < 40; i += 1) {
    await new Promise((r) => setTimeout(r, 1500));
    const got = await server.getTransaction(sent.hash);
    if (got.status === "SUCCESS") return got;
    if (got.status === "FAILED") throw new Error(`Tx failed ${sent.hash}`);
  }
  throw new Error(`Timed out waiting for ${sent.hash}`);
}

const sourceKeypair = loadOrCreateDeployer();
console.log(`Deployer: ${sourceKeypair.publicKey()}`);
if (!existsSync(wasmPath)) {
  console.error(`WASM not found: ${wasmPath}`);
  process.exit(1);
}
const wasm = readFileSync(wasmPath);
console.log(`WASM ${wasm.length} bytes · sha256 ${createHash("sha256").update(wasm).digest("hex").slice(0, 16)}…`);

await fund(sourceKeypair.publicKey());
await new Promise((r) => setTimeout(r, 2000));

let account = await server.getAccount(sourceKeypair.publicKey());
console.log("Uploading WASM…");
const uploaded = await send(account, StellarSdk.Operation.uploadContractWasm({ wasm }));
const wasmHash = StellarSdk.scValToNative(uploaded.returnValue);
console.log("WASM on network.");

account = await server.getAccount(sourceKeypair.publicKey());
console.log("Deploying contract instance…");
const deployed = await send(
  account,
  StellarSdk.Operation.createCustomContract({
    wasmHash,
    address: StellarSdk.Address.fromString(sourceKeypair.publicKey()),
    salt: randomBytes(32),
  }),
);
const contractId = StellarSdk.Address.fromScVal(deployed.returnValue).toString();
console.log("\nDeployed.");
console.log(`NEXT_PUBLIC_ESCROW_ADDRESS=${contractId}`);
console.log(`Explorer: https://stellar.expert/explorer/testnet/contract/${contractId}`);
