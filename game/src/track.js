// The Lantern Bay circuit: a closed loop of road segments.
// Each segment carries its curve, height, scenery zone and roadside props.

export const SEG_LEN = 200;          // world units per segment
export const ROAD_W = 2200;          // half-width of the road in world units
export const CAM_H = 1180;           // camera height
export const CAM_DEPTH = 0.84;       // focal depth of the projection
export const PLAYER_Z = CAM_H * CAM_DEPTH;
export const DRAW_DIST = 96;         // segments drawn ahead
export const TOTAL_LAPS = 3;

// Deterministic little generator so the bay looks the same every visit.
export function seededRandom(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

const LANTERN_COLORS = ['#ff5d73', '#ffb84d', '#ffe066', '#4dd8c2', '#ff8fab', '#7cc7ff'];

function lastY(segments) {
  return segments.length === 0 ? 0 : segments[segments.length - 1].y2;
}

function addSegment(segments, curve, y, zone) {
  const n = segments.length;
  segments.push({
    index: n,
    curve,
    zone,
    y1: lastY(segments),
    y2: y,
    z1: n * SEG_LEN,
    z2: (n + 1) * SEG_LEN,
    band: Math.floor(n / 3) % 2,
    props: [],
    boxes: [],
    screen: null,
    fog: 0,
    clip: 0,
  });
}

function easeInOut(a, b, t) {
  return a + (b - a) * (-Math.cos(t * Math.PI) / 2 + 0.5);
}

// A stretch of road that eases into its curve and hill, holds, then eases out.
function addStretch(segments, enter, hold, leave, curve, hill, zone) {
  const startY = lastY(segments);
  const endY = startY + hill * SEG_LEN;
  const total = enter + hold + leave;
  for (let n = 0; n < enter; n++) {
    addSegment(segments, curve * (n / enter), easeInOut(startY, endY, n / total), zone);
  }
  for (let n = 0; n < hold; n++) {
    addSegment(segments, curve, easeInOut(startY, endY, (enter + n) / total), zone);
  }
  for (let n = 0; n < leave; n++) {
    addSegment(segments, curve * (1 - n / leave), easeInOut(startY, endY, (enter + hold + n) / total), zone);
  }
}

function decorate(segments) {
  const rand = seededRandom(20261223);
  for (const seg of segments) {
    const i = seg.index;
    // Lantern poles march along both edges, colours cycling like a festival.
    if (i % 6 === 0) {
      seg.props.push({ type: 'lantern', offset: -1.55, color: LANTERN_COLORS[(i / 6) % LANTERN_COLORS.length] });
      seg.props.push({ type: 'lantern', offset: 1.55, color: LANTERN_COLORS[((i / 6) + 3) % LANTERN_COLORS.length] });
    }
    if (seg.zone === 'bay' && i % 9 === 4) {
      seg.props.push({ type: 'palm', offset: rand() < 0.5 ? -2.6 : 2.6, lean: rand() * 0.5 - 0.25 });
    }
    if (seg.zone === 'bay' && i % 17 === 8) {
      seg.props.push({ type: 'umbrella', offset: rand() < 0.5 ? -3.4 : 3.4, color: LANTERN_COLORS[i % LANTERN_COLORS.length] });
    }
    if (seg.zone === 'town' && i % 8 === 2) {
      seg.props.push({ type: 'house', offset: i % 16 === 2 ? -3.1 : 3.1, color: ['#ffd9a0', '#ffb3c1', '#a0e7ff', '#c3f7c0'][i % 4] });
    }
    if (seg.zone === 'palm' && i % 7 === 3) {
      seg.props.push({ type: 'palm', offset: rand() < 0.5 ? -2.4 : 2.4, lean: rand() * 0.6 - 0.3 });
      if (rand() < 0.5) seg.props.push({ type: 'rock', offset: rand() < 0.5 ? -2.1 : 2.1 });
    }
    if (seg.zone === 'hill' && i % 10 === 5) {
      seg.props.push({ type: 'pine', offset: rand() < 0.5 ? -2.7 : 2.7 });
    }
    // Chevron boards warn of the sharp bends.
    if (Math.abs(seg.curve) > 3.4 && i % 12 === 0) {
      seg.props.push({ type: 'chevron', offset: seg.curve > 0 ? -1.7 : 1.7, dir: seg.curve > 0 ? 1 : -1 });
    }
    // Grandstands and balloons hug the start/finish straight.
    if (i > 4 && i < 46 && i % 10 === 5) {
      seg.props.push({ type: 'stand', offset: -3.6 });
      seg.props.push({ type: 'stand', offset: 3.6 });
    }
    if (i % 53 === 20) {
      seg.props.push({ type: 'balloon', offset: rand() < 0.5 ? -4.5 : 4.5, color: LANTERN_COLORS[i % LANTERN_COLORS.length] });
    }
  }
}

function placeItemRows(segments) {
  // Rows of three floating item boxes, spread around the lap.
  const rowsAt = [0.10, 0.30, 0.52, 0.74, 0.92];
  for (const frac of rowsAt) {
    const seg = segments[Math.floor(frac * segments.length)];
    for (const x of [-0.58, 0, 0.58]) {
      seg.boxes.push({ x, active: true, respawn: 0, bob: Math.abs(x) * 2 });
    }
  }
}

export function buildTrack() {
  const segments = [];
  // Start straight through the lantern town, then out along the bay.
  addStretch(segments, 10, 26, 10, 0, 0, 'town');
  addStretch(segments, 14, 18, 14, 2.2, 6, 'bay');       // sweeping right over the water
  addStretch(segments, 12, 14, 12, -3.6, 10, 'bay');     // climbing left
  addStretch(segments, 10, 12, 10, 0, -14, 'palm');      // downhill palm chute
  addStretch(segments, 16, 20, 16, 4.6, 4, 'palm');      // the big hairpin
  addStretch(segments, 10, 16, 10, -2.4, 8, 'hill');
  addStretch(segments, 12, 12, 12, 3.2, -6, 'hill');     // S-bend, first half
  addStretch(segments, 12, 12, 12, -3.2, -4, 'hill');    // S-bend, second half
  addStretch(segments, 10, 22, 10, 0, 2, 'bay');         // harbour straight
  addStretch(segments, 14, 16, 14, -4.2, 6, 'town');     // tight left into town
  addStretch(segments, 12, 18, 12, 1.8, -12, 'town');    // final bend, dropping to the line
  // Ease the last heights back to the start height so the loop is seamless.
  const drift = lastY(segments);
  const n = segments.length;
  for (let i = 0; i < n; i++) {
    const t = i / n;
    segments[i].y1 -= drift * t;
    segments[i].y2 -= drift * ((i + 1) / n);
  }
  decorate(segments);
  placeItemRows(segments);
  return {
    segments,
    length: segments.length * SEG_LEN,
    segmentAt(z) {
      const wrapped = ((z % this.length) + this.length) % this.length;
      return segments[Math.floor(wrapped / SEG_LEN) % segments.length];
    },
  };
}

// Stylised loop for the minimap, drawn as a closed harbour-shaped ring.
export const MINIMAP_LOOP = [
  [0.50, 0.06], [0.74, 0.10], [0.90, 0.26], [0.88, 0.48], [0.70, 0.58],
  [0.78, 0.78], [0.62, 0.94], [0.38, 0.92], [0.20, 0.80], [0.28, 0.60],
  [0.12, 0.46], [0.16, 0.24], [0.32, 0.10],
];

export function minimapPoint(frac) {
  const pts = MINIMAP_LOOP;
  const wrapped = ((frac % 1) + 1) % 1;
  const scaled = wrapped * pts.length;
  const i = Math.floor(scaled) % pts.length;
  const j = (i + 1) % pts.length;
  const t = scaled - Math.floor(scaled);
  return [
    pts[i][0] + (pts[j][0] - pts[i][0]) * t,
    pts[i][1] + (pts[j][1] - pts[i][1]) * t,
  ];
}
