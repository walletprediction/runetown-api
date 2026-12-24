export const ISLANDS = [
  {
    id: "capital",
    name: "Capital Isle",
    tagline: "Town Hall, Monolith Plaza & Fee Pool Vault",
    color: "#D97757",
    bridges: ["market", "burn", "lock"],
    featuredActivity: "bridge-patrol",
    coords: { x: 50, y: 42 }
  },
  {
    id: "market",
    name: "Market Isle",
    tagline: "Rune Stalls, Carver Bazaars & Toll Bridges",
    color: "#3B6EA5",
    bridges: ["capital", "burn"],
    featuredActivity: "trade-stall",
    coords: { x: 22, y: 54 }
  },
  {
    id: "burn",
    name: "Burn Isle",
    tagline: "The Obsidian Furnace — permanent $RUNETOWN incineration",
    color: "#C84B31",
    bridges: ["capital", "market", "lock"],
    featuredActivity: "stoke-furnace",
    coords: { x: 78, y: 56 }
  },
  {
    id: "lock",
    name: "Lock Isle",
    tagline: "Monolith Vaults — time-locked $RUNETOWN multiplier stones",
    color: "#4F775A",
    bridges: ["capital", "burn"],
    featuredActivity: "inscribe-monolith",
    coords: { x: 50, y: 78 }
  }
];

export const ISLAND_IDS = ISLANDS.map((i) => i.id);

export const ARCHETYPES = [
  "terracotta-hood",
  "cream-block",
  "cobalt-lantern",
  "sage-mantle",
  "slate-sash",
  "plum-peak",
  "sand-teal-block",
  "charcoal-copper",
  "cream-ribbon",
  "terracotta-totem",
  "ochre-notch",
  "teal-chamfer-block"
];

const SEED_RESIDENTS = [
  {
    id: "rune-seed-01",
    name: "Kaelen the Kilnkeeper",
    ticker: "KILN",
    archetype: "terracotta-hood",
    cloakTint: "#C85A3A",
    chestSigil: "ember-triangle",
    role: "Furnace Warden",
    island: "burn",
    bio: "Tends the central hearth on Burn Isle and logs every incinerated shard.",
    ownerWallet: "11111111111111111111111111111111",
    burned: 4200,
    locked: 1500,
    activities: 14,
    basePoints: 16250
  },
  {
    id: "rune-seed-02",
    name: "Bramwell Stone",
    ticker: "BRAM",
    archetype: "cream-block",
    cloakTint: "#EAE3D2",
    chestSigil: "square-pillar",
    role: "Vault Architect",
    island: "lock",
    bio: "Carves 90-day monolith seals that anchor the town's deepest locks.",
    ownerWallet: "11111111111111111111111111111112",
    burned: 1800,
    locked: 3200,
    activities: 11,
    basePoints: 15100
  },
  {
    id: "rune-seed-03",
    name: "Vesper Lamp",
    ticker: "VESP",
    archetype: "cobalt-lantern",
    cloakTint: "#2D5DA1",
    chestSigil: "beacon-dot",
    role: "Bridge Watch",
    island: "capital",
    bio: "Lights the stone spans connecting Capital Isle to the outer districts.",
    ownerWallet: "11111111111111111111111111111113",
    burned: 2600,
    locked: 2000,
    activities: 16,
    basePoints: 13840
  },
  {
    id: "rune-seed-04",
    name: "Mossback Orin",
    ticker: "ORIN",
    archetype: "sage-mantle",
    cloakTint: "#5B7B65",
    chestSigil: "twin-leaf",
    role: "Monolith Scribe",
    island: "lock",
    bio: "Etches epoch timestamps into the moss-draped pillars of Lock Isle.",
    ownerWallet: "11111111111111111111111111111114",
    burned: 1200,
    locked: 2900,
    activities: 9,
    basePoints: 12450
  },
  {
    id: "rune-seed-05",
    name: "Dorian Slate",
    ticker: "SLAT",
    archetype: "slate-sash",
    cloakTint: "#4A5568",
    chestSigil: "diagonal-bar",
    role: "Toll Auditor",
    island: "market",
    bio: "Counts bridge tolls and keeps the Market Isle stalls humming.",
    ownerWallet: "11111111111111111111111111111115",
    burned: 1950,
    locked: 1400,
    activities: 18,
    basePoints: 11220
  },
  {
    id: "rune-seed-06",
    name: "Sable Peak",
    ticker: "PEAK",
    archetype: "plum-peak",
    cloakTint: "#6B426E",
    chestSigil: "chevron-crest",
    role: "Council Herald",
    island: "capital",
    bio: "Announces fee pool splits from the high terrace of Capital Isle.",
    ownerWallet: "11111111111111111111111111111116",
    burned: 1500,
    locked: 1800,
    activities: 12,
    basePoints: 10180
  },
  {
    id: "rune-seed-07",
    name: "Talo Sandmark",
    ticker: "TALO",
    archetype: "sand-teal-block",
    cloakTint: "#D8C39E",
    chestSigil: "teal-notch",
    role: "Bazaar Broker",
    island: "market",
    bio: "Trades carved clay sigils at the corner stall beside the east dock.",
    ownerWallet: "11111111111111111111111111111117",
    burned: 1100,
    locked: 1200,
    activities: 15,
    basePoints: 8940
  },
  {
    id: "rune-seed-08",
    name: "Cinder Hal",
    ticker: "CIND",
    archetype: "charcoal-copper",
    cloakTint: "#2D2E32",
    chestSigil: "copper-ring",
    role: "Ash Collector",
    island: "burn",
    bio: "Weighs slag from the Obsidian Furnace to verify burn receipts.",
    ownerWallet: "11111111111111111111111111111118",
    burned: 2300,
    locked: 600,
    activities: 8,
    basePoints: 8420
  },
  {
    id: "rune-seed-09",
    name: "Lira Ribbon",
    ticker: "LIRA",
    archetype: "cream-ribbon",
    cloakTint: "#F1ECE1",
    chestSigil: "folded-band",
    role: "Town Archivist",
    island: "capital",
    bio: "Maintains the resident registry and mint manifests in Town Hall.",
    ownerWallet: "11111111111111111111111111111119",
    burned: 850,
    locked: 1650,
    activities: 10,
    basePoints: 7650
  },
  {
    id: "rune-seed-10",
    name: "Roko Totem",
    ticker: "ROKO",
    archetype: "terracotta-totem",
    cloakTint: "#B85038",
    chestSigil: "stacked-eye",
    role: "Pyre Guard",
    island: "burn",
    bio: "Stands silent watch over the outer crucible on Burn Isle.",
    ownerWallet: "1111111111111111111111111111111A",
    burned: 1750,
    locked: 500,
    activities: 7,
    basePoints: 6890
  },
  {
    id: "rune-seed-11",
    name: "Ochre Fenn",
    ticker: "FENN",
    archetype: "ochre-notch",
    cloakTint: "#C9933B",
    chestSigil: "carved-v",
    role: "Market Crier",
    island: "market",
    bio: "Calls out new Rune arrivals as ferries dock at Market Isle.",
    ownerWallet: "1111111111111111111111111111111B",
    burned: 600,
    locked: 1100,
    activities: 13,
    basePoints: 5980
  },
  {
    id: "rune-seed-12",
    name: "Kestrel Chamfer",
    ticker: "KEST",
    archetype: "teal-chamfer-block",
    cloakTint: "#2A7B76",
    chestSigil: "bevel-hex",
    role: "Seal Keeper",
    island: "lock",
    bio: "Guards the time-lock plinths until each maturity epoch completes.",
    ownerWallet: "1111111111111111111111111111111C",
    burned: 500,
    locked: 1450,
    activities: 6,
    basePoints: 5340
  }
];

export function createSeedState() {
  const now = Date.now();
  const residents = SEED_RESIDENTS.map((r, idx) => ({
    id: r.id,
    name: r.name,
    ticker: r.ticker,
    archetype: r.archetype,
    cloakTint: r.cloakTint,
    chestSigil: r.chestSigil,
    role: r.role,
    island: r.island,
    bio: r.bio,
    ownerWallet: r.ownerWallet,
    mint: null,
    txSignature: null,
    verified: false,
    mode: "local",
    seeded: true,
    score: r.basePoints,
    burned: r.burned,
    locked: r.locked,
    activities: r.activities,
    lastActivityAt: null,
    createdAt: new Date(now - (SEED_RESIDENTS.length - idx) * 3_600_000).toISOString()
  }));

  const burns = residents.map((r, idx) => ({
    id: `burn-seed-${String(idx + 1).padStart(2, "0")}`,
    residentId: r.id,
    residentName: r.name,
    wallet: r.ownerWallet,
    amount: r.burned,
    pointsAwarded: Math.round(r.burned * 2.5 * 100) / 100,
    txSignature: null,
    verified: false,
    mode: "local",
    seeded: true,
    createdAt: new Date(now - (idx + 2) * 1_800_000).toISOString()
  }));

  const locks = residents.map((r, idx) => {
    const durationDays = idx % 3 === 0 ? 90 : idx % 3 === 1 ? 30 : 7;
    const multiplier = durationDays === 90 ? 6.0 : durationDays === 30 ? 3.0 : 1.5;
    const createdMs = now - (idx + 1) * 2_400_000;
    return {
      id: `lock-seed-${String(idx + 1).padStart(2, "0")}`,
      residentId: r.id,
      residentName: r.name,
      wallet: r.ownerWallet,
      amount: r.locked,
      durationDays,
      multiplier,
      pointsAwarded: Math.round(r.locked * multiplier * 100) / 100,
      status: "locked",
      txSignature: null,
      verified: false,
      mode: "local",
      seeded: true,
      createdAt: new Date(createdMs).toISOString(),
      unlockAt: new Date(createdMs + durationDays * 86_400_000).toISOString(),
      unlockedAt: null
    };
  });

  const feed = [
    {
      id: "feed-seed-01",
      type: "burn",
      residentId: "rune-seed-01",
      residentName: "Kaelen the Kilnkeeper",
      island: "burn",
      summary: "Kaelen the Kilnkeeper stoked the Obsidian Furnace and burned 4,200 $RUNETOWN.",
      pointsDelta: 10500,
      seeded: true,
      createdAt: new Date(now - 900_000).toISOString()
    },
    {
      id: "feed-seed-02",
      type: "lock",
      residentId: "rune-seed-02",
      residentName: "Bramwell Stone",
      island: "lock",
      summary: "Bramwell Stone sealed 3,200 $RUNETOWN in a 30d Monolith Lock (3.0x).",
      pointsDelta: 9600,
      seeded: true,
      createdAt: new Date(now - 1_500_000).toISOString()
    },
    {
      id: "feed-seed-03",
      type: "activity",
      residentId: "rune-seed-03",
      residentName: "Vesper Lamp",
      island: "capital",
      summary: "Vesper Lamp completed bridge-patrol across Capital Isle.",
      pointsDelta: 140,
      seeded: true,
      createdAt: new Date(now - 2_100_000).toISOString()
    },
    {
      id: "feed-seed-04",
      type: "activity",
      residentId: "rune-seed-05",
      residentName: "Dorian Slate",
      island: "market",
      summary: "Dorian Slate worked trade-stall on Market Isle.",
      pointsDelta: 150,
      seeded: true,
      createdAt: new Date(now - 2_700_000).toISOString()
    },
    {
      id: "feed-seed-05",
      type: "lock",
      residentId: "rune-seed-04",
      residentName: "Mossback Orin",
      island: "lock",
      summary: "Mossback Orin inscribed a 90d Monolith Lock for 2,900 $RUNETOWN (6.0x).",
      pointsDelta: 17400,
      seeded: true,
      createdAt: new Date(now - 3_300_000).toISOString()
    },
    {
      id: "feed-seed-06",
      type: "burn",
      residentId: "rune-seed-08",
      residentName: "Cinder Hal",
      island: "burn",
      summary: "Cinder Hal incinerated 2,300 $RUNETOWN at Burn Isle.",
      pointsDelta: 5750,
      seeded: true,
      createdAt: new Date(now - 4_000_000).toISOString()
    }
  ];

  return {
    version: 1,
    feePoolSol: 14.8,
    nextPayoutAt: new Date(now + 24 * 60 * 60 * 1000).toISOString(),
    residents,
    drafts: {},
    burns,
    locks,
    feed
  };
}
