// Species, gear and prices for Dawnlight Pier. All names and art are original.
// depth: 0 = shallows by the pier, 1 = far water. Rarer fish live further out,
// fight harder, and are worth more per kilo.
export const SPECIES = [
  { id: 'minnow',   name: 'Pale Minnow',     rarity: 0, depth: 0.05, kg: [0.05, 0.3],  price: 6,   fight: 0.25, body: '#b8c9c4', fin: '#7d9791', stripe: '#8fa8a2', shape: 'slim' },
  { id: 'perch',    name: 'Ember Perch',     rarity: 0, depth: 0.15, kg: [0.2, 0.9],   price: 14,  fight: 0.4,  body: '#e08a4c', fin: '#b45f2e', stripe: '#8a4520', shape: 'round' },
  { id: 'dace',     name: 'Silver Dace',     rarity: 0, depth: 0.25, kg: [0.15, 0.7],  price: 16,  fight: 0.45, body: '#cfd8dc', fin: '#90a4ae', stripe: '#78909c', shape: 'slim' },
  { id: 'bream',    name: 'Copper Bream',    rarity: 1, depth: 0.35, kg: [0.5, 1.8],   price: 26,  fight: 0.55, body: '#c98a4b', fin: '#9a6530', stripe: '#7c4f22', shape: 'deep' },
  { id: 'trout',    name: 'Brook Trout',     rarity: 1, depth: 0.45, kg: [0.4, 1.6],   price: 34,  fight: 0.7,  body: '#7fae8e', fin: '#527a5e', stripe: '#d98a6a', shape: 'slim' },
  { id: 'pike',     name: 'Reed Pike',       rarity: 1, depth: 0.55, kg: [0.8, 3.2],   price: 44,  fight: 0.85, body: '#6b8f5a', fin: '#47663a', stripe: '#cfe0b8', shape: 'long' },
  { id: 'koi',      name: 'Lantern Koi',     rarity: 2, depth: 0.5,  kg: [0.6, 2.4],   price: 90,  fight: 0.8,  body: '#f2e3c9', fin: '#e08a4c', stripe: '#d95436', shape: 'round' },
  { id: 'catfish',  name: 'Dusk Catfish',    rarity: 2, depth: 0.7,  kg: [1.5, 6.0],   price: 78,  fight: 1.05, body: '#5a6577', fin: '#3c4454', stripe: '#8b98ad', shape: 'deep' },
  { id: 'sturgeon', name: 'Old Sturgeon',    rarity: 2, depth: 0.82, kg: [3.0, 11.0],  price: 120, fight: 1.25, body: '#7d8478', fin: '#565e52', stripe: '#a8b09e', shape: 'long' },
  { id: 'moonfish', name: 'Moonfin',         rarity: 3, depth: 0.9,  kg: [0.8, 3.0],   price: 260, fight: 1.15, body: '#bcd6f2', fin: '#7aa5d9', stripe: '#eaf3ff', shape: 'deep' },
  { id: 'gilded',   name: 'Gilded Carp',     rarity: 3, depth: 0.65, kg: [1.0, 4.5],   price: 320, fight: 1.0,  body: '#f0c75e', fin: '#c99a2e', stripe: '#fff0b8', shape: 'round' },
  { id: 'levi',     name: 'Pier Leviathan',  rarity: 4, depth: 0.97, kg: [8.0, 24.0],  price: 900, fight: 1.7,  body: '#3e6b8f', fin: '#274a66', stripe: '#9fd0e8', shape: 'long' },
];

export const RARITY_NAMES = ['Common', 'Uncommon', 'Rare', 'Epic', 'Legendary'];
export const RARITY_COLORS = ['#b8c9c4', '#8fd18b', '#6ab4e8', '#c792ea', '#f0c75e'];

// Gear tiers bought in the shop with coins from selling the day's catch.
export const RODS = [
  { name: 'Bamboo Rod',    cost: 0,    cast: 1.0,  reel: 1.0 },
  { name: 'Willow Rod',    cost: 120,  cast: 1.18, reel: 1.15 },
  { name: 'Carbon Rod',    cost: 420,  cast: 1.38, reel: 1.35 },
  { name: 'Dawnlight Rod', cost: 1200, cast: 1.62, reel: 1.6 },
];
export const BAITS = [
  { name: 'Bread Crumb',  cost: 0,   bite: 1.0,  luck: 0 },
  { name: 'Red Worm',     cost: 80,  bite: 1.35, luck: 0.04 },
  { name: 'Glow Grub',    cost: 300, bite: 1.7,  luck: 0.09 },
  { name: 'Star Moth',    cost: 900, bite: 2.1,  luck: 0.16 },
];
export const LINES = [
  { name: 'Cotton Line',  cost: 0,   slack: 1.0 },
  { name: 'Braided Line', cost: 150, slack: 1.3 },
  { name: 'Silk Line',    cost: 550, slack: 1.65 },
];

// Pick a species for a cast that landed at depth d (0..1), with bait luck shifting rarity.
export function rollSpecies(rng, depth, luck) {
  const weights = SPECIES.map((s) => {
    const dist = Math.abs(s.depth - depth);
    const near = Math.max(0.02, 1 - dist * 2.4);
    const rare = [1, 0.55, 0.26, 0.1, 0.035][s.rarity] * (1 + luck * s.rarity * 2.2);
    return near * rare;
  });
  let total = weights.reduce((a, b) => a + b, 0);
  let roll = rng.next() * total;
  for (let i = 0; i < SPECIES.length; i++) {
    roll -= weights[i];
    if (roll <= 0) return SPECIES[i];
  }
  return SPECIES[0];
}

export function rollFish(rng, depth, luck) {
  const sp = rollSpecies(rng, depth, luck);
  const t = Math.pow(rng.next(), 1.6); // big ones are uncommon
  const kg = sp.kg[0] + (sp.kg[1] - sp.kg[0]) * t;
  const trophy = t > 0.92;
  const value = Math.max(1, Math.round(sp.price * kg * (trophy ? 1.8 : 1)));
  return { species: sp, kg, value, trophy };
}
