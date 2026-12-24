import crypto from "node:crypto";
import bs58 from "bs58";
import nacl from "tweetnacl";

const NONCE_TTL_MS = 5 * 60 * 1000;
const TOKEN_TTL_MS = 24 * 60 * 60 * 1000;

export function isValidSolanaWallet(wallet) {
  if (typeof wallet !== "string" || wallet.length < 32 || wallet.length > 44) {
    return false;
  }
  try {
    const bytes = bs58.decode(wallet);
    return bytes.length === 32;
  } catch {
    return false;
  }
}

function base64UrlEncode(input) {
  const buf = typeof input === "string" ? Buffer.from(input, "utf8") : Buffer.from(input);
  return buf.toString("base64url");
}

function base64UrlDecode(str) {
  return Buffer.from(str, "base64url").toString("utf8");
}

export class AuthService {
  constructor({ sessionSecret }) {
    this.sessionSecret = sessionSecret;
    this.nonces = new Map();
  }

  _pruneNonces() {
    const now = Date.now();
    for (const [key, entry] of this.nonces.entries()) {
      if (entry.expiresAtMs <= now || entry.used) {
        this.nonces.delete(key);
      }
    }
  }

  issueNonce(wallet) {
    if (!isValidSolanaWallet(wallet)) {
      return { ok: false, code: "INVALID_WALLET", error: "Invalid base58 Solana wallet address." };
    }
    this._pruneNonces();

    const now = Date.now();
    const expiresAtMs = now + NONCE_TTL_MS;
    const issuedAt = new Date(now).toISOString();
    const expiresAt = new Date(expiresAtMs).toISOString();
    const nonce = crypto.randomBytes(16).toString("hex");

    const message = [
      "RuneTown Sign-In",
      "Domain: runetown.fun",
      `Wallet: ${wallet}`,
      `Nonce: ${nonce}`,
      `Issued At: ${issuedAt}`,
      `Expires At: ${expiresAt}`
    ].join("\n");

    this.nonces.set(nonce, {
      wallet,
      nonce,
      message,
      expiresAt,
      expiresAtMs,
      used: false
    });

    return {
      ok: true,
      data: { wallet, nonce, message, expiresAt }
    };
  }

  verifySignature({ wallet, nonce, signature }) {
    if (!isValidSolanaWallet(wallet)) {
      return { ok: false, status: 400, code: "INVALID_WALLET", error: "Invalid Solana wallet address." };
    }

    const record = this.nonces.get(nonce);
    if (!record) {
      return { ok: false, status: 401, code: "INVALID_NONCE", error: "Nonce not found or expired." };
    }
    if (record.used) {
      return { ok: false, status: 401, code: "NONCE_USED", error: "Nonce has already been used." };
    }
    if (record.wallet !== wallet) {
      return { ok: false, status: 401, code: "WALLET_MISMATCH", error: "Nonce does not match wallet." };
    }
    if (Date.now() > record.expiresAtMs) {
      this.nonces.delete(nonce);
      return { ok: false, status: 401, code: "NONCE_EXPIRED", error: "Nonce has expired." };
    }

    let pubkeyBytes;
    let sigBytes;
    try {
      pubkeyBytes = bs58.decode(wallet);
      sigBytes = bs58.decode(signature);
    } catch {
      return { ok: false, status: 400, code: "INVALID_SIGNATURE_ENCODING", error: "Signature must be base58 encoded." };
    }

    if (pubkeyBytes.length !== 32 || sigBytes.length !== 64) {
      return { ok: false, status: 401, code: "INVALID_SIGNATURE", error: "Invalid Ed25519 signature length." };
    }

    const messageBytes = new TextEncoder().encode(record.message);
    const verified = nacl.sign.detached.verify(messageBytes, sigBytes, pubkeyBytes);
    if (!verified) {
      return { ok: false, status: 401, code: "INVALID_SIGNATURE", error: "Signature verification failed." };
    }

    record.used = true;
    this.nonces.delete(nonce);

    const tokenData = this.signToken(wallet);
    return { ok: true, data: tokenData };
  }

  signToken(wallet) {
    const now = Date.now();
    const exp = now + TOKEN_TTL_MS;
    const payload = {
      sub: wallet,
      iat: now,
      exp,
      jti: crypto.randomBytes(8).toString("hex")
    };
    const encodedPayload = base64UrlEncode(JSON.stringify(payload));
    const sig = crypto
      .createHmac("sha256", this.sessionSecret)
      .update(encodedPayload)
      .digest("base64url");

    return {
      token: `${encodedPayload}.${sig}`,
      wallet,
      expiresAt: new Date(exp).toISOString()
    };
  }

  verifyToken(token) {
    if (typeof token !== "string") return null;
    const parts = token.split(".");
    if (parts.length !== 2) return null;

    const [encodedPayload, sig] = parts;
    const expectedSig = crypto
      .createHmac("sha256", this.sessionSecret)
      .update(encodedPayload)
      .digest("base64url");

    const sigBuf = Buffer.from(sig);
    const expectedBuf = Buffer.from(expectedSig);
    if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
      return null;
    }

    try {
      const payload = JSON.parse(base64UrlDecode(encodedPayload));
      if (!payload || typeof payload.sub !== "string" || typeof payload.exp !== "number") {
        return null;
      }
      if (Date.now() >= payload.exp) {
        return null;
      }
      return { wallet: payload.sub, exp: payload.exp, jti: payload.jti };
    } catch {
      return null;
    }
  }
}

export function requireAuth(authService) {
  return (req, res, next) => {
    const header = req.headers.authorization || "";
    if (!header.startsWith("Bearer ")) {
      return res.status(401).json({ error: "Missing Bearer authorization token.", code: "UNAUTHORIZED" });
    }
    const token = header.slice("Bearer ".length).trim();
    const session = authService.verifyToken(token);
    if (!session) {
      return res.status(401).json({ error: "Invalid or expired session token.", code: "UNAUTHORIZED" });
    }
    req.auth = session;
    next();
  };
}

export function optionalAuth(authService) {
  return (req, res, next) => {
    const header = req.headers.authorization || "";
    if (!header) {
      req.auth = null;
      return next();
    }
    if (!header.startsWith("Bearer ")) {
      return res.status(401).json({ error: "Invalid authorization header format.", code: "UNAUTHORIZED" });
    }
    const token = header.slice("Bearer ".length).trim();
    const session = authService.verifyToken(token);
    if (!session) {
      return res.status(401).json({ error: "Invalid or expired session token.", code: "UNAUTHORIZED" });
    }
    req.auth = session;
    next();
  };
}
