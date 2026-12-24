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

  try {
    const res = await fetch(rpcUrl, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        jsonrpc: "2.0",
        id: 1,
        method: "getSignatureStatuses",
        params: [[txSignature], { searchTransactionHistory: true }]
      }),
      signal: AbortSignal.timeout(10_000)
    });

    if (!res.ok) {
      return {
        verified: false,
        mode: "live",
        reason: `RPC HTTP error ${res.status}`
      };
    }

    const json = await res.json();
    const status = json?.result?.value?.[0];
    if (!status) {
      return {
        verified: false,
        mode: "live",
        reason: "Transaction signature not found on Solana RPC."
      };
    }
    if (status.err) {
      return {
        verified: false,
        mode: "live",
        reason: "Transaction failed on-chain."
      };
    }
    const confirmed =
      status.confirmationStatus === "confirmed" || status.confirmationStatus === "finalized";
    if (!confirmed) {
      return {
        verified: false,
        mode: "live",
        confirmationStatus: status.confirmationStatus || "processed",
        reason: "Transaction not yet confirmed."
      };
    }

    return {
      verified: true,
      mode: "live",
      confirmationStatus: status.confirmationStatus,
      slot: status.slot ?? null
    };
  } catch (err) {
    return {
      verified: false,
      mode: "live",
      reason: `RPC request failed: ${err?.message || "unknown error"}`
    };
  }
}

export function buildLaunchPayload({ config, wallet, draft }) {
  const metadata = {
    name: draft.name,
    symbol: draft.ticker,
    description: draft.bio,
    attributes: [
      { trait_type: "Archetype", value: draft.archetype },
      { trait_type: "Cloak Tint", value: draft.cloakTint },
      { trait_type: "Chest Sigil", value: draft.chestSigil },
      { trait_type: "Role", value: draft.role },
      { trait_type: "Home Island", value: draft.island }
    ],
    external_url: "https://runetown.fun"
  };

  if (config.solanaRpcUrl) {
    return {
      txMode: "pumpportal-unsigned",
      rpcConfigured: true,
      pumpPortalConfigured: Boolean(config.pumpportalApiKey),
      endpoint: "https://pumpportal.fun/api/trade-local",
      unsignedParams: {
        publicKey: wallet,
        action: "create",
        tokenMetadata: {
          name: metadata.name,
          symbol: metadata.symbol,
          uri: `${config.publicBaseUrl || "https://runetown-api.onrender.com"}/api/runes/${draft.id}`
        },
        denominatedInSol: "true",
        amount: 0.05,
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
    note: "Wallet signing happens client-side. Configure SOLANA_RPC_URL + PUMPPORTAL_API_KEY for live Pump.fun launch transactions.",
    unsignedParams: {
      publicKey: wallet,
      action: "create",
      tokenMetadata: {
        name: metadata.name,
        symbol: metadata.symbol
      },
      pool: "pump"
    },
    metadata,
    runetownMint: config.runetownMint,
    treasuryVault: config.treasuryVault
  };
}
