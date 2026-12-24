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

export function createSeedState(now = Date.now()) {
  // Fresh launch state: all player stats and counters start at 0.
  return {
    version: 1,
    feePoolSol: 0,
    nextPayoutAt: new Date(now + 24 * 60 * 60 * 1000).toISOString(),
    residents: [],
    drafts: {},
    burns: [],
    locks: [],
    feed: [
      {
        id: "feed-launch-01",
        type: "system",
        residentId: null,
        residentName: "RuneTown",
        island: "capital",
        summary: "RuneTown is live. Spawn the first Rune to claim rank #1.",
        pointsDelta: 0,
        seeded: true,
        createdAt: new Date(now).toISOString()
      }
    ]
  };
}
