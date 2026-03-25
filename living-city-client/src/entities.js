// entities.js — Entity registry, snapshot-based position interpolation, mesh management

import * as renderer from './renderer.js';

const INTERP_DELAY_MS = 100; // render entities 100ms in the past for smooth lerp
const MAX_SNAPSHOTS   = 6;

// entity: { id, name, is_player, body_color, snapshots: [{t, x, y, z, yaw}] }
const registry = new Map();

let _localPlayerId = null;

export function setLocalPlayerId(id) {
  _localPlayerId = id;
}

// Called with the full entity list on room join (STATE_SYNC)
export function handleStateSync(data) {
  // Server sends { entities: [...], player: {...}, ... }
  const list = Array.isArray(data) ? data
    : (data.entities ?? data.players ?? data.state ?? []);

  console.log(`[entities] state_sync: ${list.length} entities`);
  for (const e of list) {
    if (e.entity_id != null && String(e.entity_id) !== String(_localPlayerId)) {
      spawn(e);
    }
  }
}

export function spawn(data) {
  const id = String(data.entity_id ?? data.id);
  if (String(id) === String(_localPlayerId)) return; // skip self
  if (registry.has(id)) return; // already exists

  const entity = {
    id,
    name:       data.name       ?? 'Unknown',
    is_player:  data.is_player  ?? false,
    body_color: data.body_color ?? '#888888',
    snapshots:  [],
  };

  // Initial position from spawn data
  // ENTITY_SPAWN JSON lists fields as: x, z, y (per spec)
  const ix = Number(data.x ?? 0);
  const iy = Number(data.y ?? 0);
  const iz = Number(data.z ?? 0);
  entity.snapshots.push({ t: Date.now(), x: ix, y: iy, z: iz, yaw: 0 });

  renderer.createEntityMesh(id, entity.body_color, entity.is_player);
  renderer.updateEntityMesh(id, ix, iy, iz, 0);

  registry.set(id, entity);
  console.log(`[entities] spawned "${entity.name}" (id=${id}, player=${entity.is_player})`);
}

export function despawn(id) {
  id = String(id);
  if (!registry.has(id)) return;
  renderer.removeEntityMesh(id);
  registry.delete(id);
  console.log(`[entities] despawned id=${id}`);
}

// Called per entity per POSITION_BATCH
export function pushPosition(id, x, y, z, yawByte) {
  id = String(id);
  if (id === String(_localPlayerId)) return; // never update self

  const entity = registry.get(id);
  if (!entity) return;

  const yawRad = (yawByte / 255) * Math.PI * 2;
  entity.snapshots.push({ t: Date.now(), x, y, z, yaw: yawRad });
  if (entity.snapshots.length > MAX_SNAPSHOTS) entity.snapshots.shift();
}

// Called every frame — interpolates entity positions and updates meshes
export function update() {
  const renderTime = Date.now() - INTERP_DELAY_MS;

  for (const [id, entity] of registry) {
    const snaps = entity.snapshots;
    if (snaps.length === 0) continue;

    if (snaps.length === 1) {
      const s = snaps[0];
      renderer.updateEntityMesh(id, s.x, s.y, s.z, s.yaw);
      continue;
    }

    // Find the pair of snapshots that straddle renderTime
    let s0 = snaps[0];
    let s1 = snaps[1];
    for (let i = 0; i < snaps.length - 1; i++) {
      if (snaps[i].t <= renderTime && snaps[i + 1].t >= renderTime) {
        s0 = snaps[i];
        s1 = snaps[i + 1];
        break;
      }
      // If all snapshots are older than renderTime, use the latest pair
      if (snaps[i + 1].t <= renderTime) {
        s0 = snaps[i];
        s1 = snaps[i + 1];
      }
    }

    if (s0 === s1 || s1.t === s0.t) {
      renderer.updateEntityMesh(id, s1.x, s1.y, s1.z, s1.yaw);
      continue;
    }

    const t = Math.max(0, Math.min(1, (renderTime - s0.t) / (s1.t - s0.t)));
    renderer.updateEntityMesh(
      id,
      s0.x + (s1.x - s0.x) * t,
      s0.y + (s1.y - s0.y) * t,
      s0.z + (s1.z - s0.z) * t,
      lerpAngle(s0.yaw, s1.yaw, t),
    );
  }
}

// Shortest-arc lerp for angles (avoids spinning the long way around)
function lerpAngle(a, b, t) {
  let diff = b - a;
  while (diff >  Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  return a + diff * t;
}

export function getCount()  { return registry.size; }
export function getAllIds() { return registry.keys(); }

// Returns the latest known position of an entity (for chat bubbles etc.)
export function getEntityPosition(id) {
  const entity = registry.get(String(id));
  if (!entity || entity.snapshots.length === 0) return null;
  const s = entity.snapshots[entity.snapshots.length - 1];
  return { x: s.x, y: s.y, z: s.z };
}
