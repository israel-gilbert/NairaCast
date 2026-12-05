/**
 * NairaCast — market actions on the $PREDICT pm-AMM.
 *
 * Units (pm-AMM rule, from the SDK docs): `send.*` takes USDC in HUMAN
 * units (50 = 50 mUSDC), EXCEPT `send.swap` and `send.redeemPair`, which
 * take RAW 6-decimal units (5_000_000 = 5 mUSDC).
 *
 * Slippage: do not hand-roll quotes. The SDK's quote helpers account for
 * fee and reserve accrual; a stale quote fails with SlippageExceeded.
 * tradeYes/tradeNo below take a `minOutRaw` computed by the caller from a
 * fresh on-chain quote (see trade.ts — the current floor is intentionally
 * loose on devnet and MUST be replaced with a real quote helper before any
 * mainnet trade). Settlement is 1 winning token = 1 USDC, no fee.
 *
 * Resolution is MANUAL by design in pm-AMM today: whoever created the
 * market is its authority and resolves it after endTs. There is no oracle.
 * For NairaCast the authority resolves against ONE named number — the CBN
 * published NFEM closing rate for Mon Dec 7, 2026 — and the exact figure
 * must be recorded in the submission (see resolve.ts).
 */
import { PublicKey } from "@solana/web3.js";
import { buildClient, resolveMarketPda, type NairaCastClient } from "./client";
import { config, createMarketArgs, MARKET_QUESTION, usdcToRaw } from "./config";
import * as fs from "fs";

export type Side = "yes" | "no";
export type SwapDirection = "usdcToYes" | "usdcToNo";

/** Loose devnet slippage floor: 90% of the raw USDC paid, in token units. */
export function looseMinOutRaw(usdcIn: number): number {
  return Math.floor(usdcToRaw(usdcIn) * 0.9);
}

export async function createNairaMarket(ctx: NairaCastClient): Promise<PublicKey> {
  const args = createMarketArgs();
  // Real SDK (@pm-amm/sdk 0.1.0): createMarket returns marketPda as a
  // base58 STRING, not a PublicKey. Convert it once, here.
  const { marketPda } = await ctx.client.send.createMarket(args);
  const marketPdaKey = new PublicKey(marketPda);
  const record = {
    question: MARKET_QUESTION,
    shortName: args.name,
    marketPda: marketPdaKey.toBase58(),
    createdAt: new Date().toISOString(),
    createdBy: ctx.walletAddress,
    network: ctx.network,
    programId: config.market.programId,
    resolutionSource: config.market.resolutionSource,
    resolutionDate: config.market.resolutionDate,
    thresholdNgnPerUsd: config.market.thresholdNgnPerUsd,
    explorer: `https://solscan.io/account/${marketPdaKey.toBase58()}?cluster=devnet`,
  };
  fs.writeFileSync("market.pda.json", JSON.stringify(record, null, 2) + "\n", "utf8");
  return marketPdaKey;
}

export async function trade(
  ctx: NairaCastClient,
  market: PublicKey,
  side: Side,
  usdcIn: number,
  minOutRaw: number,
): Promise<unknown> {
  if (!(usdcIn > 0)) throw new Error("Trade amount must be > 0 USDC.");
  const direction: SwapDirection = side === "yes" ? "usdcToYes" : "usdcToNo";
  return ctx.client.send.swap(market, direction, usdcToRaw(usdcIn), minOutRaw);
}

export async function claimWinnings(ctx: NairaCastClient, market: PublicKey): Promise<unknown> {
  // 1 winning token = 1 mUSDC. Only callable after the market is resolved
  // and only pays the winning side.
  return ctx.client.send.claimWinnings(market);
}

export async function resolveMarket(
  ctx: NairaCastClient,
  market: PublicKey,
  side: Side,
  nfemClosingRate: number,
): Promise<unknown> {
  // The resolver is the market authority (the creator's wallet).
  // Record the evidence: the CBN NFEM closing rate for Dec 7, 2026.
  const evidence = {
    market: market.toBase58(),
    question: MARKET_QUESTION,
    resolution: side,
    nfemClosingRate,
    threshold: config.market.thresholdNgnPerUsd,
    source: config.market.resolutionSource,
    resolvedAt: new Date().toISOString(),
    resolvedBy: ctx.walletAddress,
  };
  fs.writeFileSync("resolution.json", JSON.stringify(evidence, null, 2) + "\n", "utf8");
  return ctx.client.send.resolveMarket(market, side);
}

export function defaultContext(): { ctx: NairaCastClient; market: PublicKey } {
  const ctx = buildClient();
  const market = resolveMarketPda();
  return { ctx, market };
}
