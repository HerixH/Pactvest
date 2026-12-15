#!/usr/bin/env node
/**
 * Build + deploy Pactvest escrow to Stellar testnet.
 * Requires: stellar CLI on PATH, Rust target wasm32v1-none (or wasm32-unknown-unknown).
 *
 * Usage:
 *   node scripts/deploy-escrow.mjs
 *   STELLAR_SECRET_KEY=S... node scripts/deploy-escrow.mjs
 *
 * Prints NEXT_PUBLIC_ESCROW_ADDRESS. Does not write secrets into the repo.
 */
import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const contractDir = path.join(root, "contracts", "pactvest-escrow");

function run(cmd, args, opts = {}) {
  const result = spawnSync(cmd, args, { stdio: "inherit", shell: true, cwd: opts.cwd || root, env: process.env });
  if (result.status !== 0) process.exit(result.status || 1);
  return result;
}

function capture(cmd, args, opts = {}) {
  const result = spawnSync(cmd, args, { encoding: "utf8", shell: true, cwd: opts.cwd || root, env: process.env });
  if (result.status !== 0) {
    process.stderr.write(result.stderr || result.stdout || "command failed\n");
    process.exit(result.status || 1);
  }
  return (result.stdout || "").trim();
}

if (!existsSync(contractDir)) {
  console.error("Missing contracts/pactvest-escrow");
  process.exit(1);
}

console.log("Building wasm…");
run("stellar", ["contract", "build"], { cwd: contractDir });

const wasmCandidates = [
  path.join(contractDir, "target", "wasm32v1-none", "release", "pactvest_escrow.wasm"),
  path.join(contractDir, "target", "wasm32-unknown-unknown", "release", "pactvest_escrow.wasm"),
];
const wasm = wasmCandidates.find((file) => existsSync(file));
if (!wasm) {
  console.error("WASM not found after build. Checked:\n" + wasmCandidates.join("\n"));
  process.exit(1);
}

const secret = process.env.STELLAR_SECRET_KEY?.trim();
const source = secret || process.env.STELLAR_SOURCE_ACCOUNT?.trim();
if (!source) {
  console.error("Set STELLAR_SECRET_KEY=S... or STELLAR_SOURCE_ACCOUNT=<alias|G...> for deploy.");
  process.exit(1);
}

console.log("Deploying to testnet…");
const args = ["contract", "deploy", "--wasm", wasm, "--network", "testnet", "--source-account", source];
const address = capture("stellar", args);
console.log("\nDeployed.");
console.log(`NEXT_PUBLIC_ESCROW_ADDRESS=${address}`);
console.log("Add that to .env and Vercel, then redeploy the app.");
