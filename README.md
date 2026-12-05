# NairaCast

**Prediction markets for real Nigerian life — the questions Polymarket will never list.**

NairaCast is a standalone Solana prediction-market app built on the
**$PREDICT pm-AMM**. It is not a Seeker product, not a Seeker Exchange
feature, and it does not use Seeker branding. One market, shippable:

> **Will the Naira close above ₦1,400 per US dollar on Monday, Dec 7, 2026,
> per the Central Bank of Nigeria's published NFEM closing rate?**

Trade YES/NO in USDC. Small stakes, phone-first, shareable — challenge a
friend who disagrees with you.

Built for the **Solana Perps and Prediction Markets hackathon**
(submissions close **Tue Dec 8, 2026, 4:00pm ET = 22:00 WAT**).

## Why this is different from Polymarket

| Polymarket / the best ones | NairaCast |
| --- | --- |
| Crypto prices and US politics | African real life: the Naira rate, fuel price, AFCON — questions they never list |
| Built for traders on desktop | Phone-first, small stakes, built to share on X and WhatsApp |
| Anonymous markets | Social: challenge a friend, take the other side, winner takes it |
| Deep liquidity, big stakes | Devnet first, play mUSDC, then small real trades only |

## The market

- **Question:** "Will the Naira close above ₦1,400 per US dollar on Monday,
  Dec 7, 2026, per the Central Bank of Nigeria's published NFEM closing rate?"
- **Resolution source:** CBN published **NFEM closing rate** — the "Closing
  Rate" column. Not the volume-weighted average, not the central reference
  rate, not the parallel-market rate. The CBN publishes several numbers for
  the same day (Dec 3: close ₦1,391, weighted average ₦1,384.56, central
  ₦1,384.06), so the question names exactly one. See
  `../naira-resolution-source-note.md`.
- **Why ₦1,400:** NFEM closes were ₦1,380 → ₦1,382 → ₦1,384 → ₦1,391 over
  Nov 30–Dec 3, so ₦1,400 is a live question, not a foregone conclusion.
- **Why Dec 7, not Dec 8:** the market resolves before the Dec 8 submission
  target, so judges see a resolved outcome and real trades.
- **On-chain name:** `Naira > 1400 on Dec 7? (NFEM close)` — 35 bytes.
  On-chain names are limited to 64 bytes, so the full question cannot be the
  on-chain name; it lives in the UI, this README, and the submission text.
- **Engine:** $PREDICT pm-AMM, program
  `GV1FMGHRYBjQLaghE5fnGuYCuCcpdt3GD5xEX3TwN16y`, USDC collateral,
  2% swap fee (50% protocol / 50% market creator), settlement 1 winning
  token = 1 USDC, no fee. **Not PNP Markets** — a different protocol.
- **Resolution is manual by design:** the market creator is the resolution
  authority; there is no oracle yet. The authority resolves against the named
  CBN figure and records the evidence in `resolution.json`.

## What is real vs simulated — read this first

| Piece | Status |
| --- | --- |
| TypeScript core (`src/`) | **Real code, typechecked** (see "Verification" below). Not yet run against the real SDK/devnet in this environment. |
| Node scripts (`npm run create-market` / `trade` / `claim` / `resolve`) | **Real on-chain path.** Wiring exercised end-to-end against stub SDK modules in `/tmp` only. No real devnet market exists yet — creating one needs a funded devnet wallet (see below). |
| Web demo (`web/`) | **Simulated.** Prices, pool, balances and trades are a local constant-product toy, labelled DEMO MODE in the UI. No transaction is sent. Do not present demo trades as on-chain volume. |
| Wallet connect in the demo | Attempts Phantom (`window.solana`) / Solflare (`window.solflare`) and a read-only devnet mUSDC balance lookup. **Untested here** — no wallet is installed in this environment. |
| Live browser trading | **Not built.** The browser demo does not sign swaps. Live trades run from the Node scripts. |
| Traction / users / trades | **None. Nothing is invented.** Zero users, zero trades, zero volume until real people trade. |

## Quickstart (builder)

```bash
npm install          # installs @pm-amm/sdk, @solana/web3.js, @anchor-lang/core, typescript
cp .env.example .env # then set KEYPAIR_PATH
npm run typecheck    # tsc --noEmit
npm run build        # tsc -> dist/
```

### 1. Get devnet funds

Create a devnet wallet and fund it with the pm-AMM faucet (1,000 mUSDC +
devnet SOL, 1 claim per wallet per hour):

```bash
curl -X POST https://pm-amm-devnet.vercel.app/api/faucet \
  -H 'content-type: application/json' \
  -d '{"wallet":"<YOUR_DEVNET_PUBKEY>"}'
```

Put the keypair JSON at the path in `.env` (`KEYPAIR_PATH`). **Never commit
a keypair file** — `.gitignore` covers `devnet-wallet.json`, `*.keypair.json`
and `.env`. Never paste a mainnet secret key anywhere.

Free RPC for the hackathon (claim on day 1, don't build on the public
endpoint): OrbitFlare Developer free 1 week (orbitflare.com + Discord
ticket) and Helius Developer free 1 month (dashboard.helius.dev, message
@bradyowen on Telegram). Details in
`../pm-amm-builder-starter-pack.md`.

### 2. Create the market (devnet)

```bash
npm run create-market
# → prints the market PDA + Solscan link, saves market.pda.json (gitignored)
```

Seeds at 50% YES with $250 starting liquidity, runs until Dec 8, 00:00 WAT.

### 3. Trade (devnet, small stakes)

```bash
npm run trade -- --side yes --amount 5 [--market <PDA>]
npm run trade -- --side no --amount 10 [--market <PDA>]
```

`--amount` is human USDC. **Slippage warning:** the trade script uses a
loose devnet floor (90% of the raw amount in). Replace it with a fresh
quote from the SDK quote helpers before any mainnet trade — never hand-roll
quotes (stale quotes fail with `SlippageExceeded`).

### 4. Resolve (after the Dec 7 close is published)

```bash
npm run resolve -- --side yes --nfem 1402.5 [--market <PDA>]
```

`--nfem` is the CBN NFEM **closing** rate for Dec 7. The script refuses to
resolve the "wrong" side for the rate given (e.g. `--side no --nfem 1402.5`
fails, because above ₦1,400 means YES). Evidence is saved to
`resolution.json` — include it in the submission.

### 5. Claim

```bash
npm run claim -- [--market <PDA>]
```

1 winning token = 1 mUSDC, only for the winning side, only after resolution.

### 6. Run the web demo locally

```bash
npm run web   # python3 -m http.server 5173 --directory web
# open http://127.0.0.1:5173
```

Demo balance is 1,000 play mUSDC. "Demo controls" at the bottom resolve the
simulated market so the claim flow can be tried end to end.

## Project layout

```
nairacast/
├── market.json            # single source of truth: question, dates, program, mint, RPC
├── package.json           # deps: @pm-amm/sdk, @solana/web3.js, @anchor-lang/core
├── tsconfig.json
├── .env.example / .gitignore
├── src/
│   ├── config.ts          # reads market.json; duration, units, on-chain name
│   ├── client.ts          # AnchorProvider + PmAmmClient from a keypair file
│   ├── market.ts          # create / trade / claim / resolve actions
│   ├── createMarket.ts    # CLI: npm run create-market
│   ├── trade.ts           # CLI: npm run trade -- --side yes|no --amount N
│   ├── claim.ts           # CLI: npm run claim
│   └── resolve.ts         # CLI: npm run resolve -- --side yes|no --nfem N
└── web/
    ├── index.html         # mobile-first market page
    ├── styles.css         # NairaCast identity: ink navy + amber + coral
    └── app.js             # demo engine (simulated) + wallet-connect attempt
```

## Verification (done Sat Dec 5, 2026, in this environment)

- **Real install + typecheck — PASSES (overnight Dec 5).** `npm install`
  with the real packages (`@pm-amm/sdk 0.1.0`, `@solana/web3.js 1.98`,
  `@anchor-lang/core 1.0.1`, TypeScript 5.9) then `npm run typecheck`
  exits 0 and `npm run build` exits 0; all 7 emitted JS modules pass
  `node --check`.
- **Two real bugs were found and fixed by that check, and are fixed in
  this tree:**
  1. `@pm-amm/sdk 0.1.0` requires `@anchor-lang/core ^1.0.1`, but
     `package.json` pinned `^0.31.0` — `npm install` failed with ERESOLVE.
     Fixed: `@anchor-lang/core` is now `^1.0.1`.
  2. `client.send.createMarket()` returns `marketPda` as a base58
     **string**, not a `PublicKey` — `src/market.ts` called
     `.toBase58()` on it and failed typecheck. Fixed: convert with
     `new PublicKey(marketPda)` once in `createNairaMarket`.
- Pure-logic smoke test: on-chain short name 35 bytes (limit 64);
  duration from Dec 5, 02:00 WAT is 252,000s (70h to Dec 8, 00:00 WAT);
  `createMarketArgs` returns 50% seed / $250 liquidity; expired-market
  guard throws as designed.
- CLI wiring exercised end-to-end against **stub** SDK modules in `/tmp`
  (no chain touched): create-market writes `market.pda.json`; trade YES 5
  submits; bad `--side` fails cleanly; resolve YES with nfem 1402.5 writes
  `resolution.json`; resolve NO with nfem 1402.5 correctly refuses
  (mismatch guard); claim submits. All exit codes as expected.
- Web demo: `app.js` passes `node --check`; served locally, all three
  files return HTTP 200. Demo pricing verified: 5 mUSDC → 9.71 YES tokens
  at 50¢; a 25 mUSDC YES buy moves the price to 54.7%.
- **Slippage, corrected:** the SDK has no on-chain quote endpoint. The
  quote helper is `estimateSwapOutput(reserveYes, reserveNo, lEff,
  amountIn, side)` exported from `@pm-amm/sdk` (math module, client-side
  preview) — read the reserves from the on-chain market account, call it
  for a fresh quote, then set `minOutput` to e.g. 99% of the estimate
  (1% slippage) instead of the loose 90% devnet floor in `trade.ts`.
  That floor is still devnet-only and must be replaced before any
  mainnet trade.
- **Not verified / not done:** no real devnet market has been created (no
  funded devnet wallet in this environment; the faucet was not called); no
  real on-chain trade; the browser wallet-connect path is untested; the
  loose devnet slippage floor is not mainnet-safe.

## Submission checklist — hackathons.solana.com

- [ ] Public GitHub repo with this scaffold (work built during the hackathon)
- [ ] Live demo deployed (devnet) + demo video
- [ ] Market created on devnet, PDA in the submission
- [ ] Real trades on the pm-AMM (traction is the biggest weight for the
      PREDICT bounty) — invite first traders; do not fake volume
- [ ] Submission text: what NairaCast is, why pm-AMM (not order book / LMSR /
      constant-product / parimutuel), the market question + CBN NFEM closing
      rate resolution, `resolution.json` evidence
- [ ] Submit before **Tue Dec 8, 22:00 WAT** (target 20:00 WAT for buffer)

Prizes: $50,000 main track ($9,900 / $9,000 / $8,500 / $8,000 / $7,500 /
$7,100). PREDICT bounty: $1,000 **investment** (not a grant) + support to
raise up to $25,000 on Backable. Judging through Dec 15.

## Safety

- Devnet first. Mainnet is **blocked by design** in `src/client.ts` — the
  real USDC mint is not hard-coded and mainnet throws. The pm-AMM has no
  audit and single-key upgrade authority: even if mainnet is enabled later,
  keep real stakes small.
- Resolution is centralised (the creator resolves). Say so in the submission;
  do not present the market as oracle-resolved.

## Still needed (not in this scaffold)

1. **A public GitHub repo** — push this folder, make it public.
2. **A funded devnet wallet** — create it, fund from the faucet, run
   `npm run create-market` for real.
3. **A builder to own the Solana side** + a deploy target for the demo.
4. **First real traders** — who they are, how they are invited, before Dec 8.
5. **Demo video** (≤ 3 min is the Long Tail cap; confirm the Perps form).
6. **Registration on hackathons.solana.com** — login required to register.

## Sources

- pm-AMM hackathon kit: https://predict-pm-amm.dev/hackathon.md (devnet
  constants, faucet, quickstart, burner wallets, gotchas)
- pm-AMM docs: https://predict-pm-amm.dev
- Hackathon page: https://hackathons.solana.com/hackathons/perps-and-prediction-markets
- Reference app (devnet): https://pm-amm-devnet.vercel.app
- Companion notes (parent folder): `naira-prediction-market-build-plan.md`,
  `naira-resolution-source-note.md`, `pm-amm-builder-starter-pack.md`
