import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import bs58 from "bs58";
import nacl from "tweetnacl";
import { createApp } from "../src/app.js";

function createWallet() {
  const kp = nacl.sign.keyPair();
  const wallet = bs58.encode(kp.publicKey);
  const sign = (message) => {
    const bytes = new TextEncoder().encode(message);
    const sig = nacl.sign.detached(bytes, kp.secretKey);
    return bs58.encode(sig);
  };
  return { wallet, sign, kp };
}

async function startServer(dataFile, sessionSecret) {
  const { app, store, config } = createApp({
    dataFile,
    sessionSecret,
    nodeEnv: "test",
    silent: true,
    debounceMs: 25,
    activityCooldownMs: 60_000
  });

  const server = await new Promise((resolve) => {
    const s = app.listen(0, "127.0.0.1", () => resolve(s));
  });

  const addr = server.address();
  const baseUrl = `http://127.0.0.1:${addr.port}`;

  async function req(method, urlPath, { body, token } = {}) {
    const headers = {};
    if (body !== undefined) headers["content-type"] = "application/json";
    if (token) headers["authorization"] = `Bearer ${token}`;
    const res = await fetch(`${baseUrl}${urlPath}`, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined
    });
    const json = await res.json();
    return { status: res.status, json };
  }

  async function close() {
    await store.flush();
    await new Promise((resolve, reject) => server.close((err) => (err ? reject(err) : resolve())));
  }

  return { req, close, store, config, baseUrl };
}

async function run() {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "runetown-api-test-"));
  const dataFile = path.join(tmpDir, "state.json");
  const sessionSecret = "test-session-secret-runetown-smoke-0123456789abcdef";

  const user = createWallet();
  const otherUser = createWallet();

  let srv = await startServer(dataFile, sessionSecret);

  try {
    // 1. Health check
    const health = await srv.req("GET", "/health");
    assert.equal(health.status, 200);
    assert.equal(health.json.ok, true);
    assert.equal(health.json.service, "runetown-api");
    assert.equal(health.json.mode, "local");
    assert.equal(health.json.rpcConfigured, false);
    assert.equal(health.json.counts.residents, 12);
    console.log("PASS: GET /health");

    // 2. State snapshot
    const stateRes = await srv.req("GET", "/api/state");
    assert.equal(stateRes.status, 200);
    assert.equal(stateRes.json.islands.length, 4);
    assert.equal(stateRes.json.residents.length, 12);
    assert.equal(stateRes.json.residents.every((r) => r.seeded === true), true);
    const initialBurned = stateRes.json.totals.burnedTokens;
    const initialLocked = stateRes.json.totals.lockedTokens;
    console.log("PASS: GET /api/state");

    // 3. Auth nonce + Ed25519 verify (reject tampered, accept valid, reject replay)
    const badNonce = await srv.req("GET", "/api/auth/nonce?wallet=not-a-valid-wallet");
    assert.equal(badNonce.status, 400);
    assert.equal(badNonce.json.code, "INVALID_WALLET");

    const nonceRes = await srv.req("GET", `/api/auth/nonce?wallet=${user.wallet}`);
    assert.equal(nonceRes.status, 200);
    assert.equal(nonceRes.json.wallet, user.wallet);
    assert.ok(nonceRes.json.nonce);
    assert.ok(nonceRes.json.message.includes(nonceRes.json.nonce));

    // Tampered signature must be rejected
    const tamperedSig = user.sign(`${nonceRes.json.message}-TAMPERED`);
    const badVerify = await srv.req("POST", "/api/auth/verify", {
      body: { wallet: user.wallet, nonce: nonceRes.json.nonce, signature: tamperedSig }
    });
    assert.equal(badVerify.status, 401);
    assert.equal(badVerify.json.code, "INVALID_SIGNATURE");

    // Valid signature must succeed
    const validSig = user.sign(nonceRes.json.message);
    const verifyRes = await srv.req("POST", "/api/auth/verify", {
      body: { wallet: user.wallet, nonce: nonceRes.json.nonce, signature: validSig }
    });
    assert.equal(verifyRes.status, 200);
    assert.equal(verifyRes.json.wallet, user.wallet);
    assert.ok(verifyRes.json.token);
    const token = verifyRes.json.token;

    // Replaying same nonce must fail
    const replayRes = await srv.req("POST", "/api/auth/verify", {
      body: { wallet: user.wallet, nonce: nonceRes.json.nonce, signature: validSig }
    });
    assert.equal(replayRes.status, 401);
    console.log("PASS: Auth nonce + Ed25519 verification + tamper/replay rejection");

    // Also authenticate second user for ownership tests
    const otherNonce = await srv.req("GET", `/api/auth/nonce?wallet=${otherUser.wallet}`);
    const otherVerify = await srv.req("POST", "/api/auth/verify", {
      body: {
        wallet: otherUser.wallet,
        nonce: otherNonce.json.nonce,
        signature: otherUser.sign(otherNonce.json.message)
      }
    });
    const otherToken = otherVerify.json.token;

    // 4. Filter /api/runes
    const burnRunes = await srv.req("GET", "/api/runes?island=burn&sort=points");
    assert.equal(burnRunes.status, 200);
    assert.equal(burnRunes.json.count, 3);
    assert.equal(burnRunes.json.residents.every((r) => r.island === "burn"), true);

    const archRunes = await srv.req("GET", "/api/runes?archetype=terracotta-hood");
    assert.equal(archRunes.status, 200);
    assert.equal(archRunes.json.count, 1);
    console.log("PASS: GET /api/runes filters");

    // 5. Prepare & confirm Rune
    const prepRes = await srv.req("POST", "/api/runes/prepare", {
      token,
      body: {
        name: "Ashen Carver",
        ticker: "ASHN",
        archetype: "charcoal-copper",
        cloakTint: "#303238",
        chestSigil: "ember-ring",
        role: "Kiln Scout",
        island: "market",
        bio: "Carved from river clay and fired on Burn Isle."
      }
    });
    assert.equal(prepRes.status, 201);
    assert.ok(prepRes.json.draftId);
    assert.equal(prepRes.json.launchPayload.txMode, "unsigned-local-preview");

    const confirmRes = await srv.req("POST", "/api/runes/confirm", {
      token,
      body: { draftId: prepRes.json.draftId }
    });
    assert.equal(confirmRes.status, 201);
    const residentId = confirmRes.json.resident.id;
    assert.equal(confirmRes.json.resident.seeded, false);
    assert.equal(confirmRes.json.resident.verified, false);
    assert.equal(confirmRes.json.resident.mode, "local");
    assert.equal(confirmRes.json.resident.ownerWallet, user.wallet);

    // Appears in /api/runes/:id and /api/runes
    const singleRune = await srv.req("GET", `/api/runes/${residentId}`);
    assert.equal(singleRune.status, 200);
    assert.equal(singleRune.json.resident.name, "Ashen Carver");
    console.log("PASS: POST /api/runes/prepare & /api/runes/confirm");

    // 6. Activity earn + ownership check + cooldown 429
    const forbiddenAct = await srv.req("POST", "/api/actions/activity", {
      token: otherToken,
      body: { residentId, island: "market", activity: "trade-stall" }
    });
    assert.equal(forbiddenAct.status, 403);

    const actRes = await srv.req("POST", "/api/actions/activity", {
      token,
      body: { residentId, island: "market", activity: "trade-stall" }
    });
    assert.equal(actRes.status, 200);
    assert.equal(actRes.json.pointsAwarded, 160); // 120 base + 40 home bonus
    assert.equal(actRes.json.homeBonusApplied, true);
    assert.equal(actRes.json.resident.activities, 1);

    const cooldownRes = await srv.req("POST", "/api/actions/activity", {
      token,
      body: { residentId, island: "capital", activity: "bridge-patrol" }
    });
    assert.equal(cooldownRes.status, 429);
    assert.equal(cooldownRes.json.code, "ACTIVITY_COOLDOWN");
    console.log("PASS: POST /api/actions/activity + ownership + 429 cooldown");

    // 7. Burn action
    const burnRes = await srv.req("POST", "/api/actions/burn", {
      token,
      body: { residentId, amount: 1000 }
    });
    assert.equal(burnRes.status, 201);
    assert.equal(burnRes.json.pointsAwarded, 2500);
    assert.equal(burnRes.json.totals.burnedTokens, initialBurned + 1000);
    assert.equal(burnRes.json.resident.burned, 1000);
    console.log("PASS: POST /api/actions/burn");

    // 8. Lock 30d action + premature unlock 409 rejection + matured unlock
    const lockRes = await srv.req("POST", "/api/actions/lock", {
      token,
      body: { residentId, amount: 500, durationDays: 30 }
    });
    assert.equal(lockRes.status, 201);
    assert.equal(lockRes.json.multiplier, 3.0);
    assert.equal(lockRes.json.pointsAwarded, 1500);
    assert.equal(lockRes.json.totals.lockedTokens, initialLocked + 500);
    const lockId = lockRes.json.lock.id;

    // Premature unlock must return 409
    const earlyUnlock = await srv.req("POST", "/api/actions/unlock", {
      token,
      body: { lockId }
    });
    assert.equal(earlyUnlock.status, 409);
    assert.equal(earlyUnlock.json.code, "LOCK_NOT_MATURED");

    // Simulate maturity and verify unlock succeeds
    const liveLock = srv.store.getState().locks.find((l) => l.id === lockId);
    liveLock.unlockAt = new Date(Date.now() - 1000).toISOString();
    const maturedUnlock = await srv.req("POST", "/api/actions/unlock", {
      token,
      body: { lockId }
    });
    assert.equal(maturedUnlock.status, 200);
    assert.equal(maturedUnlock.json.lock.status, "unlocked");
    assert.equal(maturedUnlock.json.totals.lockedTokens, initialLocked);
    console.log("PASS: POST /api/actions/lock (30d) + 409 early unlock + matured unlock");

    // 9. Leaderboard normalized top-10 fee pool shares
    const lbRes = await srv.req("GET", "/api/leaderboard");
    assert.equal(lbRes.status, 200);
    assert.equal(lbRes.json.leaderboard.length, 13);
    const top10ShareSum =
      Math.round(
        lbRes.json.leaderboard.slice(0, 10).reduce((acc, r) => acc + r.feePoolSharePct, 0) * 100
      ) / 100;
    assert.equal(top10ShareSum, 100);
    assert.equal(lbRes.json.leaderboard[10].feePoolSharePct, 0);
    console.log("PASS: GET /api/leaderboard (top 10 sum = 100.00%)");

    // 10. Feed check
    const feedRes = await srv.req("GET", "/api/feed?limit=10");
    assert.equal(feedRes.status, 200);
    const feedTypes = feedRes.json.feed.slice(0, 5).map((f) => f.type);
    assert.deepEqual(feedTypes, ["unlock", "lock", "burn", "activity", "spawn"]);
    console.log("PASS: GET /api/feed");

    // 11. Persistence across restart
    const expectedScore = 100 + 160 + 2500 + 1500;
    await srv.close();
    srv = await startServer(dataFile, sessionSecret);

    const afterRestart = await srv.req("GET", `/api/runes/${residentId}`);
    assert.equal(afterRestart.status, 200);
    assert.equal(afterRestart.json.resident.name, "Ashen Carver");
    assert.equal(afterRestart.json.resident.score, expectedScore);
    assert.equal(afterRestart.json.resident.burned, 1000);
    assert.equal(afterRestart.json.resident.locked, 0);

    const afterHealth = await srv.req("GET", "/health");
    assert.equal(afterHealth.json.counts.residents, 13);
    console.log("PASS: Atomic JSON persistence survived server restart");

    console.log("\nALL SMOKE TESTS PASSED (11/11).");
  } finally {
    await srv.close();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

run().catch((err) => {
  console.error("SMOKE TEST FAILED:", err);
  process.exit(1);
});
