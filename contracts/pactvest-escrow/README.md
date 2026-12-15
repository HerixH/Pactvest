# Pactvest Soroban escrow

Milestone escrow for Stellar **testnet**. The client locks SAC tokens (Circle USDC or native XLM). Only the client can `release` to the freelancer or `refund` a milestone.

## Functions

| Method | Auth | Effect |
| --- | --- | --- |
| `create_and_fund(client, freelancer, token, amounts, terms_hash)` | client | Transfers the sum of `amounts` into the contract; returns `pact_id` |
| `release(client, pact_id, index)` | client | Pays milestone `index` to the freelancer |
| `refund(client, pact_id, index)` | client | Returns milestone `index` to the client |
| `get_pact(pact_id)` | — | Read client, freelancer, token, amounts, statuses |
| `next_pact_id()` | — | Next id that will be assigned |

Statuses on-chain: `1` funded, `3` released, `4` refunded. Submit/dispute stay in the Next.js app.

## Build and deploy (testnet)

```bash
# From repo root, with Rust + stellar CLI installed
cd contracts/pactvest-escrow
stellar contract build
stellar contract deploy \
  --wasm target/wasm32v1-none/release/pactvest_escrow.wasm \
  --source-account <G_OR_ALIAS> \
  --network testnet
```

Then set on Vercel / `.env`:

```
NEXT_PUBLIC_ESCROW_ADDRESS=C...
```

Optional overrides:

```
NEXT_PUBLIC_USDC_SAC=CBIELTK6YBZJU5UP2WWQEUCYKLPU6AUNZ2BQ4WWFEIE3USCIHMXQDAMA
SOROBAN_RPC_URL=https://soroban-testnet.stellar.org
```

Unaudited. Testnet only.
