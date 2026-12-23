// All drawing for Lantern Bay: sunset sky, pseudo-3D road, karts and HUD.

import { SEG_LEN, ROAD_W, CAM_H, CAM_DEPTH, PLAYER_Z, DRAW_DIST, TOTAL_LAPS, minimapPoint } from './track.js';
import { ITEMS, ITEM_KEYS, ordinal } from './karts.js';

const W = 1280;
const H = 720;
const FONT = '"Trebuchet MS", "Segoe UI", Arial, sans-serif';

function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
function lerp(a, b, t) { return a + (b - a) * t; }
function fmtTime(t) {
  if (t === null || t === undefined) return '--:--.--';
  const m = Math.floor(t / 60);
  const s = t - m * 60;
  return m + ':' + s.toFixed(2).padStart(5, '0');
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function bigText(ctx, text, x, y, size, fill, align = 'center', stroke = 'rgba(20,10,50,0.85)') {
  ctx.font = `900 ${size}px ${FONT}`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.lineWidth = Math.max(3, size / 9);
  ctx.strokeStyle = stroke;
  ctx.strokeText(text, x, y);
  ctx.fillStyle = fill;
  ctx.fillText(text, x, y);
}

function pill(ctx, x, y, w, h, fill = 'rgba(24,16,64,0.72)') {
  roundRect(ctx, x, y, w, h, h / 2);
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.stroke();
}

// ---------------------------------------------------------------- sky & sea

function drawSky(ctx, state) {
  const sky = ctx.createLinearGradient(0, 0, 0, H * 0.62);
  sky.addColorStop(0, '#2b1b69');
  sky.addColorStop(0.38, '#7b2d8b');
  sky.addColorStop(0.66, '#e6507a');
  sky.addColorStop(0.88, '#ff9e5e');
  sky.addColorStop(1, '#ffd98a');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, H);

  // Low sun with a warm halo, drifting slowly against the steering.
  const sunX = W * 0.68 - state.skyOffset * 0.35;
  const sunY = H * 0.40;
  const halo = ctx.createRadialGradient(sunX, sunY, 10, sunX, sunY, 260);
  halo.addColorStop(0, 'rgba(255,236,170,0.95)');
  halo.addColorStop(0.25, 'rgba(255,180,100,0.55)');
  halo.addColorStop(1, 'rgba(255,150,90,0)');
  ctx.fillStyle = halo;
  ctx.fillRect(sunX - 280, sunY - 280, 560, 560);
  ctx.fillStyle = '#fff3c4';
  ctx.beginPath(); ctx.arc(sunX, sunY, 52, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(255,170,110,0.5)';
  ctx.fillRect(sunX - 52, sunY + 14, 104, 5);
  ctx.fillRect(sunX - 52, sunY + 30, 104, 7);

  // Clouds: flat sunset bands.
  ctx.fillStyle = 'rgba(255,190,170,0.5)';
  const cloudRows = [[0.10, 90, 300], [0.20, 520, 380], [0.07, 880, 260], [0.27, 180, 220], [0.16, 1080, 300]];
  for (const [fy, fx, len] of cloudRows) {
    const cx = ((fx - state.skyOffset * 0.6) % (W + 420) + W + 420) % (W + 420) - 210;
    const cy = H * fy;
    ctx.beginPath();
    ctx.ellipse(cx, cy, len / 2, 13, 0, 0, Math.PI * 2);
    ctx.ellipse(cx + len * 0.22, cy - 10, len / 3.2, 11, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Mountain silhouettes, two parallax layers.
  const ridge = (base, amp, color, off, seed) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(-40, base);
    for (let x = -40; x <= W + 40; x += 40) {
      const t = (x + off) / 130 + seed;
      const y = base - amp * (0.45 + 0.55 * Math.abs(Math.sin(t) * 0.7 + Math.sin(t * 2.7) * 0.3));
      ctx.lineTo(x, y);
    }
    ctx.lineTo(W + 40, base);
    ctx.closePath();
    ctx.fill();
  };
  ridge(H * 0.52, 120, 'rgba(72,38,110,0.85)', state.skyOffset * 1.4, 3);
  ridge(H * 0.56, 84, 'rgba(46,26,84,0.95)', state.hillOffset * 2.2, 9);

  // The bay itself, glittering under the sun.
  const sea = ctx.createLinearGradient(0, H * 0.52, 0, H * 0.72);
  sea.addColorStop(0, '#ff9e7a');
  sea.addColorStop(0.4, '#c95d8f');
  sea.addColorStop(1, '#4a3a8f');
  ctx.fillStyle = sea;
  ctx.fillRect(0, H * 0.52, W, H * 0.24);
  ctx.fillStyle = 'rgba(255,240,190,0.75)';
  for (let i = 0; i < 46; i++) {
    const gx = sunX - 90 + ((i * 173) % 180) + Math.sin(state.time * 2 + i) * 4;
    const gy = H * 0.535 + ((i * 37) % 110);
    ctx.fillRect(gx, gy, 14 + (i % 4) * 7, 2.4);
  }
  // A lighthouse on the headland.
  const lx = W * 0.085 - state.hillOffset * 0.8;
  const ly = H * 0.545;
  ctx.fillStyle = '#241448';
  ctx.beginPath();
  ctx.moveTo(lx - 70, ly + 26); ctx.lineTo(lx - 18, ly - 6); ctx.lineTo(lx + 60, ly + 26);
  ctx.closePath(); ctx.fill();
  for (let i = 0; i < 4; i++) {
    ctx.fillStyle = i % 2 ? '#f4f1ff' : '#ff5d73';
    ctx.fillRect(lx - 9 + i * 1.2, ly - 58 + i * 14, 18 - i * 2.4, 14);
  }
  ctx.fillStyle = '#ffe9a3';
  ctx.beginPath(); ctx.arc(lx, ly - 64, 7, 0, Math.PI * 2); ctx.fill();
  const beam = ctx.createLinearGradient(lx, ly - 64, lx + 240, ly - 40);
  beam.addColorStop(0, 'rgba(255,240,180,0.5)');
  beam.addColorStop(1, 'rgba(255,240,180,0)');
  ctx.fillStyle = beam;
  ctx.beginPath();
  ctx.moveTo(lx, ly - 64); ctx.lineTo(lx + 250, ly - 86); ctx.lineTo(lx + 250, ly - 30);
  ctx.closePath(); ctx.fill();
}

// ---------------------------------------------------------------- road

const ZONE_GROUND = {
  bay: ['#2e8f86', '#37a294'],
  town: ['#5b4a8a', '#66539a'],
  palm: ['#2f9e63', '#35ad6d'],
  hill: ['#27795c', '#2c8666'],
};

function project(x, y, z, cameraX, cameraY, cameraZ) {
  const cz = z - cameraZ;
  const scale = CAM_DEPTH / Math.max(1, cz);
  return {
    scale,
    x: W / 2 + scale * (x - cameraX) * (W / 2),
    y: H / 2 - scale * (y - cameraY) * (H / 2),
    w: scale * ROAD_W * (W / 2),
  };
}

function quad(ctx, x1, y1, x2, y2, x3, y3, x4, y4, fill) {
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.lineTo(x3, y3); ctx.lineTo(x4, y4);
  ctx.closePath();
  ctx.fill();
}

function drawRoad(ctx, state) {
  const { track } = state;
  const segments = track.segments;
  // Work in wrapped track coordinates so the camera behaves the same
  // behind the start line and on lap three as it does on lap one.
  const position = ((state.position % track.length) + track.length) % track.length;
  const base = track.segmentAt(position);
  const basePercent = ((position % SEG_LEN) + SEG_LEN) % SEG_LEN / SEG_LEN;
  const playerSeg = track.segmentAt(position + PLAYER_Z);
  const playerPercent = ((position + PLAYER_Z) % SEG_LEN) / SEG_LEN;
  const playerY = lerp(playerSeg.y1, playerSeg.y2, playerPercent);
  state.playerY = playerY;

  let maxY = H;
  let x = 0;
  let dx = -(base.curve * basePercent);
  const drawn = [];

  for (let n = 0; n < DRAW_DIST; n++) {
    const seg = segments[(base.index + n) % segments.length];
    const looped = seg.index < base.index;
    const camZ = position - (looped ? track.length : 0);
    const p1 = project(0, seg.y1, seg.z1, state.playerX * ROAD_W - x, CAM_H + playerY, camZ);
    const p2 = project(0, seg.y2, seg.z2, state.playerX * ROAD_W - x - dx, CAM_H + playerY, camZ);
    seg.screen = { p1, p2 };
    seg.clip = maxY;
    seg.fog = Math.pow(n / DRAW_DIST, 2.2) * 0.62;
    x += dx;
    dx += seg.curve;
    if (p1.y <= p2.y || p2.y >= maxY) continue;
    drawn.push(seg);

    const ground = ZONE_GROUND[seg.zone][seg.band];
    ctx.fillStyle = ground;
    ctx.fillRect(0, p2.y, W, p1.y - p2.y);

    const rumbleW1 = p1.w * 1.14, rumbleW2 = p2.w * 1.14;
    quad(ctx, p1.x - rumbleW1, p1.y, p1.x + rumbleW1, p1.y, p2.x + rumbleW2, p2.y, p2.x - rumbleW2, p2.y,
      seg.band ? '#f4f1ff' : '#ff5d73');
    quad(ctx, p1.x - p1.w, p1.y, p1.x + p1.w, p1.y, p2.x + p2.w, p2.y, p2.x - p2.w, p2.y,
      seg.band ? '#3d3a5c' : '#43406a');
    // Edge lines and centre dashes.
    for (const side of [-1, 1]) {
      quad(ctx,
        p1.x + side * p1.w * 0.94, p1.y, p1.x + side * p1.w * 0.90, p1.y,
        p2.x + side * p2.w * 0.90, p2.y, p2.x + side * p2.w * 0.94, p2.y, '#ffe9a3');
    }
    if (seg.band === 0) {
      quad(ctx, p1.x - p1.w * 0.018, p1.y, p1.x + p1.w * 0.018, p1.y,
        p2.x + p2.w * 0.018, p2.y, p2.x - p2.w * 0.018, p2.y, 'rgba(255,255,255,0.85)');
    }
    // Start/finish chequers.
    if (seg.index === 0) {
      const rows = 2, cols = 10;
      for (let r = 0; r < rows; r++) {
        const t0 = r / rows, t1 = (r + 1) / rows;
        const yA = lerp(p1.y, p2.y, t0), yB = lerp(p1.y, p2.y, t1);
        const xA = lerp(p1.x, p2.x, t0), xB = lerp(p1.x, p2.x, t1);
        const wA = lerp(p1.w, p2.w, t0), wB = lerp(p1.w, p2.w, t1);
        for (let c = 0; c < cols; c++) {
          const f0 = -1 + (2 * c) / cols, f1 = -1 + (2 * (c + 1)) / cols;
          quad(ctx, xA + f0 * wA, yA, xA + f1 * wA, yA, xB + f1 * wB, yB, xB + f0 * wB, yB,
            (r + c) % 2 ? '#171233' : '#ffffff');
        }
      }
    }
    if (seg.fog > 0.02) {
      ctx.fillStyle = `rgba(255,166,120,${seg.fog.toFixed(3)})`;
      ctx.fillRect(0, p2.y, W, p1.y - p2.y);
    }
    maxY = p1.y;
  }
  state.drawnSegments = drawn;
  return drawn;
}

// Screen position of something at a race distance, if it is in view.
function locate(state, dist, offset) {
  const { track } = state;
  const delta = dist - state.player.dist;
  if (delta < -700 || delta > DRAW_DIST * SEG_LEN) return null;
  const seg = track.segmentAt(dist);
  if (!seg.screen) return null;
  const percent = (((dist % SEG_LEN) + SEG_LEN) % SEG_LEN) / SEG_LEN;
  const { p1, p2 } = seg.screen;
  const scale = lerp(p1.scale, p2.scale, percent);
  return {
    seg,
    delta,
    scale,
    x: lerp(p1.x, p2.x, percent) + scale * offset * ROAD_W * (W / 2),
    y: lerp(p1.y, p2.y, percent),
    roadW: lerp(p1.w, p2.w, percent),
    clip: seg.clip,
  };
}

// ---------------------------------------------------------------- props

function withClip(ctx, clip, fn) {
  if (clip < H - 2) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, W, Math.max(0, clip));
    ctx.clip();
    fn();
    ctx.restore();
  } else fn();
}

function drawProp(ctx, prop, x, y, w, time) {
  const u = w / 100; // one prop unit
  ctx.save();
  ctx.translate(x, y);
  if (prop.type === 'lantern') {
    ctx.strokeStyle = '#2a1b52';
    ctx.lineWidth = Math.max(1.5, 3.2 * u);
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -120 * u); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-26 * u, -118 * u); ctx.lineTo(26 * u, -118 * u); ctx.stroke();
    [-20, 0, 20].forEach((lx, i) => {
      const ly = -104 * u + (i === 1 ? 8 * u : 0);
      const glow = ctx.createRadialGradient(lx * u, ly, 1, lx * u, ly, 26 * u);
      glow.addColorStop(0, prop.color);
      glow.addColorStop(1, 'rgba(255,200,120,0)');
      ctx.fillStyle = glow;
      ctx.beginPath(); ctx.arc(lx * u, ly, 26 * u, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = prop.color;
      ctx.beginPath(); ctx.ellipse(lx * u, ly, 10 * u, 13 * u, 0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = 'rgba(90,30,60,0.55)';
      ctx.lineWidth = Math.max(1, 1.4 * u);
      ctx.beginPath(); ctx.ellipse(lx * u, ly, 5 * u, 13 * u, 0, 0, Math.PI * 2); ctx.stroke();
    });
  } else if (prop.type === 'palm') {
    ctx.strokeStyle = '#7a4a2b';
    ctx.lineWidth = Math.max(2, 7 * u);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(prop.lean * 60 * u, -70 * u, prop.lean * 110 * u, -128 * u);
    ctx.stroke();
    const tx = prop.lean * 110 * u, ty = -128 * u;
    ctx.strokeStyle = '#1e9e6a';
    ctx.lineWidth = Math.max(1.6, 5 * u);
    for (let i = 0; i < 7; i++) {
      const a = Math.PI * (0.08 + i * 0.14);
      ctx.beginPath();
      ctx.moveTo(tx, ty);
      ctx.quadraticCurveTo(tx + Math.cos(a) * 52 * u, ty - Math.sin(a) * 44 * u,
        tx + Math.cos(a) * 78 * u, ty - Math.sin(a) * 30 * u + 26 * u);
      ctx.stroke();
    }
    ctx.fillStyle = '#8a5a33';
    ctx.beginPath(); ctx.arc(tx - 6 * u, ty + 7 * u, 7 * u, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(tx + 7 * u, ty + 8 * u, 6 * u, 0, Math.PI * 2); ctx.fill();
  } else if (prop.type === 'pine') {
    ctx.fillStyle = '#6b4226';
    ctx.fillRect(-4 * u, -26 * u, 8 * u, 26 * u);
    ctx.fillStyle = '#17604a';
    for (let i = 0; i < 3; i++) {
      const wy = -24 * u - i * 34 * u, ww = (46 - i * 11) * u;
      ctx.beginPath();
      ctx.moveTo(-ww, wy); ctx.lineTo(ww, wy); ctx.lineTo(0, wy - 52 * u);
      ctx.closePath(); ctx.fill();
    }
  } else if (prop.type === 'house') {
    ctx.fillStyle = prop.color;
    ctx.fillRect(-52 * u, -74 * u, 104 * u, 74 * u);
    ctx.fillStyle = '#8e3b5e';
    ctx.beginPath();
    ctx.moveTo(-62 * u, -74 * u); ctx.lineTo(0, -116 * u); ctx.lineTo(62 * u, -74 * u);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ffe9a3';
    for (const wx of [-34, -8, 20]) ctx.fillRect(wx * u, -58 * u, 17 * u, 22 * u);
    ctx.fillStyle = '#5b3350';
    ctx.fillRect(-9 * u, -34 * u, 18 * u, 34 * u);
    ctx.fillStyle = '#ff5d73';
    ctx.beginPath(); ctx.arc(30 * u, -88 * u, 9 * u, 0, Math.PI * 2); ctx.fill();
  } else if (prop.type === 'umbrella') {
    ctx.strokeStyle = '#f4f1ff';
    ctx.lineWidth = Math.max(1.5, 3 * u);
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(6 * u, -64 * u); ctx.stroke();
    for (let i = 0; i < 6; i++) {
      ctx.fillStyle = i % 2 ? '#ffffff' : prop.color;
      ctx.beginPath();
      ctx.moveTo(6 * u, -66 * u);
      ctx.arc(6 * u, -62 * u, 54 * u, Math.PI + (i * Math.PI) / 6, Math.PI + ((i + 1) * Math.PI) / 6);
      ctx.closePath(); ctx.fill();
    }
  } else if (prop.type === 'rock') {
    ctx.fillStyle = '#8d8fb8';
    ctx.beginPath();
    ctx.moveTo(-34 * u, 0); ctx.lineTo(-20 * u, -30 * u); ctx.lineTo(8 * u, -42 * u);
    ctx.lineTo(34 * u, -16 * u); ctx.lineTo(38 * u, 0);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    ctx.beginPath();
    ctx.moveTo(-20 * u, -30 * u); ctx.lineTo(8 * u, -42 * u); ctx.lineTo(14 * u, -18 * u); ctx.lineTo(-8 * u, -14 * u);
    ctx.closePath(); ctx.fill();
  } else if (prop.type === 'chevron') {
    ctx.fillStyle = '#2a1b52';
    ctx.fillRect(-3 * u, -52 * u, 6 * u, 52 * u);
    roundRect(ctx, -34 * u, -92 * u, 68 * u, 44 * u, 7 * u);
    ctx.fillStyle = '#ffd32a'; ctx.fill();
    ctx.strokeStyle = '#2a1b52'; ctx.lineWidth = Math.max(1.5, 3 * u); ctx.stroke();
    ctx.strokeStyle = '#2a1b52';
    ctx.lineWidth = Math.max(2, 7 * u);
    ctx.lineCap = 'round';
    for (const ox of [-16, 6]) {
      ctx.beginPath();
      ctx.moveTo((ox - prop.dir * 8) * u, -82 * u);
      ctx.lineTo((ox + prop.dir * 8) * u, -70 * u);
      ctx.lineTo((ox - prop.dir * 8) * u, -58 * u);
      ctx.stroke();
    }
  } else if (prop.type === 'stand') {
    ctx.fillStyle = '#3d2a72';
    ctx.fillRect(-95 * u, -86 * u, 190 * u, 86 * u);
    const crowd = ['#ff5d73', '#ffd32a', '#4dd8c2', '#ffffff', '#ff9f1a', '#7cc7ff'];
    for (let r = 0; r < 4; r++) {
      for (let c = 0; c < 16; c++) {
        ctx.fillStyle = crowd[(r * 16 + c * 7) % crowd.length];
        const bounce = Math.sin(time * 5 + c * 1.7 + r) * 1.6 * u;
        ctx.beginPath();
        ctx.arc((-84 + c * 11) * u, (-70 + r * 17) * u + bounce, 4.4 * u, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.fillStyle = '#ff5d73';
    ctx.beginPath();
    ctx.moveTo(-105 * u, -86 * u); ctx.lineTo(0, -122 * u); ctx.lineTo(105 * u, -86 * u);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = `900 ${15 * u}px ${FONT}`;
    ctx.textAlign = 'center';
    if (u > 0.35) ctx.fillText('LANTERN BAY', 0, -94 * u);
  } else if (prop.type === 'balloon') {
    const bobY = Math.sin(time * 0.9 + x * 0.01) * 8 * u;
    ctx.translate(0, bobY);
    for (let i = 0; i < 5; i++) {
      ctx.fillStyle = i % 2 ? '#ffffff' : prop.color;
      ctx.beginPath();
      ctx.ellipse(0, -170 * u, 52 * u, 62 * u, 0, Math.PI * (0.5 + i * 0.2), Math.PI * (0.5 + (i + 1) * 0.2));
      ctx.lineTo(0, -170 * u);
      ctx.fill();
    }
    ctx.strokeStyle = 'rgba(40,25,80,0.8)';
    ctx.lineWidth = Math.max(1, 1.6 * u);
    ctx.beginPath();
    ctx.moveTo(-24 * u, -122 * u); ctx.lineTo(-12 * u, -92 * u);
    ctx.moveTo(24 * u, -122 * u); ctx.lineTo(12 * u, -92 * u);
    ctx.stroke();
    ctx.fillStyle = '#8a5a33';
    ctx.fillRect(-14 * u, -92 * u, 28 * u, 20 * u);
  }
  ctx.restore();
}

function drawProps(ctx, state, drawn) {
  for (let i = drawn.length - 1; i >= 0; i--) {
    const seg = drawn[i];
    if (!seg.props.length) continue;
    const { p1 } = seg.screen;
    for (const prop of seg.props) {
      const sx = p1.x + p1.scale * prop.offset * ROAD_W * (W / 2);
      const w = p1.scale * 980 * (W / 2);
      if (w < 4 || sx < -260 || sx > W + 260) continue;
      withClip(ctx, seg.clip, () => drawProp(ctx, prop, sx, p1.y, w, state.time));
    }
  }
}

// ---------------------------------------------------------------- karts

export function drawKart(ctx, x, y, w, racer, opts = {}) {
  const u = w / 100;
  const steer = opts.steer || 0;
  ctx.save();
  ctx.translate(x, y);
  // Shadow.
  ctx.fillStyle = 'rgba(15,8,40,0.35)';
  ctx.beginPath(); ctx.ellipse(0, -2 * u, 52 * u, 9 * u, 0, 0, Math.PI * 2); ctx.fill();
  if (opts.spinAngle) {
    ctx.translate(0, -26 * u);
    ctx.rotate(opts.spinAngle);
    ctx.translate(0, 26 * u);
  }
  ctx.rotate(steer * 0.05);

  // Boost flames.
  if (opts.boost) {
    const flick = 1 + Math.sin(opts.time * 42 + x) * 0.25;
    for (const ex of [-17, 17]) {
      const grad = ctx.createLinearGradient(0, -14 * u, 0, 26 * u * flick);
      grad.addColorStop(0, '#fff3c4');
      grad.addColorStop(0.4, '#ff9f1a');
      grad.addColorStop(1, 'rgba(255,71,87,0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo((ex - 8) * u, -12 * u);
      ctx.lineTo((ex + 8) * u, -12 * u);
      ctx.lineTo(ex * u, 30 * u * flick);
      ctx.closePath(); ctx.fill();
    }
  }

  // Rear wheels, fat and proud.
  for (const side of [-1, 1]) {
    ctx.fillStyle = '#1c1c28';
    roundRect(ctx, (side * 44 - 11) * u, -34 * u, 22 * u, 34 * u, 8 * u);
    ctx.fill();
    ctx.fillStyle = '#3d3d52';
    roundRect(ctx, (side * 44 - 11) * u, -34 * u, 22 * u, 9 * u, 5 * u);
    ctx.fill();
    ctx.fillStyle = '#c9ccd6';
    ctx.beginPath(); ctx.arc(side * 44 * u, -15 * u, 7.5 * u, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = racer.trim;
    ctx.beginPath(); ctx.arc(side * 44 * u, -15 * u, 3.6 * u, 0, Math.PI * 2); ctx.fill();
  }
  // Front wheels peeking out.
  for (const side of [-1, 1]) {
    ctx.fillStyle = '#23232f';
    roundRect(ctx, (side * 36 - 8) * u, -44 * u, 16 * u, 22 * u, 6 * u);
    ctx.fill();
  }

  // Body shell.
  const bodyGrad = ctx.createLinearGradient(0, -58 * u, 0, -8 * u);
  bodyGrad.addColorStop(0, racer.body);
  bodyGrad.addColorStop(1, shade(racer.body, -38));
  ctx.fillStyle = bodyGrad;
  ctx.beginPath();
  ctx.moveTo(-40 * u, -10 * u);
  ctx.quadraticCurveTo(-44 * u, -34 * u, -30 * u, -42 * u);
  ctx.lineTo(-16 * u, -52 * u);
  ctx.lineTo(16 * u, -52 * u);
  ctx.lineTo(30 * u, -42 * u);
  ctx.quadraticCurveTo(44 * u, -34 * u, 40 * u, -10 * u);
  ctx.quadraticCurveTo(0, -2 * u, -40 * u, -10 * u);
  ctx.closePath(); ctx.fill();
  // Trim stripe and number plate.
  ctx.fillStyle = racer.trim;
  ctx.fillRect(-40 * u, -24 * u, 80 * u, 6 * u);
  roundRect(ctx, -13 * u, -44 * u, 26 * u, 20 * u, 4 * u);
  ctx.fillStyle = '#ffffff'; ctx.fill();
  ctx.fillStyle = '#241448';
  ctx.font = `900 ${15 * u}px ${FONT}`;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  if (w > 46) ctx.fillText(String(racer.id + 1), 0, -34 * u);
  // Exhausts.
  ctx.fillStyle = '#9aa0b4';
  for (const ex of [-17, 17]) {
    ctx.beginPath(); ctx.ellipse(ex * u, -13 * u, 6 * u, 4.6 * u, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#33334a';
    ctx.beginPath(); ctx.ellipse(ex * u, -13 * u, 3.4 * u, 2.6 * u, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#9aa0b4';
  }
  // Spoiler.
  ctx.strokeStyle = '#241448';
  ctx.lineWidth = Math.max(1.4, 3.4 * u);
  ctx.beginPath();
  ctx.moveTo(-22 * u, -46 * u); ctx.lineTo(-26 * u, -64 * u);
  ctx.moveTo(22 * u, -46 * u); ctx.lineTo(26 * u, -64 * u);
  ctx.stroke();
  roundRect(ctx, -42 * u, -72 * u, 84 * u, 11 * u, 5 * u);
  ctx.fillStyle = shade(racer.body, -18); ctx.fill();
  ctx.fillStyle = racer.trim;
  ctx.fillRect(-42 * u, -72 * u, 84 * u, 3.4 * u);

  // Driver: suit, arms to the wheel, helmet.
  ctx.fillStyle = shade(racer.body, 26);
  roundRect(ctx, -15 * u, -74 * u, 30 * u, 28 * u, 10 * u);
  ctx.fill();
  ctx.strokeStyle = shade(racer.body, 10);
  ctx.lineWidth = Math.max(2, 7 * u);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-13 * u, -66 * u); ctx.lineTo(-8 * u + steer * 4 * u, -52 * u);
  ctx.moveTo(13 * u, -66 * u); ctx.lineTo(8 * u + steer * 4 * u, -52 * u);
  ctx.stroke();
  ctx.strokeStyle = '#241448';
  ctx.lineWidth = Math.max(1.6, 3.6 * u);
  ctx.beginPath(); ctx.ellipse(steer * 4 * u, -52 * u, 11 * u, 6 * u, 0, 0, Math.PI * 2); ctx.stroke();
  // Helmet.
  const hx = steer * 5 * u;
  ctx.fillStyle = racer.helmet;
  ctx.beginPath(); ctx.arc(hx, -84 * u, 17 * u, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = racer.body;
  ctx.beginPath(); ctx.arc(hx, -84 * u, 17 * u, Math.PI * 1.08, Math.PI * 1.92); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#1b2a4a';
  roundRect(ctx, hx - 13 * u, -88 * u, 26 * u, 8 * u, 4 * u);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.fillRect(hx - 10 * u, -87 * u, 9 * u, 2.6 * u);

  // Ink splatter over the visor.
  if (opts.inked) {
    ctx.fillStyle = 'rgba(24,20,60,0.88)';
    for (const [bx, by, br] of [[-8, -84, 9], [7, -90, 7], [2, -76, 6], [-16, -74, 5]]) {
      ctx.beginPath(); ctx.arc((hx / u + bx) * u, by * u, br * u, 0, Math.PI * 2); ctx.fill();
    }
  }
  // Shield bubble.
  if (opts.shield) {
    const pulse = 1 + Math.sin(opts.time * 6) * 0.03;
    ctx.strokeStyle = 'rgba(110,255,230,0.9)';
    ctx.lineWidth = Math.max(1.6, 3 * u);
    ctx.fillStyle = 'rgba(110,255,230,0.13)';
    ctx.beginPath(); ctx.arc(0, -46 * u, 52 * u * pulse, 0, Math.PI * 2);
    ctx.fill(); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.65)';
    ctx.beginPath(); ctx.arc(0, -46 * u, 46 * u * pulse, Math.PI * 1.15, Math.PI * 1.55); ctx.stroke();
  }
  ctx.restore();

  // Name tag for rivals.
  if (opts.nameTag && w > 54) {
    const label = racer.name;
    ctx.font = `900 ${clamp(w * 0.13, 12, 21)}px ${FONT}`;
    const tw = ctx.measureText(label).width + 18;
    pill(ctx, x - tw / 2, y - w * 1.16, tw, clamp(w * 0.2, 19, 30), 'rgba(24,16,64,0.66)');
    bigText(ctx, label, x, y - w * 1.16 + clamp(w * 0.1, 10, 15), clamp(w * 0.13, 12, 21), '#ffffff');
  }
}

function shade(hex, amt) {
  const n = parseInt(hex.slice(1), 16);
  const r = clamp((n >> 16) + amt, 0, 255);
  const g = clamp(((n >> 8) & 0xff) + amt, 0, 255);
  const b = clamp((n & 0xff) + amt, 0, 255);
  return `rgb(${r},${g},${b})`;
}

// ---------------------------------------------------------------- objects

function drawItemBox(ctx, x, y, w, time, bob) {
  const s = w * 0.5;
  const cy = y - s * 0.9 + Math.sin(time * 3.2 + bob) * s * 0.12;
  const glow = ctx.createRadialGradient(x, cy, 2, x, cy, s * 1.5);
  glow.addColorStop(0, 'rgba(120,240,255,0.75)');
  glow.addColorStop(1, 'rgba(120,240,255,0)');
  ctx.fillStyle = glow;
  ctx.beginPath(); ctx.arc(x, cy, s * 1.5, 0, Math.PI * 2); ctx.fill();
  ctx.save();
  ctx.translate(x, cy);
  ctx.rotate(Math.sin(time * 2.4 + bob) * 0.16);
  const grad = ctx.createLinearGradient(-s / 2, -s / 2, s / 2, s / 2);
  grad.addColorStop(0, '#37e0ff');
  grad.addColorStop(0.55, '#7c5cff');
  grad.addColorStop(1, '#ff5d9e');
  roundRect(ctx, -s / 2, -s / 2, s, s, s * 0.22);
  ctx.fillStyle = grad; ctx.fill();
  ctx.lineWidth = Math.max(2, s * 0.07);
  ctx.strokeStyle = '#ffffff'; ctx.stroke();
  bigText(ctx, '?', 0, s * 0.03, s * 0.72, '#ffffff');
  ctx.restore();
  // Sparkles.
  ctx.fillStyle = '#fff6bf';
  for (let i = 0; i < 4; i++) {
    const a = time * 2.6 + bob + i * Math.PI / 2;
    const sx = x + Math.cos(a) * s * 0.85;
    const sy = cy + Math.sin(a) * s * 0.6;
    ctx.beginPath(); ctx.arc(sx, sy, Math.max(1.6, s * 0.055), 0, Math.PI * 2); ctx.fill();
  }
}

function drawSlick(ctx, x, y, w) {
  ctx.fillStyle = 'rgba(18,14,44,0.88)';
  ctx.beginPath(); ctx.ellipse(x, y - w * 0.04, w * 0.52, w * 0.13, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(140,220,255,0.7)';
  ctx.lineWidth = Math.max(1.4, w * 0.03);
  ctx.beginPath(); ctx.ellipse(x - w * 0.14, y - w * 0.07, w * 0.24, w * 0.05, -0.2, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = '#ffb84d';
  ctx.beginPath(); ctx.ellipse(x + w * 0.3, y - w * 0.12, w * 0.07, w * 0.1, 0.4, 0, Math.PI * 2); ctx.fill();
}

function drawArch(ctx, state) {
  // The finish arch stands over the start line, once per lap.
  const lapBase = Math.floor(state.player.dist / state.track.length) * state.track.length;
  for (const dist of [lapBase, lapBase + state.track.length]) {
    const spot = locate(state, dist, 0);
    if (!spot || spot.delta < 60) continue;
    const { x, y, roadW } = spot;
    const pillarH = roadW * 1.05;
    const top = y - pillarH;
    withClip(ctx, spot.clip, () => {
      for (const side of [-1, 1]) {
        const px = x + side * roadW * 1.08;
        ctx.fillStyle = '#3d2a72';
        ctx.fillRect(px - roadW * 0.055, top, roadW * 0.11, pillarH);
        ctx.fillStyle = '#ff5d73';
        for (let i = 0; i < 5; i++) ctx.fillRect(px - roadW * 0.055, top + (pillarH / 5) * i, roadW * 0.11, pillarH / 11);
        ctx.fillStyle = '#ffe066';
        ctx.beginPath(); ctx.arc(px, top - roadW * 0.05, roadW * 0.075, 0, Math.PI * 2); ctx.fill();
      }
      // Banner.
      const bw = roadW * 2.3, bh = Math.max(16, roadW * 0.34);
      roundRect(ctx, x - bw / 2, top - bh * 0.4, bw, bh, bh * 0.24);
      const grad = ctx.createLinearGradient(x - bw / 2, 0, x + bw / 2, 0);
      grad.addColorStop(0, '#ff5d73'); grad.addColorStop(0.5, '#ff9f1a'); grad.addColorStop(1, '#ff5d73');
      ctx.fillStyle = grad; ctx.fill();
      ctx.lineWidth = Math.max(2, bh * 0.06);
      ctx.strokeStyle = '#ffffff'; ctx.stroke();
      if (bh > 26) bigText(ctx, '★ LANTERN BAY ★', x, top + bh * 0.12, bh * 0.52, '#ffffff');
      // Chequered strip and hanging lanterns.
      const sq = bw / 24;
      for (let i = 0; i < 24; i++) {
        ctx.fillStyle = i % 2 ? '#171233' : '#ffffff';
        ctx.fillRect(x - bw / 2 + i * sq, top + bh * 0.62, sq, bh * 0.2);
      }
      const colors = ['#ff5d73', '#ffb84d', '#ffe066', '#4dd8c2', '#7cc7ff'];
      for (let i = 0; i < 9; i++) {
        const lx = x - bw / 2 + (bw / 8) * i;
        const ly = top + bh * 0.95 + Math.sin(state.time * 3 + i) * bh * 0.04;
        ctx.fillStyle = colors[i % colors.length];
        ctx.beginPath(); ctx.ellipse(lx, ly, bh * 0.13, bh * 0.17, 0, 0, Math.PI * 2); ctx.fill();
      }
    });
    return;
  }
}

function drawWorldObjects(ctx, state) {
  const { track } = state;
  // Item boxes: find each row's nearest lap instance ahead.
  const lapBase = Math.floor(state.player.dist / track.length) * track.length;
  const boxes = [];
  for (const seg of track.segments) {
    if (!seg.boxes.length) continue;
    for (const add of [0, track.length]) {
      const dist = lapBase + seg.z1 + add;
      if (dist - state.player.dist < -400 || dist - state.player.dist > DRAW_DIST * SEG_LEN) continue;
      for (const box of seg.boxes) if (box.active) boxes.push({ dist, box });
    }
  }
  boxes.sort((a, b) => b.dist - a.dist);
  for (const { dist, box } of boxes) {
    const spot = locate(state, dist, box.x);
    if (!spot) continue;
    const w = spot.scale * 620 * (W / 2);
    if (w < 6) continue;
    withClip(ctx, spot.clip, () => drawItemBox(ctx, spot.x, spot.y, w, state.time, box.bob));
  }
  // Oil slicks.
  for (const slick of [...state.slicks].sort((a, b) => b.dist - a.dist)) {
    const spot = locate(state, slick.dist, slick.x);
    if (!spot) continue;
    const w = spot.scale * 700 * (W / 2);
    if (w < 6) continue;
    withClip(ctx, spot.clip, () => drawSlick(ctx, spot.x, spot.y, w));
  }
  drawArch(ctx, state);

  // Rival karts, far to near.
  const rivals = state.racers.filter((r) => !r.isPlayer)
    .map((r) => ({ r, spot: locate(state, r.dist, r.offset) }))
    .filter((e) => e.spot && e.spot.delta > -650)
    .sort((a, b) => b.spot.delta - a.spot.delta);
  for (const { r, spot } of rivals) {
    const w = spot.scale * 580 * (W / 2);
    if (w < 8) continue;
    withClip(ctx, spot.clip, () => drawKart(ctx, spot.x, spot.y, w, r, {
      time: state.time,
      boost: r.boost > 0,
      shield: r.shield > 0,
      inked: r.inked > 0,
      spinAngle: r.spin > 0 ? Math.sin((1.15 - r.spin) * 9) * 0.9 : 0,
      nameTag: true,
    }));
    // Target reticle when a firework is loaded.
    if (state.item === 'firework' && state.targetId === r.id && spot.delta > 0) {
      ctx.strokeStyle = '#ff4757';
      ctx.lineWidth = 3.5;
      const rw = w * 0.72, rh = w * 0.95, cx = spot.x, cy = spot.y - w * 0.45;
      for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
        ctx.beginPath();
        ctx.moveTo(cx + sx * rw, cy + sy * rh - sy * 16);
        ctx.lineTo(cx + sx * rw, cy + sy * rh);
        ctx.lineTo(cx + sx * rw - sx * 16, cy + sy * rh);
        ctx.stroke();
      }
      bigText(ctx, 'TARGET', cx + rw + 52, cy + rh + 18, 19, '#ff4757');
    }
  }

  // Firework in flight.
  if (state.projectile) {
    const p = state.projectile;
    const spot = locate(state, p.dist, p.x);
    if (spot) {
      const s = clamp(spot.scale * 900 * (W / 2), 10, 64);
      const cy = spot.y - s * 1.1;
      const glow = ctx.createRadialGradient(spot.x, cy, 2, spot.x, cy, s);
      glow.addColorStop(0, '#fff6bf');
      glow.addColorStop(0.5, '#ff9f1a');
      glow.addColorStop(1, 'rgba(255,71,87,0)');
      ctx.fillStyle = glow;
      ctx.beginPath(); ctx.arc(spot.x, cy, s, 0, Math.PI * 2); ctx.fill();
      bigText(ctx, '✦', spot.x, cy, s * 1.1, '#ffffff');
    }
  }
}

// ---------------------------------------------------------------- HUD

function drawMinimap(ctx, state) {
  const x = 24, y = 118, size = 158;
  roundRect(ctx, x, y, size, size, 18);
  ctx.fillStyle = 'rgba(24,16,64,0.62)';
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.stroke();
  const px = (fx) => x + 14 + fx * (size - 28);
  const py = (fy) => y + 22 + fy * (size - 36);
  ctx.lineJoin = 'round';
  ctx.strokeStyle = 'rgba(255,255,255,0.9)';
  ctx.lineWidth = 11;
  ctx.beginPath();
  for (let i = 0; i <= 60; i++) {
    const [fx, fy] = minimapPoint(i / 60);
    if (i === 0) ctx.moveTo(px(fx), py(fy)); else ctx.lineTo(px(fx), py(fy));
  }
  ctx.closePath(); ctx.stroke();
  ctx.strokeStyle = '#4a4370';
  ctx.lineWidth = 7;
  ctx.stroke();
  // Start tick.
  const [sx, sy] = minimapPoint(0);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(px(sx) - 2, py(sy) - 8, 4, 16);
  for (const r of state.racers) {
    const frac = (((r.dist % state.track.length) + state.track.length) % state.track.length) / state.track.length;
    const [fx, fy] = minimapPoint(frac);
    ctx.fillStyle = r.body;
    ctx.beginPath(); ctx.arc(px(fx), py(fy), r.isPlayer ? 7 : 5, 0, Math.PI * 2); ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = r.isPlayer ? '#ffffff' : 'rgba(20,10,50,0.7)';
    ctx.stroke();
  }
  bigText(ctx, 'LANTERN BAY', x + size / 2, y + 13, 13, '#ffe9a3');
}

function drawItemSlot(ctx, state) {
  const x = 26, y = H - 152, s = 126;
  roundRect(ctx, x, y, s, s, 20);
  ctx.fillStyle = 'rgba(24,16,64,0.72)';
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = state.item ? ITEMS[state.item].color : 'rgba(255,255,255,0.4)';
  ctx.stroke();
  if (state.roulette > 0) {
    const key = ITEM_KEYS[Math.floor(state.time * 14) % ITEM_KEYS.length];
    bigText(ctx, ITEMS[key].icon, x + s / 2, y + 52, 58, ITEMS[key].color);
    bigText(ctx, '···', x + s / 2, y + 100, 24, '#ffffff');
  } else if (state.item) {
    const item = ITEMS[state.item];
    const pulse = 1 + Math.sin(state.time * 5) * 0.05;
    bigText(ctx, item.icon, x + s / 2, y + 50, 60 * pulse, item.color);
    bigText(ctx, item.label, x + s / 2, y + 98, 21, '#ffffff');
  } else {
    bigText(ctx, '?', x + s / 2, y + 52, 54, 'rgba(255,255,255,0.4)');
    bigText(ctx, 'ITEM', x + s / 2, y + 98, 19, 'rgba(255,255,255,0.55)');
  }
  bigText(ctx, 'SPACE', x + s / 2, y + s + 14, 14, 'rgba(255,255,255,0.75)');
}

function drawSpeedo(ctx, state) {
  const cx = W - 118, cy = H - 96, r = 82;
  ctx.fillStyle = 'rgba(24,16,64,0.62)';
  ctx.beginPath(); ctx.arc(cx, cy, r + 12, 0, Math.PI * 2); ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.stroke();
  const frac = clamp(state.speed / state.maxSpeed, 0, 1.18);
  const a0 = Math.PI * 0.78, a1 = Math.PI * 2.22;
  ctx.lineWidth = 13;
  ctx.lineCap = 'round';
  ctx.strokeStyle = 'rgba(255,255,255,0.22)';
  ctx.beginPath(); ctx.arc(cx, cy, r - 12, a0, a1); ctx.stroke();
  const grad = ctx.createLinearGradient(cx - r, cy, cx + r, cy);
  grad.addColorStop(0, '#4dd8c2'); grad.addColorStop(0.6, '#ffd32a'); grad.addColorStop(1, '#ff4757');
  ctx.strokeStyle = grad;
  ctx.beginPath(); ctx.arc(cx, cy, r - 12, a0, a0 + (a1 - a0) * clamp(frac, 0, 1)); ctx.stroke();
  const kmh = Math.round((state.speed / state.maxSpeed) * 172);
  bigText(ctx, String(kmh), cx, cy - 6, 52, state.boost > 0 ? '#ffd32a' : '#ffffff');
  bigText(ctx, 'km/h', cx, cy + 30, 17, '#cfc6ff');
  if (state.boost > 0) bigText(ctx, 'BOOST!', cx, cy - 52, 20, '#ff9f1a');
}

function drawDriftMeter(ctx, state) {
  if (state.driftCharge <= 0.01 && !state.drifting) return;
  const w = 240, x = W / 2 - w / 2, y = 132;
  pill(ctx, x - 8, y - 16, w + 16, 34);
  roundRect(ctx, x, y - 7, w, 14, 7);
  ctx.fillStyle = 'rgba(255,255,255,0.22)';
  ctx.fill();
  const frac = clamp(state.driftCharge, 0, 1);
  roundRect(ctx, x, y - 7, Math.max(14, w * frac), 14, 7);
  ctx.fillStyle = frac >= 1 ? '#ff9f1a' : frac > 0.55 ? '#ffd32a' : '#37c8ff';
  ctx.fill();
  bigText(ctx, frac >= 1 ? 'DRIFT BOOST READY!' : 'DRIFT', W / 2, y + 34, 17,
    frac >= 1 ? '#ff9f1a' : '#bfe9ff');
}

function drawHUD(ctx, state) {
  // Lap, position, time.
  pill(ctx, 24, 22, 196, 58);
  bigText(ctx, `LAP ${Math.min(state.lap, TOTAL_LAPS)}/${TOTAL_LAPS}`, 122, 52, 34, '#ffffff');
  pill(ctx, 24, 88, 196, 26);
  bigText(ctx, state.bestLap ? `BEST ${fmtTime(state.bestLap)}` : 'BEST --:--.--', 122, 102, 16, '#ffe9a3');

  pill(ctx, W / 2 - 118, 18, 236, 76);
  const posColor = state.pos === 1 ? '#ffd32a' : state.pos <= 3 ? '#7dffcb' : '#ffffff';
  bigText(ctx, `POS ${state.pos}/8`, W / 2, 48, 44, posColor);
  bigText(ctx, ordinal(state.pos) + (state.pos === 1 ? ' — LEADING!' : ''), W / 2, 80, 17, '#cfc6ff');

  pill(ctx, W - 244, 22, 220, 58);
  bigText(ctx, fmtTime(state.raceTime), W - 134, 52, 34, '#ffffff');
  if (state.lastLap) {
    pill(ctx, W - 244, 88, 220, 26);
    bigText(ctx, `LAST LAP ${fmtTime(state.lastLap)}`, W - 134, 102, 16, '#bfe9ff');
  }

  drawMinimap(ctx, state);
  if (state.phase !== 'finished') {
    drawItemSlot(ctx, state);
    drawSpeedo(ctx, state);
  }
  drawDriftMeter(ctx, state);

  // Rival list, right edge (the finish panel replaces it).
  if (state.phase === 'finished') return;
  const ranked = state.ranked;
  const lx = W - 196, ly = 196;
  roundRect(ctx, lx, ly, 172, 8 * 27 + 16, 14);
  ctx.fillStyle = 'rgba(24,16,64,0.55)';
  ctx.fill();
  ranked.forEach((r, i) => {
    const ry = ly + 22 + i * 27;
    ctx.fillStyle = r.body;
    ctx.beginPath(); ctx.arc(lx + 20, ry, 8, 0, Math.PI * 2); ctx.fill();
    ctx.lineWidth = 2; ctx.strokeStyle = '#ffffff'; ctx.stroke();
    bigText(ctx, `${i + 1}. ${r.name}`, lx + 38, ry, 17, r.isPlayer ? '#ffd32a' : '#ffffff', 'left');
    if (r.finishedAt !== null) bigText(ctx, '✓', lx + 152, ry, 17, '#7dffcb');
  });
}

function drawPopup(ctx, state) {
  if (!state.popup || state.popup.t <= 0) return;
  const p = state.popup;
  const age = 1 - p.t / p.dur;
  const scale = age < 0.18 ? 0.6 + (age / 0.18) * 0.5 : 1.1 - Math.min(0.1, (age - 0.18) * 0.2);
  ctx.save();
  ctx.globalAlpha = clamp(p.t / 0.35, 0, 1);
  const cx = state.phase === 'finished' ? 420 : W / 2;
  const cy = state.phase === 'finished' ? H * 0.40 : H * 0.30;
  bigText(ctx, p.text, cx, cy, 64 * scale, p.color);
  if (p.sub) bigText(ctx, p.sub, cx, cy + 52, 24, '#ffffff');
  ctx.restore();
}

function drawCountdown(ctx, state) {
  if (state.phase !== 'countdown') return;
  const n = Math.ceil(state.countdown);
  const frac = state.countdown - Math.floor(state.countdown);
  ctx.save();
  ctx.fillStyle = 'rgba(20,10,50,0.25)';
  ctx.fillRect(0, 0, W, H);
  // Start lights.
  for (let i = 0; i < 3; i++) {
    const lit = state.countdown <= 3 - i;
    ctx.fillStyle = 'rgba(24,16,64,0.85)';
    ctx.beginPath(); ctx.arc(W / 2 - 84 + i * 84, 206, 32, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = lit ? '#ff4757' : 'rgba(255,255,255,0.25)';
    ctx.beginPath(); ctx.arc(W / 2 - 84 + i * 84, 206, 24, 0, Math.PI * 2); ctx.fill();
  }
  bigText(ctx, String(clamp(n, 1, 3)), W / 2, H * 0.44, 150 * (1.15 - frac * 0.15), '#ffffff');
  bigText(ctx, 'GET READY…', W / 2, H * 0.44 + 104, 30, '#ffe9a3');
  ctx.restore();
}

function drawTitle(ctx, state) {
  ctx.fillStyle = 'rgba(20,10,52,0.38)';
  ctx.fillRect(0, 0, W, H);
  const pw = 860, px = W / 2 - pw / 2, py = 54;
  roundRect(ctx, px, py, pw, 322, 28);
  const grad = ctx.createLinearGradient(0, py, 0, py + 322);
  grad.addColorStop(0, 'rgba(43,27,105,0.92)');
  grad.addColorStop(1, 'rgba(90,32,92,0.92)');
  ctx.fillStyle = grad;
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = 'rgba(255,217,138,0.8)';
  ctx.stroke();
  bigText(ctx, '🏮 LANTERN BAY 🏮', W / 2, py + 58, 58, '#ffd98a');
  bigText(ctx, 'KART GRAND PRIX', W / 2, py + 122, 64, '#ffffff');
  bigText(ctx, '8 karts · 3 laps · drift boosts · item boxes · one sunset', W / 2, py + 172, 23, '#cfc6ff');
  const lines = [
    'WASD / arrows — drive        SHIFT — drift for boost',
    'SPACE — use item        Mouse — hold & steer, click item',
  ];
  lines.forEach((line, i) => bigText(ctx, line, W / 2, py + 212 + i * 32, 21, '#ffffff'));
  const pulse = 0.75 + Math.sin(state.time * 4) * 0.25;
  ctx.save();
  ctx.globalAlpha = pulse;
  bigText(ctx, '▶  PRESS ENTER OR CLICK TO RACE  ◀', W / 2, py + 292, 27, '#7dffcb');
  ctx.restore();
}

function drawFinish(ctx, state) {
  if (state.phase !== 'finished') return;
  const pw = 470, px = W - pw - 36, py = 150;
  roundRect(ctx, px, py, pw, 448, 24);
  ctx.fillStyle = 'rgba(24,16,64,0.88)';
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = '#ffd32a';
  ctx.stroke();
  bigText(ctx, '🏁 FINISH!', px + pw / 2, py + 46, 46, '#ffd32a');
  bigText(ctx, `You crossed the line ${ordinal(state.pos)}`, px + pw / 2, py + 92, 24, '#ffffff');
  state.ranked.forEach((r, i) => {
    const ry = py + 140 + i * 34;
    if (r.isPlayer) {
      roundRect(ctx, px + 16, ry - 16, pw - 32, 32, 10);
      ctx.fillStyle = 'rgba(255,211,42,0.22)';
      ctx.fill();
    }
    ctx.fillStyle = r.body;
    ctx.beginPath(); ctx.arc(px + 44, ry, 10, 0, Math.PI * 2); ctx.fill();
    ctx.lineWidth = 2; ctx.strokeStyle = '#ffffff'; ctx.stroke();
    bigText(ctx, `${i + 1}. ${r.name}`, px + 66, ry, 22, r.isPlayer ? '#ffd32a' : '#ffffff', 'left');
    const label = r.finishedAt !== null ? fmtTime(r.finishedAt)
      : '+' + Math.max(0, (state.finishDist - r.dist) / Math.max(1, r.speed)).toFixed(1) + 's';
    bigText(ctx, label, px + pw - 30, ry, 21, '#cfc6ff', 'right');
  });
  const pulse = 0.75 + Math.sin(state.time * 4) * 0.25;
  ctx.save();
  ctx.globalAlpha = pulse;
  bigText(ctx, 'ENTER — race again', px + pw / 2, py + 420, 22, '#7dffcb');
  ctx.restore();
}

function drawParticles(ctx, state) {
  for (const p of state.particles) {
    ctx.save();
    ctx.globalAlpha = clamp(p.life / p.maxLife, 0, 1);
    ctx.fillStyle = p.color;
    if (p.kind === 'confetti') {
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2);
    } else if (p.kind === 'smoke') {
      ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2); ctx.fill();
    } else {
      ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }
  // Boost speed lines at the screen edges.
  if (state.boost > 0 && state.phase === 'racing') {
    ctx.strokeStyle = 'rgba(255,255,255,0.28)';
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    for (let i = 0; i < 10; i++) {
      const side = i % 2 ? 1 : -1;
      const y = ((i * 173 + state.time * 900) % H);
      const x = side < 0 ? 18 + (i * 23) % 60 : W - 18 - (i * 29) % 60;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x - side * 14, y + 34);
      ctx.stroke();
    }
  }
}

// ---------------------------------------------------------------- main draw

export function drawScene(ctx, state) {
  ctx.save();
  if (state.shake > 0) {
    const s = state.shake * 9;
    ctx.translate((Math.random() - 0.5) * s, (Math.random() - 0.5) * s);
  }
  drawSky(ctx, state);
  const drawn = drawRoad(ctx, state);
  drawProps(ctx, state, drawn);
  drawWorldObjects(ctx, state);

  // The player's kart, big at the bottom of the screen.
  const bounce = state.phase === 'racing' && Math.abs(state.playerX) > 1
    ? Math.sin(state.time * 46) * 4 : Math.sin(state.time * 9) * 1.4 * (state.speed / state.maxSpeed);
  const kartW = 330;
  const kartX = W / 2 + state.steerVis * 26;
  const kartY = H - 26 + bounce;
  drawKart(ctx, kartX, kartY, kartW, state.player, {
    time: state.time,
    steer: state.steerVis,
    boost: state.boost > 0,
    shield: state.player.shield > 0,
    inked: state.player.inked > 0,
    spinAngle: state.player.spin > 0 ? Math.sin((1.15 - state.player.spin) * 9) * 0.85 : 0,
  });
  state.playerScreen = { x: kartX, y: kartY, w: kartW };

  drawParticles(ctx, state);
  ctx.restore();

  if (state.phase !== 'title') drawHUD(ctx, state);
  drawPopup(ctx, state);
  drawCountdown(ctx, state);
  if (state.phase === 'title') drawTitle(ctx, state);
  drawFinish(ctx, state);
  if (state.paused) {
    ctx.fillStyle = 'rgba(20,10,50,0.55)';
    ctx.fillRect(0, 0, W, H);
    bigText(ctx, 'PAUSED', W / 2, H / 2 - 24, 64, '#ffffff');
    bigText(ctx, 'P to resume · R to restart · M mute', W / 2, H / 2 + 34, 24, '#cfc6ff');
  }
  if (state.muted) bigText(ctx, '🔇', W - 40, H - 24, 24, '#ffffff');
}
