// Lantern Bay Kart Grand Prix — race state, driving, rival AI and items.
// Eight karts, three laps of a sunset harbour circuit. Drift to charge a
// boost, grab item boxes, and cross the chequered line first.

import { buildTrack, SEG_LEN, PLAYER_Z, TOTAL_LAPS, seededRandom } from './track.js';
import { makeRacers, placeOnGrid, rankRacers, drawItem, ordinal } from './karts.js';
import { createInput } from './input.js';
import { createAudio } from './audio.js';
import { drawScene } from './render.js';

const MAX_SPEED = 10200;
const BOOST_SPEED = 13900;
const OFFROAD_SPEED = 4300;
const ACCEL = 3600;
const BRAKE = 7600;
const COAST = 1500;

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const audio = createAudio();
const rand = seededRandom((Date.now() % 100000) + 7);

const state = {
  phase: 'title',           // title | countdown | racing | finished
  paused: false,
  muted: false,
  frozen: false,
  time: 0,
  track: buildTrack(),
  racers: makeRacers(),
  player: null,
  ranked: [],
  position: 0,              // camera distance along the track
  playerX: 0,
  playerY: 0,
  speed: 0,
  maxSpeed: MAX_SPEED,
  steerVis: 0,
  drifting: false,
  driftCharge: 0,
  boost: 0,
  item: null,
  roulette: 0,
  targetId: null,
  projectile: null,
  slicks: [],
  particles: [],
  popup: null,
  countdown: 0,
  lastCount: 99,
  raceTime: 0,
  lap: 1,
  prevLap: 1,
  lapStart: 0,
  lastLap: null,
  bestLap: null,
  pos: 5,
  skyOffset: 0,
  hillOffset: 0,
  shake: 0,
  slickCooldown: 9,
  bumpCooldown: 0,
  finishDist: 0,
  playerScreen: { x: 640, y: 694, w: 330 },
  drawnSegments: [],
};
state.player = state.racers[0];
state.finishDist = state.track.length * TOTAL_LAPS;

function fmtTime(t) {
  const m = Math.floor(t / 60);
  return m + ':' + (t - m * 60).toFixed(2).padStart(5, '0');
}

function setPopup(text, color = '#ffffff', sub = null, dur = 1.7) {
  state.popup = { text, color, sub, t: dur, dur };
}

function resetRace() {
  placeOnGrid(state.racers);
  for (const r of state.racers) {
    r.spin = 0; r.shield = 0; r.boost = 0; r.inked = 0;
    r.finishedAt = null; r.laneTimer = rand() * 2; r.bumpCooldown = 0;
  }
  for (const seg of state.track.segments) {
    for (const box of seg.boxes) { box.active = true; box.respawn = 0; }
  }
  state.playerX = state.player.offset;
  state.position = state.player.dist - PLAYER_Z;
  state.speed = 0;
  state.boost = 0;
  state.drifting = false;
  state.driftCharge = 0;
  state.item = null;
  state.roulette = 0;
  state.projectile = null;
  state.slicks = [];
  state.particles = [];
  state.popup = null;
  state.raceTime = 0;
  state.lap = 1;
  state.prevLap = 1;
  state.lapStart = 0;
  state.crossedStart = false;
  state.lastLap = null;
  state.bestLap = null;
  state.slickCooldown = 9;
  updateRanking();
}

function startCountdown() {
  resetRace();
  state.phase = 'countdown';
  state.countdown = 2.7;
  state.lastCount = 99;
  state.paused = false;
}

function updateRanking() {
  state.ranked = rankRacers(state.racers);
  state.pos = state.ranked.indexOf(state.player) + 1;
}

function spawnParticles(kind, count, opts = {}) {
  const colors = opts.colors || ['#ffffff'];
  for (let i = 0; i < count; i++) {
    state.particles.push({
      kind,
      x: (opts.x ?? 640) + (rand() - 0.5) * (opts.spreadX ?? 60),
      y: (opts.y ?? 360) + (rand() - 0.5) * (opts.spreadY ?? 30),
      vx: (rand() - 0.5) * (opts.vx ?? 160),
      vy: (opts.vy ?? -60) + (rand() - 0.5) * 120,
      size: (opts.size ?? 6) * (0.6 + rand() * 0.9),
      color: colors[Math.floor(rand() * colors.length)],
      life: 0, maxLife: 0,
      rot: rand() * Math.PI,
      vr: (rand() - 0.5) * 9,
    });
    const p = state.particles[state.particles.length - 1];
    p.maxLife = p.life = (opts.life ?? 0.8) * (0.6 + rand() * 0.8);
  }
}

function updateParticles(dt) {
  for (const p of state.particles) {
    p.life -= dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.rot += p.vr * dt;
    if (p.kind === 'confetti') { p.vy += 260 * dt; p.vx *= 0.99; }
    if (p.kind === 'smoke') { p.size += 26 * dt; p.vy -= 30 * dt; }
  }
  state.particles = state.particles.filter((p) => p.life > 0);
}

// ---------------------------------------------------------------- items

function nearestRivalAhead(maxGap) {
  let best = null;
  for (const r of state.racers) {
    if (r.isPlayer || r.finishedAt !== null) continue;
    const gap = r.dist - state.player.dist;
    if (gap > 200 && gap < maxGap && (!best || gap < best.dist - state.player.dist)) best = r;
  }
  return best;
}

function useItem() {
  if (state.phase !== 'racing' || !state.item || state.roulette > 0 || state.player.spin > 0) return;
  const item = state.item;
  state.item = null;
  if (item === 'turbo') {
    state.boost = Math.max(state.boost, 2.4);
    setPopup('TURBO!', '#ff9f1a', 'Lantern-fire speed');
    audio.boost();
  } else if (item === 'shield') {
    state.player.shield = 9;
    setPopup('SHIELD UP', '#4dd8c2', 'One hit will bounce off');
    audio.shield();
  } else if (item === 'firework') {
    const target = nearestRivalAhead(16000);
    if (target) {
      state.projectile = { dist: state.player.dist + 500, x: state.playerX, targetId: target.id };
      setPopup('FIREWORK!', '#ff5d73', `Homing in on ${target.name}`);
    } else {
      state.boost = Math.max(state.boost, 1.4);
      setPopup('FIREWORK!', '#ff5d73', 'No target — boost instead');
    }
    audio.firework();
  } else if (item === 'ink') {
    let hit = 0;
    for (const r of state.racers) {
      if (r.isPlayer) continue;
      const gap = r.dist - state.player.dist;
      if (gap > 0 && gap < 15000 && r.finishedAt === null) { r.inked = 3.6; hit++; }
    }
    setPopup('INK SPLASH!', '#8fa2ff', hit ? `${hit} rival${hit > 1 ? 's' : ''} blinded` : 'Nobody ahead to splash');
    audio.pop();
  }
}

function checkItemBoxes(dt) {
  const lapBase = Math.floor(state.player.dist / state.track.length) * state.track.length;
  for (const seg of state.track.segments) {
    for (const box of seg.boxes) {
      if (!box.active) {
        box.respawn -= dt;
        if (box.respawn <= 0) box.active = true;
        continue;
      }
      if (state.item || state.roulette > 0 || state.phase !== 'racing') continue;
      for (const add of [0, state.track.length]) {
        const dist = lapBase + seg.z1 + add;
        if (Math.abs(dist - state.player.dist) < 300 && Math.abs(state.playerX - box.x) < 0.36) {
          box.active = false;
          box.respawn = 9;
          state.roulette = 0.9;
          audio.pickup();
          spawnParticles('spark', 16, {
            x: state.playerScreen.x, y: state.playerScreen.y - 190,
            colors: ['#37e0ff', '#ff5d9e', '#ffe066', '#ffffff'], life: 0.7, size: 5,
          });
        }
      }
    }
  }
  if (state.roulette > 0) {
    state.roulette -= dt;
    if (state.roulette <= 0) {
      state.item = drawItem(state.pos, rand);
      audio.pickup();
    }
  }
}

// ---------------------------------------------------------------- driving

function updatePlayer(dt, input) {
  const player = state.player;
  const seg = state.track.segmentAt(state.player.dist);
  const speedFrac = state.speed / MAX_SPEED;
  state.boost = Math.max(0, state.boost - dt);
  player.shield = Math.max(0, player.shield - dt);
  player.inked = Math.max(0, player.inked - dt);
  state.bumpCooldown = Math.max(0, state.bumpCooldown - dt);

  const wasDrifting = state.drifting;
  state.drifting = input.drift && Math.abs(input.steer) > 0.1
    && state.speed > MAX_SPEED * 0.42 && player.spin <= 0 && state.phase === 'racing';
  if (state.drifting) {
    state.driftCharge = Math.min(1, state.driftCharge + dt / 1.35);
    if (rand() < 0.75) {
      spawnParticles('smoke', 2, {
        x: state.playerScreen.x + (rand() < 0.5 ? -130 : 130),
        y: state.playerScreen.y - 8, spreadX: 30, spreadY: 8,
        vx: 60, vy: -24, size: 13, life: 0.55,
        colors: ['rgba(240,240,255,0.85)'],
      });
    }
  } else if (wasDrifting) {
    if (state.driftCharge >= 0.35) {
      state.boost = Math.max(state.boost, 0.55 + state.driftCharge * 1.5);
      setPopup(state.driftCharge >= 0.98 ? 'MAX DRIFT BOOST!' : 'DRIFT BOOST!',
        state.driftCharge >= 0.98 ? '#ff9f1a' : '#37c8ff', null, 1.15);
      audio.boost();
    }
    state.driftCharge = 0;
  }

  // Steering: sharper while drifting, calmer at a crawl.
  const steerRate = (1.15 + speedFrac * 1.35) * (state.drifting ? 1.4 : 1);
  if (player.spin <= 0 && state.phase === 'racing') {
    state.playerX += input.steer * steerRate * dt;
    // The bend itself throws the kart wide; counter-steer to hold the line.
    state.playerX -= seg.curve * speedFrac * speedFrac * 0.30 * dt;
  }
  state.playerX = Math.max(-2.35, Math.min(2.35, state.playerX));
  state.steerVis += ((player.spin > 0 ? 0 : input.steer) - state.steerVis) * Math.min(1, dt * 9);
  player.offset = state.playerX;

  // Speed.
  const offroad = Math.abs(state.playerX) > 1.02;
  let limit = state.boost > 0 ? BOOST_SPEED : MAX_SPEED;
  if (offroad && state.boost <= 0) limit = OFFROAD_SPEED;
  if (player.spin > 0) {
    player.spin -= dt;
    state.speed = Math.max(1500, state.speed - 5200 * dt);
  } else if (state.phase === 'finished') {
    state.speed += (5200 - state.speed) * Math.min(1, dt * 0.7);
    state.playerX += (0 - state.playerX) * Math.min(1, dt * 0.8);
  } else if (input.throttle) {
    if (state.speed < limit) {
      state.speed = Math.min(limit, state.speed + ACCEL * (state.boost > 0 ? 1.7 : 1) * dt);
    }
  } else if (input.brake) {
    state.speed -= BRAKE * dt;
  } else {
    state.speed -= COAST * dt;
  }
  if (state.speed > limit) state.speed = Math.max(limit, state.speed - 3800 * dt);
  state.speed = Math.max(0, state.speed);
  if (offroad && state.speed > 1200) state.shake = Math.max(state.shake, 0.32);
  if (state.boost > 0 && rand() < 0.6) {
    spawnParticles('spark', 2, {
      x: state.playerScreen.x + (rand() < 0.5 ? -56 : 56),
      y: state.playerScreen.y - 30, spreadX: 16, spreadY: 10,
      vx: 40, vy: 190, size: 6, life: 0.4,
      colors: ['#ffd32a', '#ff9f1a', '#ff4757'],
    });
  }

  const travelled = state.speed * dt;
  state.position += travelled;
  player.dist = state.position + PLAYER_Z;
  state.skyOffset += seg.curve * speedFrac * dt * 26;
  state.hillOffset += seg.curve * speedFrac * dt * 13;

  // Rival bumps: a nudge, a spark, a little speed traded.
  for (const r of state.racers) {
    if (r.isPlayer) continue;
    const gap = r.dist - player.dist;
    if (Math.abs(gap) < 300 && Math.abs(r.offset - state.playerX) < 0.34 && state.bumpCooldown <= 0) {
      state.bumpCooldown = 0.55;
      state.shake = Math.max(state.shake, 0.65);
      state.playerX += state.playerX < r.offset ? -0.16 : 0.16;
      r.lane += r.offset < state.playerX ? -0.3 : 0.3;
      if (gap > 0) state.speed = Math.min(state.speed, r.speed + 900);
      audio.bump();
      spawnParticles('spark', 10, {
        x: state.playerScreen.x, y: state.playerScreen.y - 120,
        colors: ['#ffe066', '#ffffff'], life: 0.45, size: 5,
      });
    }
  }

  // Oil slicks dropped by rivals.
  for (const slick of state.slicks) {
    if (Math.abs(slick.dist - player.dist) < 260 && Math.abs(slick.x - state.playerX) < 0.32
        && player.spin <= 0 && state.phase === 'racing') {
      slick.dist = -1e9;
      if (player.shield > 0) {
        player.shield = 0;
        setPopup('SHIELD BLOCKED IT!', '#4dd8c2', 'The oil slick fizzles out');
        audio.shield();
      } else {
        player.spin = 1.15;
        state.shake = Math.max(state.shake, 0.8);
        setPopup('OIL SLICK!', '#ff5d73', 'You spin — hold on!');
        audio.spin();
      }
    }
  }
  state.slicks = state.slicks.filter((s) => s.dist > player.dist - 4000);
}

// ---------------------------------------------------------------- rivals

function updateRivals(dt) {
  const player = state.player;
  state.slickCooldown -= dt;
  for (const r of state.racers) {
    if (r.isPlayer) continue;
    r.shield = Math.max(0, r.shield - dt);
    r.boost = Math.max(0, r.boost - dt);
    r.inked = Math.max(0, r.inked - dt);
    if (r.spin > 0) r.spin -= dt;

    const seg = state.track.segmentAt(r.dist + 900);
    const gap = r.dist - player.dist;
    // Gentle rubber-banding keeps the pack honest but beatable.
    let target = MAX_SPEED * r.skill * (1 - Math.max(-0.055, Math.min(0.045, gap / 90000)));
    if (Math.abs(seg.curve) > 3.4) target *= 0.88 + r.skill * 0.05;
    else if (Math.abs(seg.curve) > 2.2) target *= 0.95;
    if (r.inked > 0) target *= 0.68;
    if (r.spin > 0) target = 1600;
    if (r.finishedAt !== null) target = Math.min(target, 5600);
    // A rival far behind sometimes finds a turbo of their own.
    if (r.boost <= 0 && gap < -9000 && rand() < dt * 0.12) r.boost = 1.6;
    if (r.boost > 0) target *= 1.17;

    const rate = r.speed < target ? 3200 : 5200;
    r.speed += Math.max(-rate * dt, Math.min(rate * dt, target - r.speed));

    // Lane wandering, with an eye out for slicks and neighbours.
    r.laneTimer -= dt;
    if (r.laneTimer <= 0) {
      r.laneTimer = 1.4 + rand() * 2.6;
      r.lane = (rand() * 2 - 1) * 0.68;
    }
    for (const slick of state.slicks) {
      const ahead = slick.dist - r.dist;
      if (ahead > 0 && ahead < 1700 && Math.abs(slick.x - r.offset) < 0.4) {
        r.lane = slick.x > 0 ? -0.62 : 0.62;
      }
    }
    for (const other of state.racers) {
      if (other === r) continue;
      const ahead = other.dist - r.dist;
      if (ahead > 0 && ahead < 620 && Math.abs(other.offset - r.offset) < 0.4) {
        r.lane = other.offset > 0 ? -0.66 : 0.66;
        if (r.speed > other.speed + 1400) r.speed = other.speed + 1400;
      }
    }
    const wobble = r.inked > 0 ? Math.sin(state.time * 7 + r.id * 2) * 0.35 : 0;
    r.offset += Math.max(-0.6 * dt, Math.min(0.6 * dt, (r.lane + wobble - r.offset) * dt * 1.6));
    r.offset = Math.max(-0.92, Math.min(0.92, r.offset));
    r.dist += r.speed * dt;

    if (r.finishedAt === null && r.dist >= state.finishDist && state.phase === 'racing') {
      r.finishedAt = state.raceTime;
    }
    // A rival ahead occasionally leaves a slick for the player.
    if (state.phase === 'racing' && state.slickCooldown <= 0
        && gap > 1600 && gap < 7000 && state.raceTime > 7 && rand() < dt * 0.5) {
      state.slickCooldown = 8 + rand() * 6;
      state.slicks.push({ dist: r.dist - 620, x: r.offset });
    }
  }
}

function updateProjectile(dt) {
  const p = state.projectile;
  if (!p) return;
  const target = state.racers[p.targetId];
  p.dist += (state.speed + 5600) * dt;
  p.x += Math.max(-2.2 * dt, Math.min(2.2 * dt, (target.offset - p.x) * dt * 3));
  if (rand() < 0.9) {
    spawnParticles('spark', 1, {
      x: 640 + (p.x - state.playerX) * 260, y: 330, spreadX: 24, spreadY: 24,
      vx: 60, vy: 60, size: 6, life: 0.5, colors: ['#ffd32a', '#ff9f1a', '#ff5d73'],
    });
  }
  if (p.dist >= target.dist - 120) {
    state.projectile = null;
    if (target.shield > 0) {
      target.shield = 0;
      setPopup(`${target.name} BLOCKED IT!`, '#4dd8c2');
    } else {
      target.spin = 1.15;
      target.speed *= 0.45;
      setPopup(`DIRECT HIT ON ${target.name}!`, '#ffd32a', 'They spin — go, go, go!');
    }
    audio.pop();
    spawnParticles('spark', 26, {
      x: 640 + (target.offset - state.playerX) * 260, y: 320, spreadX: 90, spreadY: 60,
      vx: 320, vy: -40, size: 7, life: 0.8,
      colors: ['#ffd32a', '#ff9f1a', '#ff4757', '#ffffff'],
    });
  } else if (p.dist - state.player.dist > 22000) {
    state.projectile = null;
  }
}

// ---------------------------------------------------------------- race flow

function updateRace(dt) {
  state.raceTime += dt;
  // The lap clock starts when the kart first crosses the start line.
  if (!state.crossedStart && state.player.dist >= 0) {
    state.crossedStart = true;
    state.lapStart = state.raceTime;
  }
  const lapNow = Math.max(1, Math.floor(state.player.dist / state.track.length) + 1);
  if (lapNow > state.prevLap && lapNow >= 2) {
    const lapTime = state.raceTime - state.lapStart;
    state.lapStart = state.raceTime;
    state.lastLap = lapTime;
    if (!state.bestLap || lapTime < state.bestLap) state.bestLap = lapTime;
    if (lapNow === TOTAL_LAPS) {
      setPopup('FINAL LAP!', '#ffd32a', `Lap ${fmtTime(lapTime)} — bring it home`);
      audio.lap(true);
    } else if (lapNow < TOTAL_LAPS) {
      setPopup(`LAP ${lapNow}`, '#ffffff', `Lap time ${fmtTime(lapTime)}`);
      audio.lap(false);
    }
  }
  state.prevLap = lapNow;
  state.lap = Math.min(lapNow, TOTAL_LAPS);

  if (state.player.dist >= state.finishDist && state.phase === 'racing') {
    state.phase = 'finished';
    state.player.finishedAt = state.raceTime;
    updateRanking();
    setPopup(state.pos === 1 ? 'YOU WIN! 🏆' : `FINISH — ${ordinal(state.pos)}`,
      state.pos === 1 ? '#ffd32a' : '#ffffff',
      state.pos <= 3 ? 'On the podium at Lantern Bay!' : 'The bay applauds anyway', 3.2);
    audio.fanfare();
    spawnParticles('confetti', 150, {
      x: 640, y: 90, spreadX: 1100, spreadY: 120, vx: 120, vy: 130,
      size: 13, life: 2.8,
      colors: ['#ff5d73', '#ffd32a', '#4dd8c2', '#7cc7ff', '#ff9f1a', '#ffffff'],
    });
  }
}

// ---------------------------------------------------------------- demo shots
// Deterministic scenes for the entry screenshots (?shot=cover|grid|item|finish).

function applyShot(name) {
  resetRace();
  state.frozen = true;
  state.time = 12.4;
  const len = state.track.length;
  const place = (racer, dist, offset, speed) => {
    racer.dist = dist; racer.offset = offset; racer.lane = offset; racer.speed = speed;
  };
  if (name === 'grid') {
    state.phase = 'countdown';
    state.countdown = 2.35;
    state.raceTime = 0;
    state.player.offset = 0;   // centred between the two grid columns
  } else if (name === 'cover') {
    state.phase = 'racing';
    const d = len + len * 0.265;
    place(state.player, d, 0.18, 9850);
    place(state.racers[3], d + 2350, 0.55, 9600);    // NOVA ahead
    place(state.racers[1], d + 1180, -0.45, 9450);   // MISO ahead, left
    place(state.racers[5], d - 430, -0.66, 9700);    // SUKI alongside
    place(state.racers[2], d - 1750, 0.3, 9300);
    place(state.racers[6], d - 2900, -0.2, 9150);
    place(state.racers[4], d - 4300, 0.55, 9000);
    place(state.racers[7], d - 5800, -0.5, 8900);
    state.speed = 9850;
    state.boost = 1.2;
    state.item = 'turbo';
    state.steerVis = 0.55;
    state.driftCharge = 0.72;
    state.drifting = true;
    state.raceTime = 16.42;
    state.lap = 2; state.prevLap = 2;
    state.lastLap = 12.84; state.bestLap = 12.84;
    setPopup('DRIFT BOOST!', '#37c8ff', null, 1.15);
    state.popup.t = 0.95;
    spawnParticles('smoke', 14, {
      x: 500, y: 686, spreadX: 90, spreadY: 12, vx: 40, vy: -20, size: 17, life: 0.6,
      colors: ['rgba(240,240,255,0.9)'],
    });
    spawnParticles('smoke', 10, {
      x: 790, y: 686, spreadX: 80, spreadY: 12, vx: 40, vy: -20, size: 15, life: 0.6,
      colors: ['rgba(240,240,255,0.9)'],
    });
  } else if (name === 'item') {
    state.phase = 'racing';
    const d = len + len * 0.505;
    place(state.player, d, -0.12, 9250);
    place(state.racers[2], d + 2650, 0.46, 9400);    // PICO, the target
    place(state.racers[3], d + 4600, -0.45, 9550);
    place(state.racers[1], d + 6900, 0.15, 9500);
    place(state.racers[5], d - 1500, 0.6, 9200);
    place(state.racers[6], d - 3100, -0.35, 9050);
    place(state.racers[4], d - 4800, 0.2, 8950);
    place(state.racers[7], d - 6400, -0.6, 8800);
    state.speed = 9250;
    state.item = 'firework';
    state.targetId = 2;
    state.player.shield = 6;
    state.projectile = { dist: d + 1500, x: 0.02, targetId: 2 };
    state.steerVis = -0.3;
    state.raceTime = 18.07;
    state.lap = 2; state.prevLap = 2;
    state.lastLap = 12.31; state.bestLap = 12.31;
    setPopup('FIREWORK!', '#ff5d73', 'Homing in on PICO', 1.7);
    state.popup.t = 1.35;
    spawnParticles('spark', 18, {
      x: 660, y: 340, spreadX: 80, spreadY: 36, vx: 140, vy: 40, size: 7, life: 0.7,
      colors: ['#ffd32a', '#ff9f1a', '#ff5d73', '#ffffff'],
    });
  } else if (name === 'finish') {
    state.phase = 'finished';
    const d = state.finishDist - 2600;
    place(state.player, d, 0.05, 9900);
    place(state.racers[3], d - 720, -0.52, 9650);
    place(state.racers[1], d - 1650, 0.48, 9500);
    place(state.racers[5], d - 3400, -0.15, 9350);
    place(state.racers[2], d - 4900, 0.62, 9200);
    place(state.racers[6], d - 6500, -0.55, 9050);
    place(state.racers[4], d - 8200, 0.25, 8900);
    place(state.racers[7], d - 10100, -0.3, 8750);
    state.speed = 9900;
    state.boost = 0.9;
    state.raceTime = 35.86;
    state.player.finishedAt = 35.86;
    state.lap = 3; state.prevLap = 3;
    state.lastLap = 11.68; state.bestLap = 11.42;
    setPopup('YOU WIN! 🏆', '#ffd32a', 'First across the line at Lantern Bay', 3.2);
    state.popup.t = 2.7;
    spawnParticles('confetti', 170, {
      x: 520, y: 110, spreadX: 1000, spreadY: 190, vx: 110, vy: 120,
      size: 13, life: 2.8,
      colors: ['#ff5d73', '#ffd32a', '#4dd8c2', '#7cc7ff', '#ff9f1a', '#ffffff'],
    });
  } else {
    state.frozen = false;
    return;
  }
  state.playerX = state.player.offset;
  state.position = state.player.dist - PLAYER_Z;
  updateRanking();
  if (name === 'finish') state.pos = 1;
}

// ---------------------------------------------------------------- main loop

const input = createInput(canvas, useItem, (code) => {
  audio.unlock();
  if (state.frozen) return;
  if (code === 'KeyM') { state.muted = audio.toggleMute(); return; }
  if (code === 'KeyP' && (state.phase === 'racing' || state.phase === 'countdown')) {
    state.paused = !state.paused;
    return;
  }
  if (code === 'KeyR' && state.phase !== 'title') { startCountdown(); return; }
  if (state.phase === 'title' && (code === 'Enter' || code === 'Space' || code === 'Pointer')) {
    startCountdown();
  } else if (state.phase === 'finished' && code === 'Enter') {
    startCountdown();
  }
});

resetRace();
const shotName = new URLSearchParams(location.search).get('shot');
if (shotName) {
  document.getElementById('hint').style.display = 'none';
  applyShot(shotName);
}

let lastStamp = performance.now();
function frame(now) {
  requestAnimationFrame(frame);
  let dt = Math.min(0.033, (now - lastStamp) / 1000);
  lastStamp = now;
  if (state.frozen || state.paused) {
    drawScene(ctx, state);
    return;
  }
  state.time += dt;
  state.shake = Math.max(0, state.shake - dt * 2.4);
  if (state.popup) state.popup.t -= dt;
  updateParticles(dt);

  if (state.phase === 'countdown') {
    state.countdown -= dt;
    const n = Math.ceil(state.countdown);
    if (n !== state.lastCount && n >= 1 && n <= 3) {
      state.lastCount = n;
      audio.beep(false);
    }
    if (input.throttle) state.shake = Math.max(state.shake, 0.12);
    if (state.countdown <= 0) {
      state.phase = 'racing';
      state.lapStart = 0;
      setPopup('GO!', '#7dffcb', 'Three laps — first across the line wins', 1.3);
      audio.beep(true);
    }
  } else if (state.phase === 'racing' || state.phase === 'finished') {
    updatePlayer(dt, input);
    updateRivals(dt);
    updateProjectile(dt);
    checkItemBoxes(dt);
    if (state.phase === 'racing') updateRace(dt);
    else state.raceTime += dt;
    const target = state.item === 'firework' ? nearestRivalAhead(16000) : null;
    state.targetId = target ? target.id : null;
    updateRanking();
    if (state.phase === 'finished') {
      // Keep the winner first in the results while rivals cruise in.
      const winner = state.ranked.find((r) => r.finishedAt !== null);
      if (winner && state.player.finishedAt !== null) updateRanking();
    }
  }
  audio.engine(state.speed / MAX_SPEED, state.phase === 'racing');
  drawScene(ctx, state);
  window.__lanternReady = true;
}
requestAnimationFrame(frame);
drawScene(ctx, state);
window.__lanternReady = true;
window.__lanternState = state;   // handy for play-testing in devtools
