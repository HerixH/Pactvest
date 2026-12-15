# Pactvest

**Live demo:** [https://pactvest.vercel.app](https://pactvest.vercel.app)  
**Network:** Stellar testnet  
**Hackathon:** [Stellar Hacks: Full Orbit](https://dorahacks.io/hackathon/stellar-hacks-full-orbit) (Dec 2026)

Pactvest is trust infrastructure for digital freelance work. A client and a freelancer agree on milestones. The freelancer submits evidence. An optional AI review checks that evidence against the criteria. **Only the client’s Stellar wallet can release funds**, and only when the client signs the payment.

This README explains the problem, who the product is for, how a pact moves, what runs on Stellar today, and how to run the project locally or use the live demo.

## The problem

Remote work still leans on trust that the platform cannot prove:

- **Clients** fear paying for work that never ships, or that fails the brief
- **Freelancers** fear finishing work and never getting paid
- **Escrow intermediaries** add fees, delays, and a third party that holds the money
- **AI “review” products** often decide outcomes without a clear settlement path

Pactvest keeps **judgment** and **settlement** separate. AI can structure a deal and comment on deliverables. Settlement happens only as a **Stellar payment the client signs**. In v0.1, USDC or XLM stays in the client wallet until that signature. No admin key can move those funds.

## Who it is for

| Audience | What they get |
| --- | --- |
| Clients | Milestone agreements, evidence review, wallet-signed release on Stellar testnet |
| Freelancers | Clear criteria, submit evidence, public reputation from completed releases |
| Builders | The same HTTP API the app uses for pacts, pay, verify, risk, and reputation |

## What you can do today (v0.1)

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
- Releases are **classic Stellar payment operations** signed by the client wallet (Freighter, Lobstr, and other wallets via Stellar Wallets Kit). v0.1 does **not** lock funds in a Soroban escrow contract yet; `NEXT_PUBLIC_ESCROW_ADDRESS` is reserved for that path
- Without `OPENAI_API_KEY`, the app still runs: you edit milestones by hand, and automated review reports that AI is unavailable
- Email receipts need `RESEND_API_KEY` and `MAIL_FROM`; without them, payments still settle on-chain and store locally

## How a pact moves

```mermaid
flowchart LR
  A[Describe the work] --> B[Structure milestones]
  B --> C[Client signs the agreement]
  C --> D[Freelancer submits evidence]
  D --> E[Optional AI review]
  E --> F{Client decision}
  F -->|Release| G[Client wallet signs Stellar payment]
  F -->|Dispute| H[One-hour window to agree]
  H -->|No agreement| I[Milestone returns to client<br/>no funds leave]
  G --> J[Receipt + reputation]
```

### Milestone states (simplified)

```mermaid
stateDiagram-v2
  [*] --> Open: Agreement created
  Open --> Submitted: Freelancer submits evidence
  Open --> Cancelled: Client cancels before submit
  Submitted --> Released: Client signs payment
  Submitted --> Disputed: Either party disputes
  Disputed --> Released: Parties agree and client pays
  Disputed --> Returned: Window ends without agreement
  Released --> [*]
  Cancelled --> [*]
  Returned --> [*]
```

Dispute window: **one hour**. If both sides do not agree, the milestone returns to the client and nothing leaves that wallet.

## Architecture

```mermaid
flowchart TB
  subgraph Client["Browser"]
    UI[Next.js app]
    W[Stellar wallet]
  end

  subgraph App["Pactvest"]
    API[App Router API routes]
    AI[Optional OpenAI review]
    DB[(Neon Postgres)]
  end

  subgraph Stellar["Stellar testnet"]
    H[Horizon]
    USDC[Test USDC]
  end

  UI --> API
  UI --> W
  W -->|signed XDR| API
  API --> DB
  API --> AI
  API --> H
  H --> USDC
```

**Stack:** Next.js (App Router), React, Prisma, Neon Postgres, Stellar SDK + Wallets Kit, optional OpenAI, Vercel hosting.

Settlement rule in one line: **the app prepares the payment; the wallet signs; Horizon accepts; Pactvest stores the receipt.**

## Verify on Stellar

Judges can confirm settlement without trusting the UI alone:

1. Open the [live demo](https://pactvest.vercel.app), connect a **testnet** wallet, and complete a Pay or milestone release
2. Open the receipt at `/tx/<hash>`
3. Follow the Stellar Expert link (testnet explorer) for that hash

Horizon endpoint used by the app: `https://horizon-testnet.stellar.org`  
Test USDC issuer (Circle testnet): `GBBD47IF6LWK7P7MDEVSCWR7DPUWV3NY3DTQEVFL4NAT4AQH3ZLLFLA5`

After you produce a transaction, paste a few hashes here for judges (optional but helpful):

| Purpose | Hash |
| --- | --- |
| Sample Pay / release | _add after your demo run_ |
| Sample Pay / release | _add after your demo run_ |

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
| `APP_ORIGIN` | No | Defaults for local links; set to your public URL in production |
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
5. Confirm the hash on Stellar Expert from the receipt page

Preview the pay processing overlay without sending: `/pay?preview=processing`

## Repository map

```text
src/app/          App Router pages and API routes
src/components/   UI (wallet, loaders, receipts)
src/lib/          Stellar, Prisma, risk, pay, content
prisma/           Schema and Postgres migrations
public/brand/     Mark and brand assets
```

Useful routes:

- `/app` – escrow dashboard  
- `/app/new` – new pact  
- `/pay` – direct payment  
- `/verify`, `/risk`, `/reputation`  
- `/api` and `/api/docs` – HTTP surface  

## License and disclaimer

MVP software on Stellar testnet. Test assets have no cash value. Do not send mainnet funds to this deployment. See in-app [Terms](https://pactvest.vercel.app/terms) and [Privacy](https://pactvest.vercel.app/privacy).
