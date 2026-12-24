import crypto from "node:crypto";
import { ISLANDS } from "./seed.js";

export const BURN_POINT_MULTIPLIER = 2.5;

export const LOCK_MULTIPLIERS = {
  7: 1.5,
  30: 3.0,
  90: 6.0
};

export const ACTIVITIES = {
  "trade-stall": {
    id: "trade-stall",
    basePoints: 120,
    homeIsland: "market",
    homeBonus: 40,
    verb: "worked a trade stall"
  },
  "toll-watch": {
    id: "toll-watch",
    basePoints: 110,
    homeIsland: "market",
    homeBonus: 35,
    verb: "stood toll watch"
  },
  "stoke-furnace": {
    id: "stoke-furnace",
    basePoints: 135,
    homeIsland: "burn",
    homeBonus: 45,
    verb: "stoked the Obsidian Furnace"
  },
  "inscribe-monolith": {
    id: "inscribe-monolith",
    basePoints: 130,
    homeIsland: "lock",
    homeBonus: 45,
    verb: "inscribed a Monolith rune"
  },
  "bridge-patrol": {
    id: "bridge-patrol",
    basePoints: 115,
    homeIsland: "capital",
    homeBonus: 40,
    verb: "patrolled the stone bridges"
  }
};

export const ACTIVITY_IDS = Object.keys(ACTIVITIES);

function round2(n) {
  return Math.round(n * 100) / 100;
}

function round4(n) {
  return Math.round(n * 10000) / 10000;
}

export function computeTotals(state) {
  let burnedTokens = 0;
  let lockedTokens = 0;
  let totalPoints = 0;

  for (const r of state.residents) {
    burnedTokens += Number(r.burned) || 0;
    lockedTokens += Number(r.locked) || 0;
    totalPoints += Number(r.score) || 0;
  }

  return {
    residents: state.residents.length,
    burnedTokens: round2(burnedTokens),
    lockedTokens: round2(lockedTokens),
    totalPoints: round2(totalPoints)
  };
}

export function computeLeaderboard(state) {
  const sorted = [...state.residents].sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    if (b.burned !== a.burned) return b.burned - a.burned;
    return String(a.createdAt).localeCompare(String(b.createdAt));
  });

  const top10 = sorted.slice(0, 10);
  const top10PositiveScore = top10.reduce((acc, r) => acc + Math.max(0, Number(r.score) || 0), 0);
  const feePoolSol = Number(state.feePoolSol) || 0;

  const rawShares = sorted.map((r, idx) => {
    if (idx >= 10 || top10PositiveScore <= 0 || r.score <= 0) {
      return 0;
    }
    return (r.score / top10PositiveScore) * 100;
  });

  const roundedShares = rawShares.map((s) => round2(s));
  if (top10PositiveScore > 0 && sorted.length > 0) {
    const sumTop10 = round2(roundedShares.slice(0, 10).reduce((a, b) => a + b, 0));
    const diff = round2(100 - sumTop10);
    if (diff !== 0) {
      roundedShares[0] = round2(roundedShares[0] + diff);
    }
  }

  return sorted.map((r, idx) => {
    const feePoolSharePct = roundedShares[idx];
    const estimatedPayoutSol = round4((feePoolSol * feePoolSharePct) / 100);
    return {
      rank: idx + 1,
      id: r.id,
      name: r.name,
      ticker: r.ticker,
      archetype: r.archetype,
      island: r.island,
      ownerWallet: r.ownerWallet,
      seeded: Boolean(r.seeded),
      score: round2(r.score),
      burned: round2(r.burned),
      locked: round2(r.locked),
      activities: r.activities,
      feePoolSharePct,
      estimatedPayoutSol
    };
  });
}

export function appendFeed(state, { type, residentId, residentName, island, summary, pointsDelta = 0, seeded = false }) {
  const event = {
    id: `feed-${crypto.randomBytes(6).toString("hex")}`,
    type,
    residentId,
    residentName,
    island,
    summary,
    pointsDelta: round2(pointsDelta),
    seeded,
    createdAt: new Date().toISOString()
  };
  state.feed.unshift(event);
  if (state.feed.length > 500) {
    state.feed.length = 500;
  }
  return event;
}

export function buildStateSnapshot(state, config) {
  const totals = computeTotals(state);
  const leaderboard = computeLeaderboard(state);
  const islandCounts = Object.fromEntries(ISLANDS.map((i) => [i.id, 0]));
  for (const r of state.residents) {
    if (islandCounts[r.island] !== undefined) {
      islandCounts[r.island] += 1;
    }
  }

  return {
    mode: config.mode,
    feePoolSol: state.feePoolSol,
    nextPayoutAt: state.nextPayoutAt,
    totals,
    islands: ISLANDS.map((i) => ({
      ...i,
      residentCount: islandCounts[i.id] || 0
    })),
    residents: state.residents,
    leaderboard,
    feed: state.feed.slice(0, 30)
  };
}
