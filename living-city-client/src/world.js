// world.js — Fetch and cache world/building data from REST API

const API_BASE = 'https://game-engine.dev.ab0t.com';

let _buildings = [];

export async function fetchWorld() {
  const res = await fetch(`${API_BASE}/api/world/block/city_01`);
  if (!res.ok) throw new Error(`World fetch failed: ${res.status} ${res.statusText}`);
  const data = await res.json();
  console.log('[world] raw response:', data);

  // Normalise: response may be array or { buildings: [...] } or similar
  const raw = Array.isArray(data) ? data
    : (data.buildings ?? data.blocks ?? data.block ?? Object.values(data)[0] ?? []);

  _buildings = raw.map((b, i) => ({
    index:       b.index        != null ? Number(b.index)       : i,
    x:           b.x            != null ? Number(b.x)           : (b.pos_x != null ? Number(b.pos_x) : 0),
    z:           b.z            != null ? Number(b.z)           : (b.pos_z != null ? Number(b.pos_z) : 0),
    width:       b.width        != null ? Number(b.width)       : (b.size_x != null ? Number(b.size_x) : (b.w != null ? Number(b.w) : 10)),
    depth:       b.depth        != null ? Number(b.depth)       : (b.size_z != null ? Number(b.size_z) : (b.d != null ? Number(b.d) : 10)),
    height:      b.height       != null ? Number(b.height)      : (b.size_y != null ? Number(b.size_y) : ((b.floor_count ?? b.floors ?? 3) * 4)),
    type:        b.type         ?? b.building_type ?? 'commercial',
    floor_count: b.floor_count  != null ? Number(b.floor_count) : (b.floors != null ? Number(b.floors) : 1),
    name:        b.name         ?? `Building ${i}`,
    value:       b.value        != null ? Number(b.value)       : (b.price != null ? Number(b.price) : 0),
  }));

  console.log(`[world] loaded ${_buildings.length} buildings`);
}

export function getBuildings() { return _buildings; }
export function getBuilding(idx) { return _buildings[idx] ?? null; }

export async function fetchFloorData(buildingIdx, level) {
  const url = `${API_BASE}/api/world/block/city_01/building/${buildingIdx}/floor/${level}`;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Floor fetch failed: ${res.status}`);
  return res.json();
}
