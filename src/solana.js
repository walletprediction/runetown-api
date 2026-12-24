import { getArchetypeImageUrl } from "./seed.js";

const PUMPPORTAL_TRADE_LOCAL_URL = "https://pumpportal.fun/api/trade-local";

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export function buildTokenMetadata(record) {
  return {
    name: record.name,
    symbol: record.ticker,
    description: record.bio || `${record.name} ($${record.ticker}) — a living sculpted Rune resident of RuneTown.`,
    image: getArchetypeImageUrl(record.archetype),
    showName: true,
    createdOn: "https://runetown.fun",
    external_url: "https://runetown.fun",
    attributes: [
      { trait_type: "Archetype", value: record.archetype },
      { trait_type: "Cloak Tint", value: record.cloakTint },
      { trait_type: "Chest Sigil", value: record.chestSigil },
      { trait_type: "Role", value: record.role },
      { trait_type: "Home Island", value: record.island }
    ]
  };
}

export async function requestPumpPortalCreateTx({
  wallet,
  mint,
  name,
  symbol,
  metadataUri,
  initialBuySol = 0.01,
  slippage = 10,
  priorityFee = 0.0005
}) {
  try {
    const res = await fetch(PUMPPORTAL_TRADE_LOCAL_URL, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        publicKey: wallet,
        action: "create",
        tokenMetadata: {
          name,
          symbol,
          uri: metadataUri
        },
        mint,
        denominatedInSol: "true",
        amount: initialBuySol,
        slippage,
        priorityFee,
        pool: "pump"
      }),
      signal: AbortSignal.timeout(15_000)
    });

    const buf = Buffer.from(await res.arrayBuffer());
    if (!res.ok) {
      const msg = buf.toString("utf8").slice(0, 300) || `HTTP ${res.status}`;
      return {
        ok: false,
        upstreamStatus: res.status,
        error: `PumpPortal rejected unsigned tx request (${res.status}): ${msg}`
      };
    }

    if (buf.length < 64) {
      return {
        ok: false,
        upstreamStatus: res.status,
        error: `PumpPortal returned an unexpected payload (${buf.length} bytes).`
      };
    }

    return {
      ok: true,
      txBase64: buf.toString("base64"),
      bytes: buf.length,
      endpoint: "pumpportal-trade-local"
    };
  } catch (err) {
    return {
      ok: false,
      upstreamStatus: 502,
      error: `PumpPortal request failed: ${err?.message || "network error"}`
    };
  }
}

export async function sendSignedTransaction({ rpcUrl, signedTxBase64 }) {
  if (!rpcUrl) {
    return { ok: false, status: 503, code: "RPC_NOT_CONFIGURED", error: "Solana RPC is not configured." };
  }
  try {
    const res = await fetch(rpcUrl, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        jsonrpc: "2.0",
        id: 1,
        method: "sendTransaction",
        params: [
          signedTxBase64,
          {
            encoding: "base64",
            skipPreflight: false,
            preflightCommitment: "confirmed",
            maxRetries: 3
          }
        ]
      }),
      signal: AbortSignal.timeout(15_000)
    });

    if (!res.ok) {
      return { ok: false, status: 502, code: "RPC_HTTP_ERROR", error: `Solana RPC HTTP error ${res.status}` };
    }

    const json = await res.json();
    if (json?.error) {
      return {
        ok: false,
        status: 400,
        code: "SOLANA_SEND_FAILED",
        error: json.error.message || "Solana RPC rejected the transaction.",
        rpcError: json.error
      };
    }

    if (typeof json?.result !== "string" || !json.result) {
      return {
        ok: false,
        status: 502,
        code: "RPC_INVALID_RESPONSE",
        error: "Solana RPC did not return a transaction signature."
      };
    }

    return { ok: true, signature: json.result };
  } catch (err) {
    return {
      ok: false,
      status: 502,
      code: "RPC_NETWORK_ERROR",
      error: `Solana RPC request failed: ${err?.message || "unknown error"}`
    };
  }
}

export async function getTransactionStatus({ rpcUrl, signature }) {
  if (!rpcUrl) {
    return { ok: false, status: 503, code: "RPC_NOT_CONFIGURED", error: "Solana RPC is not configured." };
  }
  try {
    const res = await fetch(rpcUrl, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        jsonrpc: "2.0",
        id: 1,
        method: "getSignatureStatuses",
        params: [[signature], { searchTransactionHistory: true }]
      }),
      signal: AbortSignal.timeout(10_000)
    });

    if (!res.ok) {
      return { ok: false, status: 502, code: "RPC_HTTP_ERROR", error: `Solana RPC HTTP error ${res.status}` };
    }

    const json = await res.json();
    const st = json?.result?.value?.[0] ?? null;
    const confirmed = Boolean(
      st &&
        !st.err &&
        (st.confirmationStatus === "confirmed" || st.confirmationStatus === "finalized")
    );

    return {
      ok: true,
      signature,
      found: Boolean(st),
      confirmed,
      confirmationStatus: st?.confirmationStatus ?? null,
      err: st?.err ?? null,
      slot: st?.slot ?? null
    };
  } catch (err) {
    return {
      ok: false,
      status: 502,
      code: "RPC_NETWORK_ERROR",
      error: `Solana RPC request failed: ${err?.message || "unknown error"}`
    };
  }
}

export async function verifyTransactionSignature({ rpcUrl, txSignature }) {
  if (!rpcUrl) {
    return {
      verified: false,
      mode: "local",
      reason: "SOLANA_RPC_URL is not configured; running in local preview mode."
    };
  }
  if (!txSignature || typeof txSignature !== "string") {
    return {
      verified: false,
      mode: "live",
      reason: "txSignature is required when SOLANA_RPC_URL is configured."
    };
  }

  const st = await getTransactionStatus({ rpcUrl, signature: txSignature });
  if (!st.ok) {
    return { verified: false, mode: "live", reason: st.error };
  }
  if (!st.found) {
    return { verified: false, mode: "live", reason: "Transaction signature not found on Solana RPC." };
  }
  if (st.err) {
    return { verified: false, mode: "live", reason: "Transaction failed on-chain." };
  }
  if (!st.confirmed) {
    return {
      verified: false,
      mode: "live",
      confirmationStatus: st.confirmationStatus || "processed",
      reason: "Transaction not yet confirmed."
    };
  }

  return {
    verified: true,
    mode: "live",
    confirmationStatus: st.confirmationStatus,
    slot: st.slot
  };
}

export async function verifyLaunchTransaction({
  rpcUrl,
  txSignature,
  expectedWallet,
  expectedMint,
  maxRetries = 4
}) {
  if (!rpcUrl) {
    return {
      verified: false,
      mode: "local",
      code: "RPC_NOT_CONFIGURED",
      reason: "SOLANA_RPC_URL is not configured."
    };
  }
  if (!txSignature || typeof txSignature !== "string") {
    return {
      verified: false,
      mode: "live",
      code: "TX_SIGNATURE_REQUIRED",
      reason: "A confirmed Solana txSignature is required to enter RuneTown."
    };
  }
  if (!expectedMint || typeof expectedMint !== "string") {
    return {
      verified: false,
      mode: "live",
      code: "MINT_REQUIRED",
      reason: "A valid launched token mint address is required."
    };
  }

  let tx = null;
  let lastError = null;

  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      const res = await fetch(rpcUrl, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          jsonrpc: "2.0",
          id: 1,
          method: "getTransaction",
          params: [
            txSignature,
            {
              encoding: "jsonParsed",
              maxSupportedTransactionVersion: 0,
              commitment: "confirmed"
            }
          ]
        }),
        signal: AbortSignal.timeout(10_000)
      });

      if (!res.ok) {
        lastError = `RPC HTTP error ${res.status}`;
      } else {
        const json = await res.json();
        if (json?.error) {
          lastError = json.error.message || "RPC returned an error.";
        } else if (json?.result) {
          tx = json.result;
          break;
        }
      }
    } catch (err) {
      lastError = err?.message || "RPC request failed";
    }

    if (attempt < maxRetries) {
      await sleep(750 * (attempt + 1));
    }
  }

  if (!tx) {
    return {
      verified: false,
      mode: "live",
      code: "TX_NOT_FOUND",
      reason: lastError
        ? `Could not verify transaction on Solana RPC: ${lastError}`
        : "Confirmed transaction not found on Solana RPC yet. Retry confirmation in a few seconds."
    };
  }

  if (!tx.meta || tx.meta.err !== null) {
    return {
      verified: false,
      mode: "live",
      code: "TX_FAILED",
      reason: "Transaction failed on-chain."
    };
  }

  const rawKeys = tx.transaction?.message?.accountKeys || [];
  const loadedWritable = tx.meta?.loadedAddresses?.writable || [];
  const loadedReadonly = tx.meta?.loadedAddresses?.readonly || [];

  const allPubkeys = new Set();
  const signerPubkeys = new Set();

  rawKeys.forEach((entry, idx) => {
    if (typeof entry === "string") {
      allPubkeys.add(entry);
      if (idx === 0) signerPubkeys.add(entry);
    } else if (entry && typeof entry.pubkey === "string") {
      allPubkeys.add(entry.pubkey);
      if (entry.signer) signerPubkeys.add(entry.pubkey);
    }
  });

  for (const k of loadedWritable) if (typeof k === "string") allPubkeys.add(k);
  for (const k of loadedReadonly) if (typeof k === "string") allPubkeys.add(k);

  if (!signerPubkeys.has(expectedWallet)) {
    return {
      verified: false,
      mode: "live",
      code: "WALLET_NOT_SIGNER",
      reason: "Authenticated wallet did not sign this transaction."
    };
  }

  if (!allPubkeys.has(expectedMint)) {
    return {
      verified: false,
      mode: "live",
      code: "MINT_NOT_IN_TX",
      reason: "Launched token mint does not appear in this transaction."
    };
  }

  return {
    verified: true,
    mode: "live",
    slot: tx.slot ?? null
  };
}

export function buildLaunchPayload({ config, wallet, draft }) {
  const metadata = buildTokenMetadata(draft);
  const baseUrl = (config.publicBaseUrl || "https://runetown-api.onrender.com").replace(/\/+$/, "");
  const metadataUri = `${baseUrl}/api/runes/${encodeURIComponent(draft.id)}/metadata.json`;

  if (config.solanaRpcUrl) {
    return {
      txMode: "pumpportal-unsigned",
      rpcConfigured: true,
      pumpPortalConfigured: Boolean(config.pumpportalApiKey),
      endpoint: "/api/runes/build-tx",
      metadataUri,
      unsignedParams: {
        publicKey: wallet,
        action: "create",
        tokenMetadata: {
          name: metadata.name,
          symbol: metadata.symbol,
          uri: metadataUri
        },
        denominatedInSol: "true",
        amount: 0.01,
        slippage: 10,
        priorityFee: 0.0005,
        pool: "pump"
      },
      metadata,
      runetownMint: config.runetownMint,
      treasuryVault: config.treasuryVault
    };
  }

  return {
    txMode: "unsigned-local-preview",
    rpcConfigured: config.rpcConfigured,
    pumpPortalConfigured: Boolean(config.pumpportalApiKey),
    endpoint: "/api/runes/build-tx",
    metadataUri,
    note: "Wallet signing happens client-side. Configure SOLANA_RPC_URL for live Pump.fun launch verification.",
    unsignedParams: {
      publicKey: wallet,
      action: "create",
      tokenMetadata: {
        name: metadata.name,
        symbol: metadata.symbol,
        uri: metadataUri
      },
      pool: "pump"
    },
    metadata,
    runetownMint: config.runetownMint,
    treasuryVault: config.treasuryVault
  };
}
