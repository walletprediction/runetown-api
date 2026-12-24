export function createRateLimiter({ windowMs = 60_000, max = 120, keyGenerator } = {}) {
  const buckets = new Map();
  let lastPrune = Date.now();

  return (req, res, next) => {
    const now = Date.now();
    if (now - lastPrune > windowMs) {
      lastPrune = now;
      for (const [k, entry] of buckets.entries()) {
        if (entry.resetAt <= now) {
          buckets.delete(k);
        }
      }
    }

    const key = keyGenerator
      ? keyGenerator(req)
      : req.auth?.wallet
        ? `wallet:${req.auth.wallet}`
        : `ip:${req.ip || req.socket?.remoteAddress || "unknown"}`;

    let bucket = buckets.get(key);
    if (!bucket || bucket.resetAt <= now) {
      bucket = { count: 0, resetAt: now + windowMs };
      buckets.set(key, bucket);
    }

    bucket.count += 1;
    const remaining = Math.max(0, max - bucket.count);
    res.setHeader("X-RateLimit-Limit", String(max));
    res.setHeader("X-RateLimit-Remaining", String(remaining));
    res.setHeader("X-RateLimit-Reset", String(Math.ceil(bucket.resetAt / 1000)));

    if (bucket.count > max) {
      const retryAfterSec = Math.max(1, Math.ceil((bucket.resetAt - now) / 1000));
      res.setHeader("Retry-After", String(retryAfterSec));
      return res.status(429).json({
        error: "Too many requests. Please slow down.",
        code: "RATE_LIMITED",
        retryAfterSec
      });
    }

    next();
  };
}
