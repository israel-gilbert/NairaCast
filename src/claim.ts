/**
 * Claim winnings on a resolved NairaCast market (devnet).
 *
 * Usage:
 *   npm run claim -- [--market <PDA>]
 *
 * Only pays the winning side, 1 winning token = 1 mUSDC, no fee.
 * The market must already be resolved (see resolve.ts).
 */
import { buildClient, resolveMarketPda } from "./client";
import { claimWinnings } from "./market";

async function main(): Promise<void> {
  const ctx = buildClient();
  const market = resolveMarketPda();
  console.log(`Claiming winnings on ${market.toBase58()} as ${ctx.walletAddress}`);
  const sig = await claimWinnings(ctx, market);
  console.log("Claim submitted:", JSON.stringify(sig));
}

main().catch((err: unknown) => {
  console.error("claim failed:", err instanceof Error ? err.message : err);
  process.exitCode = 1;
});
