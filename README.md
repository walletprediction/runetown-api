# RuneTown API (`runetown.fun`, `$RUNETOWN`)

Standalone, zero-native-addon Node.js ESM backend for RuneTown.

## Features
- **Wallet Signature Auth**: Ed25519 nonce sign-in (`tweetnacl` + `bs58`) with stateless HMAC-SHA256 bearer tokens (24h TTL). Never handles user private keys.
- **4-Island Town State**: `capital`, `market`, `burn`, and `lock` islands with 12 seeded clay Rune archetypes (`seeded: true`).
- **Atomic JSON Persistence**: Debounced temp-file + `rename` persistence (`DATA_FILE`) with zero native build dependencies.
- **Optional Mainnet Hooks**: Runs transparently in `mode: "local"` when `SOLANA_RPC_URL` is unset, or verifies on-chain signatures via Solana JSON-RPC `getSignatureStatuses` and prepares unsigned PumpPortal launch payloads when configured.
- **Security & Validation**: `helmet`, configurable `cors`, `zod` schema validation, and in-memory per-IP/wallet rate limiting.

## Quick Start
```bash
cp .env.example .env
npm install
npm test
npm start
```

## Endpoints
| Method | Path | Auth | Description |
| --- | --- | --- | --- |
| GET | `/health` | Public | Service health, mode (`live`/`local`), uptime, and counts |
| GET | `/api/state` | Public | Full frontend snapshot (islands, residents, leaderboard, recent feed) |
| GET | `/api/auth/nonce?wallet=<base58>` | Public | Issue one-time 5-minute sign-in challenge |
| POST | `/api/auth/verify` | Public | Verify Ed25519 signature and issue 24h bearer token |
| GET | `/api/runes` | Public | List residents (`?island=`, `?archetype=`, `?sort=points\|newest`) |
| GET | `/api/runes/:id` | Public | Resident detail, rank, burns, and locks |
| POST | `/api/runes/prepare` | Optional | Create carved Rune draft and unsigned launch payload |
| POST | `/api/runes/confirm` | Bearer | Confirm draft (RPC-verified in live mode) and spawn resident |
| POST | `/api/actions/activity` | Bearer | Perform island activity with 60s server cooldown |
| POST | `/api/actions/burn` | Bearer | Record permanent `$RUNETOWN` burn (2.5x points) |
| POST | `/api/actions/lock` | Bearer | Create 7d (1.5x), 30d (3.0x), or 90d (6.0x) token lock |
| POST | `/api/actions/unlock` | Bearer | Unlock matured lock (`409` if not yet matured) |
| GET | `/api/leaderboard` | Public | Ranked residents with top-10 normalized fee pool shares |
| GET | `/api/feed` | Public | Rolling newest-first town feed (`?limit=50`) |

## Mainnet Environment Variables
- `SESSION_SECRET` (required in production)
- `SOLANA_RPC_URL` (enables `mode: "live"` and on-chain signature verification)
- `RUNETOWN_MINT` (`$RUNETOWN` SPL mint address)
- `TREASURY_VAULT` / `LOCK_VAULT_PUBKEY` (vault public key)
- `PUMPPORTAL_API_KEY` (enables unsigned PumpPortal launch payloads)
- `CORS_ORIGIN` (e.g. `https://runetown.fun,https://www.runetown.fun`)
- `DATA_FILE` (persistent volume path, e.g. `/var/data/state.json`)

## Deployment Configs Included
- `Dockerfile` (Node 22 Alpine, non-root user, healthcheck)
- `render.yaml` (Render web service + 1GB persistent disk)
- `railway.json` (Railway Dockerfile deploy + healthcheck)
