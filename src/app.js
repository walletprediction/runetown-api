import crypto from "node:crypto";
import cors from "cors";
import express from "express";
import helmet from "helmet";
import { AuthService, isValidSolanaWallet, optionalAuth, requireAuth } from "./auth.js";
import { loadConfig } from "./config.js";
import {
  ACTIVITIES,
  BURN_POINT_MULTIPLIER,
  LOCK_MULTIPLIERS,
  appendFeed,
  buildStateSnapshot,
  computeLeaderboard,
  computeTotals
} from "./game.js";
import { createRateLimiter } from "./rateLimit.js";
import { ARCHETYPES, ISLAND_IDS } from "./seed.js";
import { buildLaunchPayload, verifyTransactionSignature } from "./solana.js";
import { AtomicJsonStore } from "./store.js";
import {
  activitySchema,
  authVerifySchema,
  burnSchema,
  confirmRuneSchema,
  lockSchema,
  prepareRuneSchema,
  unlockSchema
} from "./validation.js";

function parseBody(schema, req, res) {
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      error: "Invalid request payload.",
      code: "VALIDATION_ERROR",
      details: parsed.error.issues.map((i) => ({
        path: i.path.join("."),
        message: i.message
      }))
    });
    return null;
  }
  return parsed.data;
}

export function createApp(configOverrides = {}) {
  const config = loadConfig(configOverrides);
  const store = new AtomicJsonStore(config.dataFile, {
    debounceMs: configOverrides.debounceMs ?? 100
  });
  store.init();

  const auth = new AuthService({ sessionSecret: config.sessionSecret });
  const startedAtMs = Date.now();

  const app = express();
  app.set("trust proxy", 1);

  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: "cross-origin" }
    })
  );

  app.use(
    cors({
      origin:
        config.corsOrigins === "*"
          ? true
          : (origin, cb) => {
              if (!origin || config.corsOrigins.includes(origin)) {
                return cb(null, true);
              }
              return cb(new Error("CORS origin not allowed"));
            },
      credentials: false,
      methods: ["GET", "POST", "OPTIONS"],
      allowedHeaders: ["Content-Type", "Authorization"]
    })
  );

  app.use(express.json({ limit: "256kb" }));

  const generalLimiter = createRateLimiter({
    windowMs: 60_000,
    max: configOverrides.rateLimitMax ?? 180
  });
  const writeLimiter = createRateLimiter({
    windowMs: 60_000,
    max: configOverrides.writeRateLimitMax ?? 60
  });

  app.use("/api", generalLimiter);

  // 1. GET /health
  app.get("/health", (_req, res) => {
    const state = store.getState();
    res.json({
      ok: true,
      service: "runetown-api",
      mode: config.mode,
      rpcConfigured: config.rpcConfigured,
      uptimeSec: Math.floor((Date.now() - startedAtMs) / 1000),
      counts: {
        residents: state.residents.length,
        burns: state.burns.length,
        locks: state.locks.length,
        feed: state.feed.length
      }
    });
  });

  // 2. GET /api/state
  app.get("/api/state", (_req, res) => {
    const state = store.getState();
    res.json(buildStateSnapshot(state, config));
  });

  // 3. GET /api/auth/nonce?wallet=<base58>
  app.get("/api/auth/nonce", writeLimiter, (req, res) => {
    const wallet = typeof req.query.wallet === "string" ? req.query.wallet.trim() : "";
    const issued = auth.issueNonce(wallet);
    if (!issued.ok) {
      return res.status(400).json({ error: issued.error, code: issued.code });
    }
    res.json(issued.data);
  });

  // 4. POST /api/auth/verify
  app.post("/api/auth/verify", writeLimiter, (req, res) => {
    const body = parseBody(authVerifySchema, req, res);
    if (!body) return;

    const result = auth.verifySignature(body);
    if (!result.ok) {
      return res.status(result.status).json({ error: result.error, code: result.code });
    }
    res.json(result.data);
  });

  // 5. GET /api/runes
  app.get("/api/runes", (req, res) => {
    const state = store.getState();
    let list = [...state.residents];

    const island = typeof req.query.island === "string" ? req.query.island.trim() : "";
    if (island) {
      if (!ISLAND_IDS.includes(island)) {
        return res.status(400).json({ error: "Unknown island filter.", code: "INVALID_ISLAND" });
      }
      list = list.filter((r) => r.island === island);
    }

    const archetype = typeof req.query.archetype === "string" ? req.query.archetype.trim() : "";
    if (archetype) {
      if (!ARCHETYPES.includes(archetype)) {
        return res.status(400).json({ error: "Unknown archetype filter.", code: "INVALID_ARCHETYPE" });
      }
      list = list.filter((r) => r.archetype === archetype);
    }

    const sort = typeof req.query.sort === "string" ? req.query.sort.trim() : "points";
    if (sort === "newest") {
      list.sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
    } else if (sort === "points") {
      list.sort((a, b) => b.score - a.score || b.burned - a.burned);
    } else {
      return res.status(400).json({ error: "Invalid sort parameter. Use 'points' or 'newest'.", code: "INVALID_SORT" });
    }

    res.json({ count: list.length, residents: list });
  });

  // 5b. GET /api/runes/:id
  app.get("/api/runes/:id", (req, res) => {
    const state = store.getState();
    const resident = state.residents.find((r) => r.id === req.params.id);
    if (!resident) {
      return res.status(404).json({ error: "Rune resident not found.", code: "NOT_FOUND" });
    }
    const leaderboard = computeLeaderboard(state);
    const entry = leaderboard.find((l) => l.id === resident.id);
    const locks = state.locks.filter((l) => l.residentId === resident.id);
    const burns = state.burns.filter((b) => b.residentId === resident.id);
    res.json({
      resident,
      rank: entry?.rank ?? null,
      feePoolSharePct: entry?.feePoolSharePct ?? 0,
      estimatedPayoutSol: entry?.estimatedPayoutSol ?? 0,
      burns,
      locks
    });
  });

  // 6. POST /api/runes/prepare
  app.post("/api/runes/prepare", writeLimiter, optionalAuth(auth), (req, res) => {
    const body = parseBody(prepareRuneSchema, req, res);
    if (!body) return;

    const wallet = req.auth?.wallet || body.wallet;
    if (!wallet || !isValidSolanaWallet(wallet)) {
      return res.status(400).json({
        error: "Authenticated wallet or valid base58 wallet field is required.",
        code: "WALLET_REQUIRED"
      });
    }

    const state = store.getState();
    const draftId = `draft-${crypto.randomBytes(8).toString("hex")}`;
    const createdAt = new Date().toISOString();

    const draft = {
      id: draftId,
      wallet,
      name: body.name,
      ticker: body.ticker,
      archetype: body.archetype,
      cloakTint: body.cloakTint,
      chestSigil: body.chestSigil,
      role: body.role,
      island: body.island,
      bio: body.bio,
      confirmed: false,
      createdAt
    };

    state.drafts[draftId] = draft;
    store.markDirty();

    const residentPreview = {
      id: `rune-${draftId.slice(6, 14)}`,
      name: draft.name,
      ticker: draft.ticker,
      archetype: draft.archetype,
      cloakTint: draft.cloakTint,
      chestSigil: draft.chestSigil,
      role: draft.role,
      island: draft.island,
      bio: draft.bio,
      ownerWallet: wallet,
      seeded: false,
      score: 100,
      burned: 0,
      locked: 0,
      activities: 0
    };

    const launchPayload = buildLaunchPayload({ config, wallet, draft });

    res.status(201).json({
      draftId,
      residentPreview,
      launchPayload
    });
  });

  // 7. POST /api/runes/confirm
  app.post("/api/runes/confirm", writeLimiter, requireAuth(auth), async (req, res, next) => {
    try {
      const body = parseBody(confirmRuneSchema, req, res);
      if (!body) return;

      const state = store.getState();
      const draft = state.drafts[body.draftId];
      if (!draft) {
        return res.status(404).json({ error: "Rune draft not found.", code: "DRAFT_NOT_FOUND" });
      }
      if (draft.wallet !== req.auth.wallet) {
        return res.status(403).json({ error: "Draft belongs to another wallet.", code: "FORBIDDEN" });
      }
      if (draft.confirmed) {
        return res.status(409).json({ error: "Rune draft has already been confirmed.", code: "DRAFT_ALREADY_CONFIRMED" });
      }

      let verified = false;
      let txMode = "local";
      if (config.rpcConfigured) {
        const check = await verifyTransactionSignature({
          rpcUrl: config.solanaRpcUrl,
          txSignature: body.txSignature
        });
        if (!check.verified) {
          return res.status(400).json({
            error: check.reason || "Transaction confirmation failed.",
            code: "TX_NOT_CONFIRMED"
          });
        }
        verified = true;
        txMode = "live";
      }

      const resident = {
        id: `rune-${crypto.randomBytes(6).toString("hex")}`,
        name: draft.name,
        ticker: draft.ticker,
        archetype: draft.archetype,
        cloakTint: draft.cloakTint,
        chestSigil: draft.chestSigil,
        role: draft.role,
        island: draft.island,
        bio: draft.bio,
        ownerWallet: req.auth.wallet,
        mint: body.mint || null,
        txSignature: body.txSignature || null,
        verified,
        mode: txMode,
        seeded: false,
        score: 100,
        burned: 0,
        locked: 0,
        activities: 0,
        lastActivityAt: null,
        createdAt: new Date().toISOString()
      };

      draft.confirmed = true;
      draft.residentId = resident.id;
      state.residents.push(resident);

      const feedEvent = appendFeed(state, {
        type: "spawn",
        residentId: resident.id,
        residentName: resident.name,
        island: resident.island,
        summary: `${resident.name} ($${resident.ticker}) was carved and arrived on ${resident.island} isle.`,
        pointsDelta: 100,
        seeded: false
      });

      const leaderboard = computeLeaderboard(state);
      const entry = leaderboard.find((l) => l.id === resident.id);
      store.markDirty();

      res.status(201).json({
        resident,
        rank: entry?.rank ?? state.residents.length,
        poolSharePct: entry?.feePoolSharePct ?? 0,
        feedEvent
      });
    } catch (err) {
      next(err);
    }
  });

  // 8. POST /api/actions/activity
  app.post("/api/actions/activity", writeLimiter, requireAuth(auth), (req, res) => {
    const body = parseBody(activitySchema, req, res);
    if (!body) return;

    const state = store.getState();
    const resident = state.residents.find((r) => r.id === body.residentId);
    if (!resident) {
      return res.status(404).json({ error: "Rune resident not found.", code: "NOT_FOUND" });
    }
    if (resident.ownerWallet !== req.auth.wallet) {
      return res.status(403).json({ error: "You do not own this Rune resident.", code: "FORBIDDEN" });
    }

    const now = Date.now();
    if (resident.lastActivityAt) {
      const elapsed = now - Date.parse(resident.lastActivityAt);
      if (elapsed < config.activityCooldownMs) {
        const retryAfterSec = Math.max(1, Math.ceil((config.activityCooldownMs - elapsed) / 1000));
        res.setHeader("Retry-After", String(retryAfterSec));
        return res.status(429).json({
          error: `Resident is resting. Try again in ${retryAfterSec}s.`,
          code: "ACTIVITY_COOLDOWN",
          retryAfterSec
        });
      }
    }

    const act = ACTIVITIES[body.activity];
    const homeBonus = act.homeIsland === body.island ? act.homeBonus : 0;
    const pointsAwarded = act.basePoints + homeBonus;

    resident.island = body.island;
    resident.activities += 1;
    resident.score = Math.round((resident.score + pointsAwarded) * 100) / 100;
    resident.lastActivityAt = new Date(now).toISOString();

    const feedEvent = appendFeed(state, {
      type: "activity",
      residentId: resident.id,
      residentName: resident.name,
      island: resident.island,
      summary: `${resident.name} ${act.verb} on ${resident.island} isle (+${pointsAwarded} pts).`,
      pointsDelta: pointsAwarded,
      seeded: false
    });

    const leaderboard = computeLeaderboard(state);
    const entry = leaderboard.find((l) => l.id === resident.id);
    store.markDirty();

    res.json({
      resident,
      rank: entry?.rank ?? null,
      pointsAwarded,
      homeBonusApplied: homeBonus > 0,
      cooldownEndsAt: new Date(now + config.activityCooldownMs).toISOString(),
      feedEvent
    });
  });

  // 9. POST /api/actions/burn
  app.post("/api/actions/burn", writeLimiter, requireAuth(auth), async (req, res, next) => {
    try {
      const body = parseBody(burnSchema, req, res);
      if (!body) return;

      const state = store.getState();
      const resident = state.residents.find((r) => r.id === body.residentId);
      if (!resident) {
        return res.status(404).json({ error: "Rune resident not found.", code: "NOT_FOUND" });
      }
      if (resident.ownerWallet !== req.auth.wallet) {
        return res.status(403).json({ error: "You do not own this Rune resident.", code: "FORBIDDEN" });
      }

      let verified = false;
      let txMode = "local";
      if (config.rpcConfigured) {
        const check = await verifyTransactionSignature({
          rpcUrl: config.solanaRpcUrl,
          txSignature: body.txSignature
        });
        if (!check.verified) {
          return res.status(400).json({
            error: check.reason || "Burn transaction not confirmed.",
            code: "TX_NOT_CONFIRMED"
          });
        }
        verified = true;
        txMode = "live";
      }

      const pointsAwarded = Math.round(body.amount * BURN_POINT_MULTIPLIER * 100) / 100;
      resident.burned = Math.round((resident.burned + body.amount) * 100) / 100;
      resident.score = Math.round((resident.score + pointsAwarded) * 100) / 100;
      resident.island = "burn";

      const burnRecord = {
        id: `burn-${crypto.randomBytes(6).toString("hex")}`,
        residentId: resident.id,
        residentName: resident.name,
        wallet: req.auth.wallet,
        amount: body.amount,
        pointsAwarded,
        txSignature: body.txSignature || null,
        verified,
        mode: txMode,
        seeded: false,
        createdAt: new Date().toISOString()
      };
      state.burns.unshift(burnRecord);

      const feedEvent = appendFeed(state, {
        type: "burn",
        residentId: resident.id,
        residentName: resident.name,
        island: "burn",
        summary: `${resident.name} permanently burned ${body.amount.toLocaleString()} $RUNETOWN (+${pointsAwarded} pts).`,
        pointsDelta: pointsAwarded,
        seeded: false
      });

      const totals = computeTotals(state);
      store.markDirty();

      res.status(201).json({
        burn: burnRecord,
        resident,
        pointsAwarded,
        totals,
        feedEvent
      });
    } catch (err) {
      next(err);
    }
  });

  // 10. POST /api/actions/lock
  app.post("/api/actions/lock", writeLimiter, requireAuth(auth), async (req, res, next) => {
    try {
      const body = parseBody(lockSchema, req, res);
      if (!body) return;

      const state = store.getState();
      const resident = state.residents.find((r) => r.id === body.residentId);
      if (!resident) {
        return res.status(404).json({ error: "Rune resident not found.", code: "NOT_FOUND" });
      }
      if (resident.ownerWallet !== req.auth.wallet) {
        return res.status(403).json({ error: "You do not own this Rune resident.", code: "FORBIDDEN" });
      }

      let verified = false;
      let txMode = "local";
      if (config.rpcConfigured) {
        const check = await verifyTransactionSignature({
          rpcUrl: config.solanaRpcUrl,
          txSignature: body.txSignature
        });
        if (!check.verified) {
          return res.status(400).json({
            error: check.reason || "Lock transaction not confirmed.",
            code: "TX_NOT_CONFIRMED"
          });
        }
        verified = true;
        txMode = "live";
      }

      const multiplier = LOCK_MULTIPLIERS[body.durationDays];
      const pointsAwarded = Math.round(body.amount * multiplier * 100) / 100;
      const now = Date.now();
      const unlockAt = new Date(now + body.durationDays * 86_400_000).toISOString();

      resident.locked = Math.round((resident.locked + body.amount) * 100) / 100;
      resident.score = Math.round((resident.score + pointsAwarded) * 100) / 100;
      resident.island = "lock";

      const lockRecord = {
        id: `lock-${crypto.randomBytes(6).toString("hex")}`,
        residentId: resident.id,
        residentName: resident.name,
        wallet: req.auth.wallet,
        amount: body.amount,
        durationDays: body.durationDays,
        multiplier,
        pointsAwarded,
        status: "locked",
        txSignature: body.txSignature || null,
        verified,
        mode: txMode,
        seeded: false,
        createdAt: new Date(now).toISOString(),
        unlockAt,
        unlockedAt: null
      };
      state.locks.unshift(lockRecord);

      const feedEvent = appendFeed(state, {
        type: "lock",
        residentId: resident.id,
        residentName: resident.name,
        island: "lock",
        summary: `${resident.name} locked ${body.amount.toLocaleString()} $RUNETOWN for ${body.durationDays}d (${multiplier}x, +${pointsAwarded} pts).`,
        pointsDelta: pointsAwarded,
        seeded: false
      });

      const totals = computeTotals(state);
      store.markDirty();

      res.status(201).json({
        lock: lockRecord,
        multiplier,
        pointsAwarded,
        resident,
        totals,
        feedEvent
      });
    } catch (err) {
      next(err);
    }
  });

  // 11. POST /api/actions/unlock
  app.post("/api/actions/unlock", writeLimiter, requireAuth(auth), (req, res) => {
    const body = parseBody(unlockSchema, req, res);
    if (!body) return;

    const state = store.getState();
    const lockRecord = state.locks.find((l) => l.id === body.lockId);
    if (!lockRecord) {
      return res.status(404).json({ error: "Lock record not found.", code: "NOT_FOUND" });
    }
    if (lockRecord.wallet !== req.auth.wallet) {
      return res.status(403).json({ error: "You do not own this lock.", code: "FORBIDDEN" });
    }
    if (lockRecord.status !== "locked") {
      return res.status(409).json({ error: "Lock has already been unlocked.", code: "ALREADY_UNLOCKED" });
    }

    const now = Date.now();
    const unlockAtMs = Date.parse(lockRecord.unlockAt);
    if (now < unlockAtMs) {
      return res.status(409).json({
        error: "Lock has not matured yet.",
        code: "LOCK_NOT_MATURED",
        unlockAt: lockRecord.unlockAt,
        remainingSec: Math.ceil((unlockAtMs - now) / 1000)
      });
    }

    lockRecord.status = "unlocked";
    lockRecord.unlockedAt = new Date(now).toISOString();

    const resident = state.residents.find((r) => r.id === lockRecord.residentId);
    if (resident) {
      resident.locked = Math.max(0, Math.round((resident.locked - lockRecord.amount) * 100) / 100);
    }

    const feedEvent = appendFeed(state, {
      type: "unlock",
      residentId: lockRecord.residentId,
      residentName: lockRecord.residentName,
      island: "lock",
      summary: `${lockRecord.residentName} unlocked ${lockRecord.amount.toLocaleString()} matured $RUNETOWN.`,
      pointsDelta: 0,
      seeded: false
    });

    const totals = computeTotals(state);
    store.markDirty();

    res.json({
      lock: lockRecord,
      totals,
      feedEvent
    });
  });

  // 12. GET /api/leaderboard
  app.get("/api/leaderboard", (_req, res) => {
    const state = store.getState();
    const leaderboard = computeLeaderboard(state);
    res.json({
      feePoolSol: state.feePoolSol,
      nextPayoutAt: state.nextPayoutAt,
      leaderboard
    });
  });

  // 13. GET /api/feed
  app.get("/api/feed", (req, res) => {
    const state = store.getState();
    const rawLimit = Number(req.query.limit ?? 50);
    const limit = Number.isFinite(rawLimit) ? Math.min(200, Math.max(1, Math.floor(rawLimit))) : 50;
    res.json({
      count: Math.min(limit, state.feed.length),
      feed: state.feed.slice(0, limit)
    });
  });

  // 404 handler
  app.use((_req, res) => {
    res.status(404).json({ error: "Route not found.", code: "NOT_FOUND" });
  });

  // Global error handler
  app.use((err, _req, res, _next) => {
    if (err?.type === "entity.parse.failed") {
      return res.status(400).json({ error: "Malformed JSON body.", code: "INVALID_JSON" });
    }
    if (err?.message === "CORS origin not allowed") {
      return res.status(403).json({ error: "CORS origin not allowed.", code: "CORS_FORBIDDEN" });
    }
    console.error("[runetown-api] Unhandled error:", err);
    res.status(500).json({ error: "Internal server error.", code: "INTERNAL_ERROR" });
  });

  return { app, store, config, auth };
}
