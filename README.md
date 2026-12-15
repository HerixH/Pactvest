# Pactvest

<p align="center">
  <img src="public/brand/lockup-dark.svg" alt="Pactvest" width="380" />
</p>

<p align="center">
  <img src="docs/diagrams/hero-banner.svg" alt="AI advises. The client wallet pays on Stellar." width="100%" />
</p>

<p align="center">
  <a href="https://pactvest.vercel.app"><strong>Live demo</strong></a>
  ·
  <strong>Stellar testnet</strong>
  ·
  <a href="https://dorahacks.io/hackathon/stellar-hacks-full-orbit">Full Orbit 2026</a>
</p>

Pactvest is trust infrastructure for digital freelance work. A client and a freelancer agree on milestones. The freelancer submits evidence. An optional AI review checks that evidence against the criteria. **Only the client’s Stellar wallet can release funds**, and only when the client signs the payment.

## Contents

- [The problem](#the-problem)
- [Who it is for](#who-it-is-for)
- [Product constellation](#product-constellation)
- [How a pact moves](#how-a-pact-moves)
- [Release sequence](#release-sequence-the-critical-path)
- [System map](#system-map)
- [Why Stellar](#why-stellar)
- [Verify on Stellar](#verify-on-stellar)
- [How to run](#how-to-run)
- [Repository map](#repository-map)

## The problem

Remote work still leans on trust the platform cannot prove:

- **Clients** fear paying for work that never ships, or that fails the brief
- **Freelancers** fear finishing work and never getting paid
- **Escrow intermediaries** add fees, delays, and a third party that holds the money
- **AI review tools** often decide outcomes without a clear settlement path

Pactvest splits that into two lanes: judgment and settlement.

<p align="center">
  <img src="docs/diagrams/judgment-settlement.svg" alt="Judgment stays with the app and AI; settlement only happens when the client signs on Stellar" width="920" />
</p>

<p align="center">
  <img src="docs/diagrams/vs-traditional.svg" alt="Traditional escrow holds funds in a platform vault; Pactvest keeps funds in the client wallet until they sign" width="920" />
</p>

## Who it is for

<p align="center">
  <img src="docs/diagrams/roles.svg" alt="Clients hold funds and sign releases; freelancers deliver; builders integrate the API" width="920" />
</p>

| Audience | What they get |
| --- | --- |
| Clients | Milestone agreements, evidence review, wallet-signed release on Stellar testnet |
| Freelancers | Clear criteria, submit evidence, public reputation from completed releases |
| Builders | The same HTTP API the app uses for pacts, pay, verify, risk, and reputation |

## Product constellation

Six surfaces share one settlement rule: **only a signed Stellar payment moves value**.

<p align="center">
  <img src="docs/diagrams/product-constellation.svg" alt="Escrow and Pay move funds; Verify, Risk, Reputation, and API are advisory or builder surfaces" width="920" />
</p>

| Product | What it does | Moves funds? |
| --- | --- | --- |
| **Escrow** | Client/freelancer pacts with up to 10 milestones, submit, release, dispute | Yes, when the client signs a release |
| **Pay** | Direct USDC or XLM payment with a stored receipt | Yes, when the wallet signs |
| **Verify** | Check a deliverable against acceptance criteria | No |
| **Risk** | Read a Stellar testnet account or transaction (advisory) | No |
| **Reputation** | Public card of releases and Horizon activity for a wallet | No |
| **API** | Same routes the UI calls; writes require the acting party’s signature | Only pay/release routes |

### Honest scope

- Runs on **Stellar testnet** only. Test USDC and test XLM have no cash value
- Releases are **classic Stellar payment operations** signed by the client wallet (Freighter, Lobstr, and others via Stellar Wallets Kit). v0.1 does **not** lock funds in a Soroban escrow contract yet; `NEXT_PUBLIC_ESCROW_ADDRESS` is reserved for that path
- Without `OPENAI_API_KEY`, the app still runs: you edit milestones by hand, and automated review reports that AI is unavailable
- Email receipts need `RESEND_API_KEY` and `MAIL_FROM`; without them, payments still settle on-chain and store locally

## How a pact moves

The workflow is drawn as an orbit on purpose: agreement, delivery, and advice circle the product; **release** is the only step that touches money.

<p align="center">
  <img src="docs/diagrams/pact-orbit.svg" alt="Pactvest orbit workflow from agree through release and receipt" width="920" />
</p>

### Step by step

1. **Agree** – Client describes the work
2. **Structure** – AI (or the client) breaks it into milestones with acceptance tests
3. **Sign pact** – Client confirms the agreement in-app
4. **Submit** – Freelancer posts evidence for a milestone
5. **AI review** – Optional advisory check against the criteria (never moves funds)
6. **Decide** – Client accepts, or either party opens a dispute
7. **Release** – Client wallet signs the Stellar payment
8. **Receipt** – Hash is stored; reputation updates; Stellar Expert can verify it

### Where the money sits

<p align="center">
  <img src="docs/diagrams/wallet-holds.svg" alt="Funds stay in the client wallet until the client signs" width="920" />
</p>

### Milestone lifecycle

<p align="center">
  <img src="docs/diagrams/milestone-lifecycle.svg" alt="Open to submitted to released, with cancel and dispute branches" width="920" />
</p>

Dispute window: **one hour**. If both sides do not agree, the milestone returns to the client and nothing leaves that wallet.

## Release sequence (the critical path)

This is the only path that moves USDC or XLM. If the wallet refuses to sign, nothing is submitted.

<p align="center">
  <img src="docs/diagrams/release-sequence.svg" alt="Sequence: client approves, Pactvest returns XDR, wallet signs, Horizon settles, receipt stored" width="920" />
</p>

## System map

<p align="center">
  <img src="docs/diagrams/system-map.svg" alt="Browser and wallet connect to Pactvest API; Neon Postgres and Horizon testnet" width="920" />
</p>

**Stack:** Next.js (App Router) · React · Prisma · Neon Postgres · Stellar SDK + Wallets Kit · optional OpenAI · Vercel

## Why Stellar

| Need | Fit |
| --- | --- |
| Low-friction test payments | Friendbot XLM + Circle test USDC |
| Clear settlement proof | Every release is a Horizon transaction judges can open |
| Wallet UX freelancers already know | Freighter, Lobstr, and Stellar Wallets Kit |
| Path to production money | Same product shape; swap Horizon, passphrase, and USDC issuer for mainnet later |

## Verify on Stellar

Judges should not trust screenshots alone. Confirm a real settlement:

<p align="center">
  <img src="docs/diagrams/verify-path.svg" alt="Pay or release, open receipt, Stellar Expert, confirm payment operation" width="920" />
</p>

1. Open [pactvest.vercel.app](https://pactvest.vercel.app)
2. Connect a wallet on **Stellar testnet**
3. Complete **Pay** or release a milestone from Escrow
4. Open the in-app receipt at `/tx/<transaction_hash>`
5. Follow the link to **Stellar Expert (testnet)** and check the payment operation

**Horizon:** `https://horizon-testnet.stellar.org`  
**Test USDC issuer (Circle):** `GBBD47IF6LWK7P7MDEVSCWR7DPUWV3NY3DTQEVFL4NAT4AQH3ZLLFLA5`

## How to run

### Prerequisites

- Node.js 20+
- A Postgres database (local or [Neon](https://neon.tech)); `DATABASE_URL` and `DATABASE_URL_UNPOOLED` required
- A Stellar testnet wallet with Friendbot XLM and, for USDC, a trustline + Circle faucet

### One command after setup

```bash
npm run dev
```

App: [http://localhost:3001](http://localhost:3001)

### Setup steps

```bash
git clone https://github.com/HerixH/Pactvest.git
cd Pactvest
npm install
cp .env.example .env
```

Fill `.env` (never commit secrets):

| Variable | Required | Purpose |
| --- | --- | --- |
| `DATABASE_URL` | Yes | Pooled Postgres URL (Prisma) |
| `DATABASE_URL_UNPOOLED` | Yes | Direct URL for migrations |
| `HORIZON_URL` | No | Defaults to `https://horizon-testnet.stellar.org` |
| `USDC_CODE` / `USDC_ISSUER` | No | Defaults to Circle testnet USDC |
| `OPENAI_API_KEY` | No | Milestone structure + evidence review |
| `APP_ORIGIN` | No | Local links; set to your public URL in production |
| `RESEND_API_KEY` / `MAIL_FROM` | No | Email receipts |

Apply schema, then start:

```bash
npx prisma migrate deploy
npm run dev
```

### Demo path for judges

1. Open the live site or local app
2. Connect a wallet on **Stellar testnet**
3. Fund with Friendbot; for USDC, add the trustline and use the Circle faucet (links are in the Pay UI)
4. Create a pact under Escrow, or send a payment under Pay
5. Confirm the transaction on Stellar Expert from the receipt page

Preview the pay processing overlay without sending: `/pay?preview=processing`

## Repository map

```text
src/app/           App Router pages and API routes
src/components/    UI (wallet, loaders, receipts)
src/lib/           Stellar, Prisma, risk, pay, content
prisma/            Schema and Postgres migrations
docs/diagrams/     README workflow artwork
public/brand/      Mark and brand assets
```

Useful routes:

- `/app` – escrow dashboard
- `/app/new` – new pact
- `/pay` – direct payment
- `/verify`, `/risk`, `/reputation`
- `/api` and `/api/docs` – HTTP surface

## License and disclaimer

MVP software on Stellar testnet. Test assets have no cash value. Do not send mainnet funds to this deployment. See in-app [Terms](https://pactvest.vercel.app/terms) and [Privacy](https://pactvest.vercel.app/privacy).
