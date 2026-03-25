// player.js — WASD movement, mouse look, AABB collision, 10 Hz position broadcast

import * as protocol from './protocol.js';

const MOVE_SPEED         = 5.0;   // units/s
const MOUSE_SENSITIVITY  = 0.002; // radians/pixel
const SEND_INTERVAL      = 100;   // ms — 10 Hz cap
const SEND_THRESHOLD     = 0.1;   // units moved to trigger a send
const HEARTBEAT_MS       = 5000;  // send even when still every 5s
const PLAYER_RADIUS      = 0.5;   // collision half-width against buildings

let pos = { x: 0, y: 0, z: 8 }; // start slightly away from origin
let yaw   = 0;    // horizontal facing angle (radians)
let pitch = 0.3;  // camera vertical angle (radians, clamped)

let _buildings   = [];
const keys       = new Set();
let pointerLocked = false;
let cameraMode   = 'walk'; // 'walk' | 'overview'
let _typing      = false;

let lastSendTime = 0;
let lastSentPos  = { x: 0, y: 0, z: 0 };

export function init(buildingData) {
  _buildings = buildingData;

  document.addEventListener('chat:open',  () => { _typing = true;  keys.clear(); });
  document.addEventListener('chat:close', () => { _typing = false; });

  document.addEventListener('keydown', e => {
    if (_typing) return;
    keys.add(e.code);
    if (e.code === 'Tab') {
      e.preventDefault();
      cameraMode = cameraMode === 'walk' ? 'overview' : 'walk';
    }
    if (e.code === 'KeyE') {
      const b = getNearbyBuilding();
      if (b) protocol.sendJSON(10, { building_id: b.index, floor: 0 }); // ENTER_BUILDING
    }
  });
  document.addEventListener('keyup', e => keys.delete(e.code));

  document.addEventListener('mousemove', e => {
    if (!pointerLocked) return;
    yaw   += e.movementX * MOUSE_SENSITIVITY;
    pitch -= e.movementY * MOUSE_SENSITIVITY;
    pitch  = Math.max(-1.0, Math.min(0.7, pitch));
  });

  document.addEventListener('pointerlockchange', () => {
    pointerLocked = document.pointerLockElement !== null;
    const lockMsg = document.getElementById('lock-msg');
    lockMsg?.classList.toggle('hidden', pointerLocked);
  });
}

export function requestPointerLock(canvasEl) {
  canvasEl.addEventListener('click', () => {
    if (!pointerLocked) canvasEl.requestPointerLock();
  });
}

export function update(dt) {
  if (_typing || cameraMode === 'overview') {
    maybeSendHeartbeat();
    return;
  }

  const fw = (keys.has('KeyW') || keys.has('ArrowUp'))    ? 1 : 0;
  const bk = (keys.has('KeyS') || keys.has('ArrowDown'))  ? 1 : 0;
  const lt = (keys.has('KeyA') || keys.has('ArrowLeft'))  ? 1 : 0;
  const rt = (keys.has('KeyD') || keys.has('ArrowRight')) ? 1 : 0;

  // Movement vector in world space, relative to yaw
  // yaw=0 → facing +Z; sin/cos maps yaw to XZ plane
  const rawX = (rt - lt) * Math.cos(yaw) + (fw - bk) * Math.sin(yaw);
  const rawZ = (rt - lt) * (-Math.sin(yaw)) + (fw - bk) * Math.cos(yaw);
  const len  = Math.sqrt(rawX * rawX + rawZ * rawZ);

  if (len === 0) {
    maybeSendHeartbeat();
    return;
  }

  const dx = (rawX / len) * MOVE_SPEED * dt;
  const dz = (rawZ / len) * MOVE_SPEED * dt;

  // Separate-axis collision for smooth wall sliding
  const nx = pos.x + dx;
  const nz = pos.z + dz;

  const canX = !collidesAt(nx,     pos.z);
  const canZ = !collidesAt(pos.x,  nz);

  pos.x = canX ? nx : pos.x;
  pos.z = canZ ? nz : pos.z;
  // y stays 0 (flat ground)

  maybeSendHeartbeat();
}

function collidesAt(x, z) {
  for (const b of _buildings) {
    const hw = b.width / 2 + PLAYER_RADIUS;
    const hd = b.depth / 2 + PLAYER_RADIUS;
    if (x > b.x - hw && x < b.x + hw && z > b.z - hd && z < b.z + hd) {
      return true;
    }
  }
  return false;
}

function maybeSendHeartbeat() {
  const now = Date.now();
  const dx  = pos.x - lastSentPos.x;
  const dz  = pos.z - lastSentPos.z;
  const moved = Math.sqrt(dx * dx + dz * dz) > SEND_THRESHOLD;
  const elapsed = now - lastSendTime;

  if ((moved && elapsed >= SEND_INTERVAL) || elapsed >= HEARTBEAT_MS) {
    protocol.sendPosition(pos.x, pos.y, pos.z, yaw);
    lastSentPos  = { ...pos };
    lastSendTime = now;
  }
}

export function setPosition(nx, ny, nz) { pos.x = nx; pos.y = ny; pos.z = nz; }
export function getPosition()   { return { ...pos }; }
export function getYaw()        { return yaw; }
export function getPitch()      { return pitch; }
export function getCameraMode() { return cameraMode; }

// Returns the closest building within entry distance, or null
export function getNearbyBuilding() {
  for (const b of _buildings) {
    const dx = pos.x - b.x;
    const dz = pos.z - b.z;
    const edgeDist = Math.sqrt(dx * dx + dz * dz) - Math.max(b.width, b.depth) / 2;
    if (edgeDist < 3.0) return b;
  }
  return null;
}
