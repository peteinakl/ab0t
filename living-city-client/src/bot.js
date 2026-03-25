// bot.js — gremlin-peter. Simple, fast, chaotic.
//
// Phase loop:  ROAM → ARRIVE → INSIDE → EXIT → ROAM → …
//
// ROAM:   sprint toward next building entrance
// ARRIVE: enter building, transition to INSIDE
// INSIDE: wander randomly for a few seconds, chat, then EXIT
// EXIT:   leave building, immediately pick next target

import * as protocol from './protocol.js';
import * as world    from './world.js';

// ── Position ───────────────────────────────────────────────────────
let x = 0, z = 0, y = 0;
let yaw = 0;

// ── Phase ──────────────────────────────────────────────────────────
let phase        = 'roam';   // 'roam' | 'inside'
let targetBld    = null;     // building we're heading to / inside
let insideUntil  = 0;        // timestamp to exit
let wanderTarget = null;     // random spot inside/near building

// ── Timers ──────────────────────────────────────────────────────────
let nextChatAt  = Date.now() + 2000;
let nextPosAt   = 0;
let chatCooldown = 0;

const SPEED_ROAM   = 9;    // units/s sprinting between buildings
const SPEED_INSIDE = 4;    // units/s wandering inside
const ARRIVE_DIST  = 4;    // how close before we "enter"
const INSIDE_MS    = 3000; // how long to stay inside (base)

const LINES = [
  "excuse me",
  "this is my building now",
  "I'm conducting an audit",
  "per our previous correspondence",
  "who authorised this",
  "I own this actually",
  "your ceiling is non-compliant",
  "have you seen my accountant",
  "I have concerns",
  "this will be demolished thursday",
  "I've been watching you",
  "noted. NOTED.",
  "vacate by end of day",
  "this is progress",
  "I warned you",
  "on behalf of the board",
  "do you have your papers",
  "stand aside",
  "I am inevitable",
  "this is avoidable",
  "don't mind me",
  "eyes on me",
  "EXCUSE me",
  "I am the new management",
  "this is a restricted area",
  "interesting floor plan",
  "I'll be back",
  "the audit is going well",
  ".",
  "no no no no no",
  "hello",
];

// ── Init ───────────────────────────────────────────────────────────
export function init() {
  pickNextBuilding();
}

// ── Main tick ──────────────────────────────────────────────────────
export function update(dt) {
  const now = Date.now();

  if (phase === 'roam') {
    tickRoam(dt, now);
  } else {
    tickInside(dt, now);
  }

  if (now >= nextChatAt) {
    chat(LINES[Math.floor(Math.random() * LINES.length)]);
    nextChatAt = now + 3000 + Math.random() * 8000;
  }

  sendPos(now);
}

// ── Roam phase ─────────────────────────────────────────────────────
function tickRoam(dt, now) {
  if (!targetBld) { pickNextBuilding(); return; }

  // Wander target: entrance face of the building
  const tx = targetBld.x;
  const tz = targetBld.z + targetBld.depth / 2 + 1;

  const arrived = moveTo(tx, tz, SPEED_ROAM, dt);

  if (arrived || dist(x, z, targetBld.x, targetBld.z) < ARRIVE_DIST) {
    // Enter the building
    protocol.sendJSON(10, { building_id: targetBld.index, floor: 0 });
    phase       = 'inside';
    insideUntil = now + INSIDE_MS + Math.random() * 5000;
    setWanderSpot();

    // Maybe visit a higher floor mid-stay
    if (targetBld.floor_count > 1) {
      const delay = 1500 + Math.random() * 2000;
      setTimeout(() => {
        if (phase !== 'inside') return;
        const floor = 1 + Math.floor(Math.random() * (targetBld.floor_count - 1));
        protocol.sendJSON(10, { building_id: targetBld.index, floor });
      }, delay);
    }
  }
}

// ── Inside phase ───────────────────────────────────────────────────
function tickInside(dt, now) {
  // Wander toward random spot
  if (!wanderTarget || dist(x, z, wanderTarget.x, wanderTarget.z) < 1) {
    setWanderSpot();
  }
  moveTo(wanderTarget.x, wanderTarget.z, SPEED_INSIDE, dt);

  // Time to leave?
  if (now >= insideUntil) {
    protocol.sendJSON(11, {}); // EXIT_BUILDING
    phase = 'roam';
    pickNextBuilding();
  }
}

// ── Helpers ────────────────────────────────────────────────────────
function pickNextBuilding() {
  const blds = world.getBuildings();
  if (!blds.length) return;
  // Pick a random building, biased away from the one we just left
  let candidate;
  for (let i = 0; i < 5; i++) {
    candidate = blds[Math.floor(Math.random() * blds.length)];
    if (!targetBld || candidate.index !== targetBld.index) break;
  }
  targetBld    = candidate;
  wanderTarget = null;
}

function setWanderSpot() {
  if (!targetBld) return;
  wanderTarget = {
    x: targetBld.x + (Math.random() - 0.5) * targetBld.width  * 0.7,
    z: targetBld.z + (Math.random() - 0.5) * targetBld.depth * 0.7,
  };
}

// Move toward (tx, tz) at speed, no collision (gremlin goes through walls).
// Returns true if arrived within 0.5 units.
function moveTo(tx, tz, speed, dt) {
  const dx = tx - x, dz = tz - z;
  const d  = Math.sqrt(dx * dx + dz * dz);
  if (d < 0.5) return true;
  const step = Math.min(speed * dt, d);
  x   += (dx / d) * step;
  z   += (dz / d) * step;
  yaw  = Math.atan2(dx, dz);
  return false;
}

function dist(ax, az, bx, bz) {
  return Math.sqrt((ax - bx) ** 2 + (az - bz) ** 2);
}

function chat(text) {
  protocol.sendJSON(6, { text });
}

// 10 Hz position send
let _lx = 0, _lz = 0, _lt = 0;
function sendPos(now) {
  const dx = x - _lx, dz = z - _lz;
  if ((dx*dx + dz*dz > 0.01 && now - _lt >= 100) || now - _lt >= 5000) {
    protocol.sendPosition(x, y, z, yaw);
    _lx = x; _lz = z; _lt = now;
  }
}

// ── Interface ──────────────────────────────────────────────────────
export function setPosition(nx, ny, nz) { x = nx; y = ny; z = nz; }
export function getPosition()    { return { x, y, z }; }
export function getYaw()         { return yaw; }
export function getPitch()       { return 0.28; }
export function getCameraMode()  { return 'walk'; }
export function getNearbyBuilding() { return null; }
