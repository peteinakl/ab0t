// protocol.js — WebSocket connection, binary encoding/decoding, event dispatch

const WS_URL = 'wss://game-engine.dev.ab0t.com/ws';
const RECONNECT_MAX_DELAY = 30000;

const MSG = {
  AUTH: 1, JOIN_ROOM: 3, LEAVE_ROOM: 4, POSITION_INPUT: 5,
  CHAT_SEND: 6, TRANSACTION: 7, INTERACT: 8, PING: 9,
  ENTER_BUILDING: 10, EXIT_BUILDING: 11,
  AUTH_OK: 20, AUTH_FAIL: 21, ROOM_JOINED: 22, STATE_SYNC: 24,
  POSITION_BATCH: 25, ENTITY_SPAWN: 26, ENTITY_DESPAWN: 27,
  CHAT_RECV: 29, TRANSACTION_OK: 30, ECONOMY_TICK: 32,
  NOTIFICATION: 33, PONG: 34,
};

// Map numeric type → event name string
const MSG_NAMES = Object.fromEntries(
  Object.entries(MSG).map(([k, v]) => [v, k.toLowerCase()])
);

let ws = null;
let reconnectDelay = 1000;
let reconnectTimer = null;

let _playerId = null;
export const getPlayerId = () => _playerId;

// --- Event emitter ---
const listeners = new Map();

export function on(event, fn) {
  if (!listeners.has(event)) listeners.set(event, new Set());
  listeners.get(event).add(fn);
  return () => listeners.get(event)?.delete(fn); // returns unsubscribe fn
}

function emit(event, data) {
  listeners.get(event)?.forEach(fn => fn(data));
}

// --- Connection ---
export function connect() {
  if (ws && (ws.readyState === WebSocket.CONNECTING || ws.readyState === WebSocket.OPEN)) return;
  clearTimeout(reconnectTimer);

  ws = new WebSocket(WS_URL);
  ws.binaryType = 'arraybuffer';

  ws.onopen = () => {
    console.log('[protocol] connected');
    reconnectDelay = 1000;
    // Empty string token = anonymous; existing token = re-auth
    const token = localStorage.getItem('lc_token') || '';
    sendJSON(MSG.AUTH, { token });
  };

  ws.onmessage = ({ data }) => {
    if (data instanceof ArrayBuffer) {
      // Binary frame: only POSITION_BATCH
      const type = new Uint8Array(data)[0];
      if (type === MSG.POSITION_BATCH) {
        emit('position_batch', decodePositionBatch(data));
      }
      return;
    }

    // Text frame: JSON envelope { type, data }
    try {
      const env = JSON.parse(data);
      const type = env.type;
      const payload = env.data;
      const name = MSG_NAMES[type] || `msg_${type}`;

      if (type === MSG.AUTH_OK) {
        _playerId = payload.player_id;
        localStorage.setItem('lc_token', payload.token);
        console.log('[protocol] AUTH_OK, player_id:', _playerId);
      }

      emit(name, payload);
    } catch (e) {
      console.warn('[protocol] failed to parse message:', e, data);
    }
  };

  ws.onclose = (e) => {
    console.log('[protocol] disconnected, code:', e.code, '— reconnecting in', reconnectDelay, 'ms');
    emit('disconnected', { code: e.code });
    reconnectTimer = setTimeout(() => connect(), reconnectDelay);
    reconnectDelay = Math.min(reconnectDelay * 2, RECONNECT_MAX_DELAY);
  };

  ws.onerror = (e) => {
    console.error('[protocol] WebSocket error', e);
  };
}

export function disconnect() {
  clearTimeout(reconnectTimer);
  ws?.close();
}

// --- Send helpers ---
export function sendJSON(type, payload) {
  if (!ws || ws.readyState !== WebSocket.OPEN) return;
  ws.send(JSON.stringify({ type, data: payload ?? null }));
}

// POSITION_INPUT: 14 bytes — [type(u8)] [x(f32le)] [y(f32le)] [z(f32le)] [yaw(u8)]
export function sendPosition(x, y, z, yaw) {
  if (!ws || ws.readyState !== WebSocket.OPEN) return;
  const buf = new ArrayBuffer(14);
  const v = new DataView(buf);
  v.setUint8(0, MSG.POSITION_INPUT);
  v.setFloat32(1, x, true);
  v.setFloat32(5, y, true);
  v.setFloat32(9, z, true);
  v.setUint8(13, Math.round((yaw / (Math.PI * 2)) * 255) & 0xFF);
  ws.send(buf);
}

export function sendPing() {
  if (!ws || ws.readyState !== WebSocket.OPEN) return;
  ws.send(new Uint8Array([MSG.PING]).buffer);
}

// POSITION_BATCH: 3-byte header + 18 bytes per entity
// Header: [type(u8)] [count(u16le)]
// Entry:  [id(u32le)] [x(f32le)] [y(f32le)] [z(f32le)] [yaw(u8)] [flags(u8)]
function decodePositionBatch(buffer) {
  const v = new DataView(buffer);
  const count = v.getUint16(1, true); // bytes 1-2: entity count
  const result = [];
  for (let i = 0; i < count; i++) {
    const o = 3 + i * 18; // 3-byte header
    result.push({
      id:    v.getUint32(o,       true),
      x:     v.getFloat32(o + 4,  true),
      y:     v.getFloat32(o + 8,  true),
      z:     v.getFloat32(o + 12, true),
      yaw:   v.getUint8(o + 16),
      flags: v.getUint8(o + 17),
    });
  }
  return result;
}

export { MSG };
