import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import bs58 from "bs58";
import nacl from "tweetnacl";
import { createApp } from "../src/app.js";

async function startServer(dataFile, sessionSecret, extraOverrides = {}) {
  const { app, store } = createApp({
    nodeEnv: "test",
    dataFile,
    sessionSecret,
    solanaRpcUrl: "",
    activityCooldownMs: 60_000,
    debounceMs: 10,
    rateLimitMax: 1000,
    writeRateLimitMax: 1000,
    rpcSendRateLimitMax: 1000,
    silent: true,
    ...extraOverrides
  });

  const server = await new Promise((resolve) => {
    const s = app.listen(0, "127.0.0.1", () => resolve(s));
  });
  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}`;

  async function req(method, route, { body, token } = {}) {
    const headers = {};
    if (body !== undefined) headers["content-type"] = "application/json";
    if (token) headers.authorization = `Bearer ${token}`;
    const res = await fetch(`${baseUrl}${route}`, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined
    });
    const json = await res.json();
    return { status: res.status, json, headers: res.headers };
  }

  async function close() {
    await store.flush();
    await new Promise((resolve) => server.close(resolve));
  }

  return { req, store, close, baseUrl };
}

async function signIn(srv, keypair) {
  const wallet = bs58.encode(keypair.publicKey);
  const nonceRes = await srv.req("GET", `/api/auth/nonce?wallet=${wallet}`);
  assert.equal(nonceRes.status, 200);
  const sigBytes = nacl.sign.detached(new TextEncoder().encode(nonceRes.json.message), keypair.secretKey);
  const verifyRes = await srv.req("POST", "/api/auth/verify", {
    body: { wallet, nonce: nonceRes.json.nonce, signature: bs58.encode(sigBytes) }
  });
  assert.equal(verifyRes.status, 200);
  return { wallet, token: verifyRes.json.token };
}

async function run() {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "runetown-api-test-"));
  const dataFile = path.join(tmpDir, "state.json");
  const sessionSecret = "test-super-secret-key-for-smoke-suite-1234567890";

  let srv = await startServer(dataFile, sessionSecret);

  try {
    // 1. Health & clean 0-seeded state
    const health = await srv.req("GET", "/health");
    assert.equal(health.status, 200);
    assert.equal(health.json.ok, true);
    assert.equal(health.json.mode, "local");
    assert.equal(health.json.counts.residents, 0);

    const stateRes = await srv.req("GET", "/api/state");
    assert.equal(stateRes.status, 200);
    assert.equal(stateRes.json.residents.length, 0);
    assert.equal(stateRes.json.feePoolSol, 0);
    assert.equal(stateRes.json.totals.burnedTokens, 0);
    assert.equal(stateRes.json.totals.lockedTokens, 0);
    console.log("PASS: GET /health & GET /api/state (0-seeded clean launch state)");

    // 2. Wallet auth (ed25519 sign-in)
    const keypair = nacl.sign.keyPair();
    const { wallet, token } = await signIn(srv, keypair);
    console.log("PASS: GET /api/auth/nonce & POST /api/auth/verify (ed25519)");

    // 3. Prepare Rune draft (supports frontend alias archetypes) + Metadata JSON endpoint
    const prepRes = await srv.req("POST", "/api/runes/prepare", {
      token,
      body: {
        name: "Ashen Carver",
        ticker: "ASHN",
        archetype: "bandana-block",
        cloakTint: "#C85A3A",
        chestSigil: "ember-triangle",
        role: "Furnace Keeper",
        island: "capital",
        bio: "Carved from kiln clay on the eve of the first fee cycle."
      }
    });
    assert.equal(prepRes.status, 201);
    const { draftId } = prepRes.json;
    assert.ok(draftId.startsWith("draft-"));
    assert.ok(prepRes.json.launchPayload.metadataUri.endsWith(`/api/runes/${draftId}/metadata.json`));

    const metaRes = await srv.req("GET", `/api/runes/${draftId}/metadata.json`);
    assert.equal(metaRes.status, 200);
    assert.equal(metaRes.json.name, "Ashen Carver");
    assert.equal(metaRes.json.symbol, "ASHN");
    assert.equal(metaRes.json.image, "https://runetown.fun/assets/img/rune-bandana-block.webp");
    assert.equal(metaRes.json.showName, true);
    assert.equal(metaRes.json.createdOn, "https://runetown.fun");

    const draftLookup = await srv.req("GET", `/api/runes/${draftId}`);
    assert.equal(draftLookup.status, 200);
    assert.equal(draftLookup.json.confirmed, false);
    console.log("PASS: POST /api/runes/prepare + GET /api/runes/:id/metadata.json + draft lookup");

    // 4. Confirm Rune + mint & pumpUrl
    const mintKp = nacl.sign.keyPair();
    const mintPubkey = bs58.encode(mintKp.publicKey);
    const fakeSig = bs58.encode(nacl.randomBytes(64));

    const confirmRes = await srv.req("POST", "/api/runes/confirm", {
      token,
      body: { draftId, mint: mintPubkey, txSignature: fakeSig }
    });
    assert.equal(confirmRes.status, 201);
    const residentId = confirmRes.json.resident.id;
    assert.equal(confirmRes.json.mint, mintPubkey);
    assert.equal(confirmRes.json.pumpUrl, `https://pump.fun/coin/${mintPubkey}`);
    assert.equal(confirmRes.json.rank, 1);

    // Metadata endpoint also works by confirmed residentId
    const residentMeta = await srv.req("GET", `/api/runes/${residentId}/metadata.json`);
    assert.equal(residentMeta.status, 200);
    assert.equal(residentMeta.json.symbol, "ASHN");
    console.log("PASS: POST /api/runes/confirm (mint, pumpUrl, resident metadata)");

    // 5. Activity + cooldown
    const act1 = await srv.req("POST", "/api/actions/activity", {
      token,
      body: { residentId, island: "market", activity: "trade-stall" }
    });
    assert.equal(act1.status, 200);
    assert.equal(act1.json.pointsAwarded, 160);

    const act2 = await srv.req("POST", "/api/actions/activity", {
      token,
      body: { residentId, island: "market", activity: "trade-stall" }
    });
    assert.equal(act2.status, 429);
    console.log("PASS: POST /api/actions/activity (+160 pts & 429 cooldown)");

    // 6. Burn & Lock & Unlock
    const burnRes = await srv.req("POST", "/api/actions/burn", {
      token,
      body: { residentId, amount: 1000 }
    });
    assert.equal(burnRes.status, 201);
    assert.equal(burnRes.json.pointsAwarded, 2500);

    const lockRes = await srv.req("POST", "/api/actions/lock", {
      token,
      body: { residentId, amount: 500, durationDays: 30 }
    });
    assert.equal(lockRes.status, 201);
    const lockId = lockRes.json.lock.id;

    const earlyUnlock = await srv.req("POST", "/api/actions/unlock", {
      token,
      body: { lockId }
    });
    assert.equal(earlyUnlock.status, 409);

    const storedLock = srv.store.getState().locks.find((l) => l.id === lockId);
    storedLock.unlockAt = new Date(Date.now() - 1000).toISOString();
    const maturedUnlock = await srv.req("POST", "/api/actions/unlock", {
      token,
      body: { lockId }
    });
    assert.equal(maturedUnlock.status, 200);
    console.log("PASS: Burn + Lock + early-unlock 409 + matured unlock");

    // 7. Persistence across restart
    const expectedScore = 100 + 160 + 2500 + 1500;
    await srv.close();
    srv = await startServer(dataFile, sessionSecret);

    const afterRestart = await srv.req("GET", `/api/runes/${residentId}`);
    assert.equal(afterRestart.status, 200);
    assert.equal(afterRestart.json.resident.score, expectedScore);
    console.log("PASS: Atomic JSON persistence survived restart");

    // 8. Live-mode strict launch verification & anti-replay & mint uniqueness
    await srv.close();
    const liveDataFile = path.join(tmpDir, "live-state.json");
    const validMint = bs58.encode(nacl.sign.keyPair().publicKey);
    const validSig = bs58.encode(nacl.randomBytes(64));

    srv = await startServer(liveDataFile, sessionSecret, {
      solanaRpcUrl: "https://rpc.example.invalid",
      solanaClient: {
        requestPumpPortalCreateTx: async () => ({
          ok: true,
          txBase64: Buffer.alloc(128, 7).toString("base64"),
          bytes: 128,
          endpoint: "pumpportal-trade-local"
        }),
        verifyLaunchTransaction: async ({ txSignature, expectedWallet, expectedMint }) => {
          if (txSignature === validSig && expectedMint === validMint) {
            return { verified: true, mode: "live", slot: 310000000 };
          }
          return { verified: false, mode: "live", code: "MINT_NOT_IN_TX", reason: "Mint not in tx." };
        }
      }
    });

    const liveKp = nacl.sign.keyPair();
    const liveAuth = await signIn(srv, liveKp);

    const d1 = await srv.req("POST", "/api/runes/prepare", {
      token: liveAuth.token,
      body: {
        name: "Live Rune",
        ticker: "LRUNE",
        archetype: "terracotta-hood",
        cloakTint: "#F5B942",
        chestSigil: "rune-tree",
        role: "Trader",
        island: "capital",
        bio: "Launched live on Solana."
      }
    });
    assert.equal(d1.status, 201);

    // build-tx returns unsigned txBase64
    const built = await srv.req("POST", "/api/runes/build-tx", {
      token: liveAuth.token,
      body: { draftId: d1.json.draftId, mint: validMint, initialBuySol: 0.01 }
    });
    assert.equal(built.status, 200);
    assert.ok(built.json.txBase64.length > 50);

    // Missing txSignature rejected in live mode
    const noSig = await srv.req("POST", "/api/runes/confirm", {
      token: liveAuth.token,
      body: { draftId: d1.json.draftId, mint: validMint }
    });
    assert.equal(noSig.status, 400);
    assert.equal(noSig.json.code, "TX_SIGNATURE_REQUIRED");

    // Wrong signature rejected in live mode
    const badSig = await srv.req("POST", "/api/runes/confirm", {
      token: liveAuth.token,
      body: { draftId: d1.json.draftId, mint: validMint, txSignature: bs58.encode(nacl.randomBytes(64)) }
    });
    assert.equal(badSig.status, 400);
    assert.equal(badSig.json.code, "MINT_NOT_IN_TX");

    // Valid signature + mint succeeds
    const liveOk = await srv.req("POST", "/api/runes/confirm", {
      token: liveAuth.token,
      body: { draftId: d1.json.draftId, mint: validMint, txSignature: validSig }
    });
    assert.equal(liveOk.status, 201);
    assert.equal(liveOk.json.resident.verified, true);
    assert.equal(liveOk.json.resident.mode, "live");

    // Replay same txSignature for a second draft is rejected (409 TX_ALREADY_USED)
    const d2 = await srv.req("POST", "/api/runes/prepare", {
      token: liveAuth.token,
      body: {
        name: "Replay Rune",
        ticker: "REPLAY",
        archetype: "ochre-notch",
        cloakTint: "#57E0E8",
        chestSigil: "diamond",
        role: "Guard",
        island: "capital",
        bio: "Attempting replay."
      }
    });
    const replayRes = await srv.req("POST", "/api/runes/confirm", {
      token: liveAuth.token,
      body: { draftId: d2.json.draftId, mint: bs58.encode(nacl.sign.keyPair().publicKey), txSignature: validSig }
    });
    assert.equal(replayRes.status, 409);
    assert.equal(replayRes.json.code, "TX_ALREADY_USED");

    // Reusing same mint with new txSignature is rejected (409 MINT_ALREADY_USED)
    const dupMintRes = await srv.req("POST", "/api/runes/confirm", {
      token: liveAuth.token,
      body: { draftId: d2.json.draftId, mint: validMint, txSignature: bs58.encode(nacl.randomBytes(64)) }
    });
    assert.equal(dupMintRes.status, 409);
    assert.equal(dupMintRes.json.code, "MINT_ALREADY_USED");

    console.log("PASS: Live-mode build-tx, strict verification, anti-replay (409), and mint uniqueness (409)");
    console.log("\nALL SMOKE TESTS PASSED (8/8).");
  } finally {
    await srv.close();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

run().catch((err) => {
  console.error("SMOKE TEST FAILED:", err);
  process.exit(1);
});
