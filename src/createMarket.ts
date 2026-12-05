/**
 * Create the NairaCast launch market on Solana devnet.
 *
 * Usage:
 *   npm run build
 *   npm run create-market
 *
 * Requires: KEYPAIR_PATH (default ./devnet-wallet.json) funded with devnet
 * SOL + mUSDC from the faucet (see README). Writes the market address to
 * market.pda.json (gitignored) and prints the Solscan link.
 */
import { buildClient } from "./client";
import { createNairaMarket } from "./market";
import { MARKET_QUESTION, MARKET_SHORT_NAME, marketShortNameByteLength } from "./config";

async function main(): Promise<void> {
  console.log("NairaCast — creating launch market (devnet)");
  console.log(`  Question: ${MARKET_QUESTION}`);
  console.log(`  On-chain name (${marketShortNameByteLength()} bytes): ${MARKET_SHORT_NAME}`);
  const ctx = buildClient();
  console.log(`  Builder wallet: ${ctx.walletAddress}`);
  const marketPda = await createNairaMarket(ctx);
  console.log(`\nMarket created: ${marketPda.toBase58()}`);
  console.log(`Explorer: https://solscan.io/account/${marketPda.toBase58()}?cluster=devnet`);
  console.log("Saved to market.pda.json — share that address with traders.");
}

main().catch((err: unknown) => {
  console.error("create-market failed:", err instanceof Error ? err.message : err);
  process.exitCode = 1;
});
