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

export const ARCHETYPE_ALIASES = {
  "bandana-block": "cream-block",
  "sandstone-teal": "sand-teal-block",
  "totem-pillar": "terracotta-totem",
  "teal-chamfer": "teal-chamfer-block"
};

export const ARCHETYPE_IMAGE_MAP = {
  "terracotta-hood": "rune-terracotta-hood.webp",
  "cream-block": "rune-bandana-block.webp",
  "bandana-block": "rune-bandana-block.webp",
  "cobalt-lantern": "rune-cobalt-lantern.webp",
  "sage-mantle": "rune-sage-mantle.webp",
  "slate-sash": "rune-slate-sash.webp",
  "plum-peak": "rune-plum-peak.webp",
  "sand-teal-block": "rune-sandstone-teal.webp",
  "sandstone-teal": "rune-sandstone-teal.webp",
  "charcoal-copper": "rune-charcoal-copper.webp",
  "cream-ribbon": "rune-cream-ribbon.webp",
  "terracotta-totem": "rune-totem-pillar.webp",
  "totem-pillar": "rune-totem-pillar.webp",
  "ochre-notch": "rune-ochre-notch.webp",
  "teal-chamfer-block": "rune-teal-chamfer.webp",
  "teal-chamfer": "rune-teal-chamfer.webp"
};

export function normalizeArchetype(value) {
  if (typeof value !== "string") return value;
  const trimmed = value.trim();
  return ARCHETYPE_ALIASES[trimmed] || trimmed;
}

export function getArchetypeImageUrl(archetype) {
  const filename = ARCHETYPE_IMAGE_MAP[archetype] || ARCHETYPE_IMAGE_MAP[normalizeArchetype(archetype)] || "rune-terracotta-hood.webp";
  return `https://runetown.fun/assets/img/${filename}`;
}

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
    usedTxSignatures: [],
    feed: [
      {
        id: "feed-launch-01",
        type: "system",
        residentId: null,
        residentName: "RuneTown",
        island: "capital",
        summary: "RuneTown is live. Launch your Rune coin to claim rank #1.",
        pointsDelta: 0,
        seeded: true,
        createdAt: new Date(now).toISOString()
      }
    ]
  };
}
