# Pactvest

<p align="center">
  <img src="public/brand/lockup-dark.svg" alt="Pactvest" width="380" />
</p>

<p align="center">
  <img src="public/brand/hero-mark.png" alt="Pactvest mark" width="120" />
</p>

<p align="center">
  <img src="docs/diagrams/hero-banner.svg" alt="AI advises. The client wallet pays on Stellar." width="100%" />
</p>

**Pactvest** is the trust infrastructure for digital commerce on Stellar testnet.

AI can review evidence; it never moves money. Clients lock USDC or XLM in **Soroban** escrow, freelancers submit work, and only a **client wallet signature** releases or refunds. Disputes need matching votes within one hour. Every payout leaves a receipt you can open on Stellar. A separate **Agent** product sells paid AI advice over **x402** without touching that escrow.

## Start here

| If you want… | Go to |
| --- | --- |
| See it live | [pactvest.vercel.app](https://pactvest.vercel.app) |
| Connect a wallet | [Connect a wallet](#connect-a-wallet) |
| Understand the money rule | [Two lanes](#two-lanes) |
| Walk a pact end to end | [How a pact moves](#how-a-pact-moves) |
| Confirm a real tx | [Verify on Stellar](#verify-on-stellar) |
| Run locally | [How to run](#how-to-run) |

## Contents

- [The problem](#the-problem)
- [Two lanes](#two-lanes)
- [Who it is for](#who-it-is-for)
- [Products](#products)
- [Connect a wallet](#connect-a-wallet)
- [How a pact moves](#how-a-pact-moves)
- [Release sequence](#release-sequence)
- [System map](#system-map)
- [Why Stellar](#why-stellar)
- [Verify on Stellar](#verify-on-stellar)
- [How to run](#how-to-run)
- [Repository map](#repository-map)

---

## The problem

Remote work still leans on trust the platform cannot prove:

- **Clients** fear paying for work that never ships
- **Freelancers** fear finishing work and never getting paid
- **Escrow middlemen** add fees, delays, and a third party that holds the money
- **AI review tools** often “decide” without a clear settlement path

Pactvest splits that into **judgment** (can advise) and **settlement** (only the client moves funds).

<p align="center">
  <img src="docs/diagrams/vs-traditional.svg" alt="Traditional platforms hold funds in a vault; Pactvest locks funds in Soroban until the client signs" width="920" />
</p>

<p align="center"><em>Figure: traditional vault vs Pactvest. We do not take custody in a company wallet.</em></p>

---

## Two lanes

Read the diagram left → right. Gray lane = advice. Lime lane = money.

<p align="center">
  <img src="docs/diagrams/judgment-settlement.svg" alt="Judgment stays with the app and AI; settlement is Soroban escrow plus client wallet signatures" width="920" />
</p>

<p align="center"><em>Figure: judgment never pays. Settlement is lock → client sign → release or refund.</em></p>

### Where the money sits

<p align="center">
  <img src="docs/diagrams/wallet-holds.svg" alt="Client wallet funds Soroban escrow; release pays the freelancer; refund returns to the client" width="920" />
</p>

<p align="center"><em>Figure: Client → Soroban escrow → Freelancer (release) or Client (refund).</em></p>

---

## Who it is for

<p align="center">
  <img src="docs/diagrams/roles.svg" alt="Clients lock and release; freelancers deliver; builders use the API" width="920" />
</p>

| Audience | What they get |
| --- | --- |
| **Clients** | Milestone deals, evidence review, Soroban lock, wallet-signed release/refund |
| **Freelancers** | Clear criteria, submit evidence, dispute votes, public reputation from releases |
| **Builders** | Same HTTP API the UI uses (pacts, pay, agent, verify, risk, reputation) |

---

## Products

Surfaces share one rule for pact funds: **only a client-signed Stellar release or refund moves escrow**. AI and x402 agent pay never touch that contract.

<p align="center">
  <img src="docs/diagrams/product-constellation.svg" alt="Pacts and Pay can move funds; Agent, Verify, Risk, Reputation, and API are advisory or builder surfaces" width="920" />
</p>

| Product | What it does | Moves pact escrow? |
| --- | --- | --- |
| **Pacts** | Milestones, evidence, Soroban lock, release, dispute | Yes, when the client signs |
| **Pay** | Direct USDC/XLM with a stored receipt | Separate classic payment |
| **Agent** | x402 paid AI advice (footer / tools) | No |
| **Verify** | Check a deliverable against criteria | No |
| **Risk** | Read a wallet or tx on Horizon (save / clear history) | No |
| **Reputation** | Public card of releases for a wallet | No |
| **API** | Same routes as the UI; writes need a party signature | Only fund / release / refund / Pay |

### Honest scope

- **Stellar testnet only.** Test USDC and XLM have no cash value.
- With `NEXT_PUBLIC_ESCROW_ADDRESS`, the client **locks** funds in Soroban (`contracts/pactvest-escrow`). Release and refund are contract invokes the client signs.
- Without that env var, releases fall back to classic Stellar payments. **Pay** always uses classic payments.
- Without `OPENAI_API_KEY`, the app still runs; AI review reports unavailable.
- Email needs `RESEND_API_KEY` + `MAIL_FROM`; payments still settle on-chain without mail.
- Escrow contract is **unaudited** and testnet-only.
- Agent pay needs `X402_PAY_TO`. That fee is not pact escrow.

---

## Connect a wallet

Pactvest never sees a seed phrase. The browser asks your wallet to sign. Switch the wallet to **Stellar testnet** before you connect. A mainnet signature is rejected.

<p align="center">
  <img src="docs/diagrams/connect-paths.svg" alt="Phone uses Varial or LOBSTR through WalletConnect. Desktop uses extensions. The Varial in-app browser connects directly." width="920" />
</p>

<p align="center"><em>Figure: three ways in. Lime marks the path that actually opens a phone wallet.</em></p>

| Where you are | What to tap |
| --- | --- |
| Phone browser | **Connect**, then **Varial or LOBSTR**. Pick the app you have and approve the session in that app. Albedo and xBull stay in the browser. |
| Desktop browser | **Connect**, then the extension you use: Varial, LOBSTR, or Hana. Albedo and xBull open in a window. **Varial or LOBSTR** is also there if you want the phone app to approve a QR. |
| Inside the Varial app browser | Connect starts the session with that app. You do not install a browser extension. |

On a phone, Varial and LOBSTR are apps, not extensions. The phone sheet uses WalletConnect so those apps can approve the connection.

Set `NEXT_PUBLIC_WALLETCONNECT_PROJECT_ID` if you want your own Reown project. A public client id is built in so the live site can open those apps without extra setup. Add `https://pactvest.vercel.app` and your local origin to the project’s allowed domains when you use your own id.

<p align="center">
  <img src="docs/diagrams/fund-testnet.svg" alt="Turn the wallet to testnet, fund XLM with Friendbot, add a USDC trustline from the Circle faucet, then the client signs the Soroban lock." width="920" />
</p>

<p align="center"><em>Figure: fund the account before a lock or a Pay transfer.</em></p>

- [Friendbot](https://friendbot.stellar.org) for test XLM
- [Circle faucet](https://faucet.circle.com) for test USDC, after the wallet adds the USDC trustline

---

## How a pact moves

<p align="center">
  <img src="docs/diagrams/pact-orbit.svg" alt="Agree, lock escrow, submit, review, decide, release or refund, receipt" width="920" />
</p>

<p align="center"><em>Figure: lime boxes are money steps (lock, release/refund). Everything else is agreement or advice.</em></p>

### Same flow in text

```text
Agree → Structure → Lock (Soroban) → Submit → Optional AI review
       → Decide → Release or Refund (client signs) → Receipt
```

Or as Mermaid (renders on GitHub):

```mermaid
flowchart LR
  A[Agree] --> B[Structure]
  B --> C[Lock in Soroban]
  C --> D[Submit evidence]
  D --> E[Optional AI review]
  E --> F[Client decides]
  F -->|Pay| G[Release]
  F -->|Return| H[Refund]
  G --> I[Receipt + hash]
  H --> I
```

### Milestone states

On-chain / app statuses: `0` Unlocked → `1` Funded → `2` Submitted → `3` Released · `4` Refunded · `5` Disputed.

<p align="center">
  <img src="docs/diagrams/milestone-lifecycle.svg" alt="Unlocked to Funded to Submitted to Released, with refund and dispute branches" width="920" />
</p>

<p align="center"><em>Figure: dispute is one hour. Matching votes unlock release or refund; the client still signs on-chain.</em></p>

---

## Release sequence

This is the only path that pays the freelancer from escrow. If the wallet refuses to sign, nothing is submitted.

<p align="center">
  <img src="docs/diagrams/release-sequence.svg" alt="Client approves, Pactvest returns Soroban XDR, wallet signs, escrow invokes, receipt stored" width="920" />
</p>

<p align="center"><em>Figure: Client → Pactvest → Wallet → Soroban → DB. Follow the numbered arrows top to bottom.</em></p>

```mermaid
sequenceDiagram
  participant C as Client
  participant P as Pactvest
  participant W as Wallet
  participant S as Soroban
  participant D as DB
  C->>P: Approve milestone
  P->>C: Unsigned release XDR
  C->>W: Sign
  W->>P: Signed XDR
  P->>S: Invoke escrow release
  S->>P: Tx hash
  P->>D: Store receipt · status Released
```

---

## System map

<p align="center">
  <img src="docs/diagrams/system-map.svg" alt="Next.js app and wallet connect to Pactvest API, Neon Postgres, and Stellar testnet" width="920" />
</p>

<p align="center"><em>Figure: browser + wallet on the edge; API + Prisma in the middle; Neon and Stellar on the right.</em></p>

**Stack:** Next.js (App Router) · React · Prisma · Neon Postgres · Stellar SDK + Wallets Kit · optional OpenAI · Vercel

---

## Why Stellar

<p align="center">
  <img src="docs/diagrams/why-stellar.svg" alt="Stellar testnet is cheap to try, every payout is a public transaction, wallets work on phone and desktop, and the same shape can move to mainnet later" width="920" />
</p>

<p align="center"><em>Figure: testnet is the product today. Mainnet is a config change, not a new product.</em></p>

| Need | Fit |
| --- | --- |
| Cheap test payments | Friendbot XLM + Circle test USDC |
| Provable settlement | Every release is a tx judges can open |
| Familiar wallets | Varial, LOBSTR, Hana, Albedo, xBull, plus WalletConnect on a phone |
| Path to mainnet | Same shape; swap Horizon, passphrase, USDC issuer later |

---

## Verify on Stellar

Do not trust screenshots alone.

<p align="center">
  <img src="docs/diagrams/verify-path.svg" alt="Pay or release, open receipt, Stellar Expert, confirm the operation" width="920" />
</p>

1. Open [pactvest.vercel.app](https://pactvest.vercel.app)
2. Connect a wallet on **Stellar testnet** (on a phone, use **Varial or LOBSTR**)
3. Create a pact, lock escrow, release a milestone (or use **Pay**)
4. Open the in-app receipt at `/tx/<hash>` (released milestones show the settle hash)
5. Open **Stellar Expert (testnet)** and confirm the operation

**Horizon:** `https://horizon-testnet.stellar.org`  
**Test USDC issuer (Circle):** `GBBD47IF6LWK7P7MDEVSCWR7DPUWV3NY3DTQEVFL4NAT4AQH3ZLLFLA5`  
**Soroban escrow:** [`CD5VI6KX43KFOCRXTRRPZQXFAY67F7CLAFDUQXEBYD2QGWYKY2WYHLLG`](https://stellar.expert/explorer/testnet/contract/CD5VI6KX43KFOCRXTRRPZQXFAY67F7CLAFDUQXEBYD2QGWYKY2WYHLLG)

---

## How to run

<p align="center">
  <img src="docs/diagrams/local-run.svg" alt="Clone, copy env, migrate Prisma, npm run dev, open localhost port 3001" width="920" />
</p>

<p align="center"><em>Figure: from a fresh clone to the local app.</em></p>

### Prerequisites

- Node.js 20+
- Postgres (`DATABASE_URL` + `DATABASE_URL_UNPOOLED`)
- Stellar testnet wallet (Friendbot XLM; USDC needs trustline + Circle faucet)

### Setup

```bash
git clone https://github.com/HerixH/Pactvest.git
cd Pactvest
npm install
cp .env.example .env
```

| Variable | Required | Purpose |
| --- | --- | --- |
| `DATABASE_URL` | Yes | Pooled Postgres (Prisma) |
| `DATABASE_URL_UNPOOLED` | Yes | Direct URL for migrations |
| `HORIZON_URL` | No | Defaults to Horizon testnet |
| `NEXT_PUBLIC_ESCROW_ADDRESS` | No | Soroban escrow `C…` id (enables on-chain lock) |
| `SOROBAN_RPC_URL` | No | Defaults to Soroban testnet RPC |
| `NEXT_PUBLIC_USDC_SAC` | No | Circle testnet USDC SAC |
| `X402_PAY_TO` | No | Agent advice payee (G address) |
| `X402_PRICE` | No | Defaults to `$0.01` |
| `OPENAI_API_KEY` | No | Structure + evidence review |
| `RESEND_API_KEY` / `MAIL_FROM` | No | Email receipts |
| `APP_ORIGIN` | No | Public URL in production |
| `NEXT_PUBLIC_WALLETCONNECT_PROJECT_ID` | No | Your Reown project id for phone wallets. A public client id is used when this is empty |
| `ADMIN_WALLETS` | No | Comma-separated `G…` addresses allowed to open `/admin` |

```bash
npx prisma migrate deploy
npm run dev
```

App: [http://localhost:3001](http://localhost:3001)

### Demo path for judges

1. Open the live site or local app  
2. Connect a **Stellar testnet** wallet. On a phone, choose **Varial or LOBSTR** and approve in the app  
3. Friendbot for XLM; Circle faucet for USDC if needed  
4. **New pact** → lock escrow → submit evidence → client release  
5. Open the receipt hash on Stellar Expert  

Preview Pay overlay without sending: `/pay?preview=processing`

---

## Repository map

<p align="center">
  <img src="docs/diagrams/routes.svg" alt="Routes for a new pact, agreements, pay, receipts, verify, risk, reputation, agent, and the API" width="920" />
</p>

<p align="center"><em>Figure: the surfaces a person actually opens.</em></p>

```text
src/app/              App Router pages + API routes
src/components/       UI (wallet, loaders, receipts)
src/lib/              Stellar, escrow, Prisma, risk, x402
contracts/            Soroban pactvest-escrow (Rust)
prisma/               Schema + migrations
docs/diagrams/        README figures
public/brand/         Mark and lockups
```

Useful routes: `/app` · `/app/new` · `/pay` · `/verify` · `/risk` · `/reputation` · `/agent` · `/api` · `/api/docs`

---

## License and disclaimer

MVP on Stellar testnet. Test assets have no cash value. Do not send mainnet funds here. See [Terms](https://pactvest.vercel.app/terms) and [Privacy](https://pactvest.vercel.app/privacy).
