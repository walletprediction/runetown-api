import { z } from "zod";
import { isValidSolanaWallet } from "./auth.js";
import { ACTIVITY_IDS } from "./game.js";
import { ARCHETYPES, ISLAND_IDS, normalizeArchetype } from "./seed.js";

const solanaWalletSchema = z
  .string()
  .trim()
  .refine(isValidSolanaWallet, { message: "Must be a valid base58 Solana public key (32 bytes)." });

const hexColorSchema = z
  .string()
  .trim()
  .regex(/^#[0-9a-fA-F]{6}$/, "Must be a 6-digit hex color like #C85A3A.");

const archetypeSchema = z
  .string()
  .trim()
  .transform(normalizeArchetype)
  .pipe(z.enum(ARCHETYPES));

export const authVerifySchema = z.object({
  wallet: solanaWalletSchema,
  nonce: z.string().trim().min(8).max(128),
  signature: z.string().trim().min(64).max(128)
});

export const prepareRuneSchema = z.object({
  wallet: solanaWalletSchema.optional(),
  name: z.string().trim().min(2).max(40),
  ticker: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z0-9]{2,10}$/, "Ticker must be 2-10 uppercase alphanumeric characters."),
  archetype: archetypeSchema,
  cloakTint: hexColorSchema,
  chestSigil: z.string().trim().min(1).max(32),
  role: z.string().trim().min(2).max(40),
  island: z.enum(ISLAND_IDS).default("capital"),
  bio: z.string().trim().min(4).max(240)
});

export const buildTxSchema = z.object({
  draftId: z.string().trim().min(4).max(80),
  mint: solanaWalletSchema,
  initialBuySol: z.number().finite().min(0).max(5).default(0.01)
});

export const sendTxSchema = z.object({
  signedTxBase64: z
    .string()
    .trim()
    .min(64)
    .max(16384)
    .regex(/^[A-Za-z0-9+/=]+$/, "signedTxBase64 must be valid base64.")
});

export const confirmRuneSchema = z.object({
  draftId: z.string().trim().min(4).max(80),
  mint: solanaWalletSchema.optional(),
  txSignature: z.string().trim().min(32).max(128).optional()
});

export const activitySchema = z.object({
  residentId: z.string().trim().min(2).max(80),
  island: z.enum(ISLAND_IDS),
  activity: z.enum(ACTIVITY_IDS)
});

export const burnSchema = z.object({
  residentId: z.string().trim().min(2).max(80),
  amount: z.number().finite().positive().max(1_000_000_000),
  txSignature: z.string().trim().min(32).max(128).optional()
});

export const lockSchema = z.object({
  residentId: z.string().trim().min(2).max(80),
  amount: z.number().finite().positive().max(1_000_000_000),
  durationDays: z.union([z.literal(7), z.literal(30), z.literal(90)]),
  txSignature: z.string().trim().min(32).max(128).optional()
});

export const unlockSchema = z.object({
  lockId: z.string().trim().min(2).max(80)
});
