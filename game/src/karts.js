// The eight racers of Lantern Bay and the items they fight over.

export const RACER_DEFS = [
  { name: 'YOU',  body: '#ff4757', trim: '#ffd32a', helmet: '#ffffff', skill: 1.0 },
  { name: 'MISO', body: '#ffa502', trim: '#2f3542', helmet: '#ff4757', skill: 1.0 },
  { name: 'PICO', body: '#1dd1a1', trim: '#ffffff', helmet: '#1e90ff', skill: 0.99 },
  { name: 'NOVA', body: '#8854d0', trim: '#ffe066', helmet: '#2ed573', skill: 1.01 },
  { name: 'BRAM', body: '#2ed573', trim: '#3742fa', helmet: '#ffa502', skill: 0.98 },
  { name: 'SUKI', body: '#ff6b9d', trim: '#ffffff', helmet: '#8854d0', skill: 0.995 },
  { name: 'ORLO', body: '#1e90ff', trim: '#ff6b81', helmet: '#ffffff', skill: 0.985 },
  { name: 'TESS', body: '#eccc68', trim: '#ff4757', helmet: '#1dd1a1', skill: 0.975 },
];

// Grid slots, pole position first. The player starts fifth and hunts.
export const GRID_ORDER = [3, 1, 5, 2, 0, 6, 4, 7];

export const ITEMS = {
  turbo:    { label: 'TURBO',    icon: '»',  color: '#ff9f1a', blurb: 'A burst of lantern-fire speed' },
  shield:   { label: 'SHIELD',   icon: '◉',  color: '#4dd8c2', blurb: 'A bubble that eats one hit' },
  firework: { label: 'FIREWORK', icon: '✦',  color: '#ff5d73', blurb: 'Homes in on the kart ahead' },
  ink:      { label: 'INK',      icon: '●',  color: '#5f6cff', blurb: 'Splatters every rival ahead' },
};
export const ITEM_KEYS = Object.keys(ITEMS);

// Weighted draw: leaders get defensive tools, chasers get comebacks.
export function drawItem(position, rand) {
  const roll = rand();
  if (position <= 2) return roll < 0.45 ? 'shield' : roll < 0.8 ? 'turbo' : 'firework';
  if (position <= 5) return roll < 0.35 ? 'turbo' : roll < 0.65 ? 'firework' : roll < 0.85 ? 'shield' : 'ink';
  return roll < 0.4 ? 'turbo' : roll < 0.7 ? 'ink' : roll < 0.9 ? 'firework' : 'shield';
}

export function makeRacers() {
  return RACER_DEFS.map((def, i) => ({
    ...def,
    id: i,
    isPlayer: i === 0,
    dist: 0,            // total race distance, start line is 0
    offset: 0,          // lateral position, -1..1 across the road
    lane: 0,            // where an AI driver is heading laterally
    speed: 0,
    spin: 0,            // seconds of spin-out left
    shield: 0,
    boost: 0,
    inked: 0,
    finishedAt: null,
    laneTimer: 0,
    bumpCooldown: 0,
  }));
}

// Place everyone on the grid behind the line, two abreast.
export function placeOnGrid(racers) {
  GRID_ORDER.forEach((racerId, slot) => {
    const row = Math.floor(slot / 2);
    const col = slot % 2;
    racers[racerId].gridSlot = slot;
    racers[racerId].dist = -500 - row * 780;
    racers[racerId].offset = col === 0 ? -0.42 : 0.42;
    racers[racerId].lane = racers[racerId].offset;
    racers[racerId].speed = 0;
  });
}

export function rankRacers(racers) {
  return [...racers].sort((a, b) => {
    const af = a.finishedAt !== null, bf = b.finishedAt !== null;
    if (af && bf) return a.finishedAt - b.finishedAt;
    if (af) return -1;
    if (bf) return 1;
    if (b.dist !== a.dist) return b.dist - a.dist;
    return (a.gridSlot ?? 99) - (b.gridSlot ?? 99);
  });
}

export function ordinal(n) {
  return ['1st', '2nd', '3rd', '4th', '5th', '6th', '7th', '8th'][n - 1] || n + 'th';
}
