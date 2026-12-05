/**
 * Trade YES or NO on the NairaCast market (devnet, mUSDC).
 *
 * Usage:
 *   npm run trade -- --side yes --amount 5 [--market <PDA>]
 *   npm run trade -- --side no --amount 10 [--market <PDA>]
 *
 * --amount is in human USDC (5 = 5 mUSDC). Small stakes only on devnet.
 *
 * SLIPPAGE WARNING: minOut here is a loose devnet floor (90% of the raw
 * amount in). It is intentionally loose so devnet trades do not fail on
 * stale quotes. Before ANY mainnet trade, replace it with a fresh quote
 * from the SDK quote helpers (quoteSwap/minOutput) — never hand-roll it.
 */
import { buildClient, flagValue, resolveMarketPda } from "./client";
import { looseMinOutRaw, trade, type Side } from "./market";

async function main(): Promise<void> {
  const side = flagValue(process.argv, "--side") as Side | undefined;
  const amountRaw = flagValue(process.argv, "--amount");
  if (side !== "yes" && side !== "no") {
    throw new Error("Pass --side yes|no");
  }
  const amount = amountRaw === undefined ? NaN : Number(amountRaw);
  if (!Number.isFinite(amount) || amount <= 0) {
    throw new Error("Pass --amount <USDC, human units, > 0> (e.g. --amount 5)");
  }
  const ctx = buildClient();
  const market = resolveMarketPda();
  console.log(`Trading ${amount} mUSDC -> ${side.toUpperCase()} on ${market.toBase58()}`);
  const minOut = looseMinOutRaw(amount);
  const sig = await trade(ctx, market, side, amount, minOut);
  console.log("Trade submitted:", JSON.stringify(sig));
}

main().catch((err: unknown) => {
  console.error("trade failed:", err instanceof Error ? err.message : err);
  process.exitCode = 1;
});
