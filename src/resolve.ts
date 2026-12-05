/**
 * Resolve the NairaCast market — MANUAL, by the market authority.
 *
 * Usage:
 *   npm run resolve -- --side yes --nfem 1402.5 [--market <PDA>]
 *   npm run resolve -- --side no  --nfem 1391   [--market <PDA>]
 *
 * --side is the winning side. --nfem is the CBN published NFEM CLOSING
 * rate for Monday Dec 7, 2026 (the "Closing Rate" column — NOT the
 * volume-weighted average, NOT the central reference rate, NOT the
 * parallel-market rate). The rate is written to resolution.json as the
 * public evidence for the outcome, and must be quoted in the submission.
 *
 * Only the market creator's wallet can resolve. Only resolve after endTs
 * (Dec 8, 00:00 WAT) and only once the CBN has published the Dec 7 close.
 */
import { buildClient, flagValue, resolveMarketPda } from "./client";
import { resolveMarket, type Side } from "./market";
import { config } from "./config";

async function main(): Promise<void> {
  const side = flagValue(process.argv, "--side") as Side | undefined;
  const nfemRaw = flagValue(process.argv, "--nfem");
  if (side !== "yes" && side !== "no") {
    throw new Error("Pass --side yes|no (the winning side)");
  }
  const nfem = nfemRaw === undefined ? NaN : Number(nfemRaw);
  if (!Number.isFinite(nfem) || nfem <= 0) {
    throw new Error("Pass --nfem <CBN NFEM closing rate for Dec 7, 2026> (e.g. --nfem 1402.5)");
  }
  const expected: Side = nfem > config.market.thresholdNgnPerUsd ? "yes" : "no";
  if (side !== expected) {
    throw new Error(
      `Mismatch: NFEM close ${nfem} vs threshold ${config.market.thresholdNgnPerUsd} ` +
        `means the winning side is ${expected.toUpperCase()}, not ${side.toUpperCase()}. ` +
        `Check you used the Closing Rate column, not the weighted average.`,
    );
  }
  const ctx = buildClient();
  const market = resolveMarketPda();
  console.log(`Resolving ${market.toBase58()} as ${side.toUpperCase()} (NFEM close ${nfem})`);
  const sig = await resolveMarket(ctx, market, side, nfem);
  console.log("Resolve submitted:", JSON.stringify(sig));
  console.log("Evidence saved to resolution.json — include it in the submission.");
}

main().catch((err: unknown) => {
  console.error("resolve failed:", err instanceof Error ? err.message : err);
  process.exitCode = 1;
});
