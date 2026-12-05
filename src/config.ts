/**
 * NairaCast — single source of truth for the launch market.
 *
 * market.json is the config file. Everything (Node scripts and the web demo)
 * reads the same question, threshold, dates and program constants from it,
 * so the market that ships is the market that was agreed — not a copy typed
 * out twice.
 */
import marketJson from "../market.json";

export interface NairaCastMarketConfig {
  question: string;
  shortName: string;
  thresholdNgnPerUsd: number;
  resolutionDate: string;
  resolutionSource: string;
  /** ISO timestamp the market must run until (after the Dec 7 close is published). */
  resolutionEndIso: string;
  initialPriceBps: number;
  startingLiquidityUsdc: number;
  collateral: string;
  programId: string;
  devnetMusdcMint: string;
  devnetRpc: string;
  marketPda: string | null;
}

export interface NairaCastConfig {
  name: string;
  tagline: string;
  network: string;
  market: NairaCastMarketConfig;
}

export const config = marketJson as unknown as NairaCastConfig;

/** The full market question, exactly as it must appear in the UI and submission. */
export const MARKET_QUESTION = config.market.question;

/**
 * On-chain market names are limited to 1..64 bytes, so the full question
 * (140+ chars) cannot be the on-chain name. This short name is ASCII and
 * 35 bytes — well inside the limit — and the full question lives in the
 * UI, the README and the submission text.
 */
export const MARKET_SHORT_NAME = config.market.shortName;

export function marketShortNameByteLength(): number {
  return Buffer.byteLength(MARKET_SHORT_NAME, "utf8");
}

/**
 * Seconds from `now` until the market must end (2026-12-08T00:00:00+01:00),
 * so the Dec 7 NFEM close is published before the market closes.
 * pm-AMM markets must run at least 300 seconds.
 */
export function durationSecsFrom(now: Date = new Date()): number {
  const end = new Date(config.market.resolutionEndIso).getTime();
  const secs = Math.floor((end - now.getTime()) / 1000);
  if (secs < 300) {
    throw new Error(
      `Market end ${config.market.resolutionEndIso} is in the past or too soon ` +
        `(duration would be ${secs}s; minimum is 300s). The Dec 7 market has expired — ` +
        `pick a new resolution date before creating a market.`,
    );
  }
  return secs;
}

/** Args for client.send.createMarket, per the pm-AMM SDK quickstart. */
export function createMarketArgs(now: Date = new Date()): {
  name: string;
  durationSecs: number;
  initialPriceBps: number;
  depositUsdc: number;
} {
  return {
    name: MARKET_SHORT_NAME,
    durationSecs: durationSecsFrom(now),
    initialPriceBps: config.market.initialPriceBps, // 5000 = seeded at 50% YES
    depositUsdc: config.market.startingLiquidityUsdc, // $250 starting liquidity
  };
}

/** USDC has 6 decimals. send.swap / ix builders take raw units. */
export function usdcToRaw(usdc: number): number {
  return Math.round(usdc * 1_000_000);
}

export function rawToUsdc(raw: number): number {
  return raw / 1_000_000;
}
