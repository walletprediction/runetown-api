import crypto from "node:crypto";
import path from "node:path";
import dotenv from "dotenv";

dotenv.config({ quiet: true });

export function loadConfig(overrides = {}) {
  const nodeEnv = overrides.nodeEnv ?? process.env.NODE_ENV ?? "development";
  const isProd = nodeEnv === "production";

  let sessionSecret = (overrides.sessionSecret ?? process.env.SESSION_SECRET ?? "").trim();
  let ephemeralSecret = false;

  if (!sessionSecret) {
    // Auto-generate secret so container boots cleanly even before manual secret pinning
    sessionSecret = crypto.randomBytes(32).toString("hex");
    ephemeralSecret = true;
    if (!overrides.silent) {
      console.warn(
        "[runetown-api] SESSION_SECRET not set; using ephemeral random dev secret (sessions reset on restart)."
      );
    }
  }

  const solanaRpcUrl = (overrides.solanaRpcUrl ?? process.env.SOLANA_RPC_URL ?? "").trim();
  const runetownMint = (overrides.runetownMint ?? process.env.RUNETOWN_MINT ?? "").trim();
  const treasuryVault = (overrides.treasuryVault ?? process.env.TREASURY_VAULT ?? "").trim();
  const lockVaultPubkey = (
    overrides.lockVaultPubkey ??
    process.env.LOCK_VAULT_PUBKEY ??
    treasuryVault
  ).trim();
  const pumpportalApiKey = (overrides.pumpportalApiKey ?? process.env.PUMPPORTAL_API_KEY ?? "").trim();

  const corsRaw = overrides.corsOrigin ?? process.env.CORS_ORIGIN ?? "*";
  const corsOrigins =
    corsRaw === "*"
      ? "*"
      : corsRaw
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean);

  const port = Number(overrides.port ?? process.env.PORT ?? 8787);
  const dataFile = path.resolve(overrides.dataFile ?? process.env.DATA_FILE ?? "./data/state.json");
  const activityCooldownMs = Number(
    overrides.activityCooldownMs ?? process.env.ACTIVITY_COOLDOWN_MS ?? 60_000
  );

  return {
    nodeEnv,
    isProd,
    port,
    corsOrigins,
    dataFile,
    sessionSecret,
    ephemeralSecret,
    solanaRpcUrl,
    rpcConfigured: Boolean(solanaRpcUrl),
    mode: solanaRpcUrl ? "live" : "local",
    runetownMint: runetownMint || null,
    treasuryVault: treasuryVault || null,
    lockVaultPubkey: lockVaultPubkey || null,
    pumpportalApiKey: pumpportalApiKey || null,
    publicBaseUrl: (overrides.publicBaseUrl ?? process.env.PUBLIC_BASE_URL ?? "https://runetown-api.onrender.com").trim(),
    activityCooldownMs
  };
}
