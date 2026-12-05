/**
 * NairaCast — Solana / pm-AMM client factory (Node).
 *
 * Builds an AnchorProvider from a local devnet keypair file and returns a
 * PmAmmClient bound to the $PREDICT pm-AMM program and the devnet mock-USDC
 * mint. Devnet only by default: pass NETWORK=mainnet explicitly to use real
 * USDC, and only ever do that with small amounts (no audit, single-key
 * upgrade authority — see README).
 *
 * The keypair file is NEVER committed (see .gitignore). Never paste a
 * mainnet secret key anywhere.
 */
import * as fs from "fs";
import * as path from "path";
import { Connection, Keypair, PublicKey } from "@solana/web3.js";
import { AnchorProvider, Wallet } from "@anchor-lang/core";
import { PmAmmClient } from "@pm-amm/sdk";
import { config } from "./config";

export interface NairaCastClient {
  connection: Connection;
  client: PmAmmClient;
  wallet: Keypair;
  walletAddress: string;
  programId: PublicKey;
  collateralMint: PublicKey;
  network: "devnet" | "mainnet";
}

export interface ClientOptions {
  keypairPath?: string;
  rpcUrl?: string;
  network?: "devnet" | "mainnet";
}

function loadKeypair(keypairPath: string): Keypair {
  const resolved = path.resolve(keypairPath);
  if (!fs.existsSync(resolved)) {
    throw new Error(
      `Keypair file not found: ${resolved}\n` +
        `Create a devnet wallet and fund it from the faucet first ` +
        `(see README "Get devnet funds"). Never commit a keypair file.`,
    );
  }
  const secret = JSON.parse(fs.readFileSync(resolved, "utf8")) as number[];
  return Keypair.fromSecretKey(Uint8Array.from(secret));
}

export function buildClient(opts: ClientOptions = {}): NairaCastClient {
  const network = opts.network ?? (process.env.NETWORK === "mainnet" ? "mainnet" : "devnet");
  const rpcUrl = opts.rpcUrl ?? process.env.RPC_URL ?? config.market.devnetRpc;
  const keypairPath = opts.keypairPath ?? process.env.KEYPAIR_PATH ?? "./devnet-wallet.json";

  const wallet = loadKeypair(keypairPath);
  const connection = new Connection(rpcUrl, "confirmed");
  const provider = new AnchorProvider(connection, new Wallet(wallet), {
    commitment: "confirmed",
  });

  const programId = new PublicKey(config.market.programId);
  // Devnet uses mock USDC (mUSDC). Mainnet uses real USDC — mainnet mint is
  // intentionally NOT hard-coded here: mainnet trading is a deliberate,
  // separate step, not a default.
  const collateralMint = new PublicKey(config.market.devnetMusdcMint);
  if (network === "mainnet") {
    throw new Error(
      "Mainnet is blocked in this scaffold on purpose. The pm-AMM has no audit " +
        "and single-key upgrade authority. If the team decides to trade small " +
        "real amounts on mainnet, wire the real USDC mint in explicitly and " +
        "record the decision in the README first.",
    );
  }

  const client = PmAmmClient.fromProvider(provider, programId, collateralMint);
  return {
    connection,
    client,
    wallet,
    walletAddress: wallet.publicKey.toBase58(),
    programId,
    collateralMint,
    network,
  };
}

/** Resolve the market address from --market, $MARKET_PDA, or market.json. */
export function resolveMarketPda(argv: string[] = process.argv): PublicKey {
  const flagIndex = argv.indexOf("--market");
  const fromFlag = flagIndex >= 0 ? argv[flagIndex + 1] : undefined;
  const address = fromFlag ?? process.env.MARKET_PDA ?? config.market.marketPda ?? undefined;
  if (!address) {
    throw new Error(
      "No market address. Pass --market <PDA>, set MARKET_PDA, or run " +
        "`npm run create-market` first (it saves the address to market.pda.json).",
    );
  }
  return new PublicKey(address);
}

/** Tiny --flag value parser used by the CLI entries. */
export function flagValue(argv: string[], flag: string): string | undefined {
  const i = argv.indexOf(flag);
  return i >= 0 ? argv[i + 1] : undefined;
}
