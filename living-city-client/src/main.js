// main.js — Bootstrap, event wiring, game loop

import * as protocol from './protocol.js';
import * as world    from './world.js';
import * as renderer from './renderer.js';
import * as bot      from './bot.js';
import * as player   from './player.js';
import * as entities from './entities.js';
import * as chat     from './chat.js';
import * as hud      from './hud.js';
import { ensureNamedAccount } from './auth.js';

// 'bot' runs autonomously; click canvas to take 'manual' control
let controlMode = 'bot';
let active = bot;

const canvas     = document.getElementById('game');
const loadingEl  = document.getElementById('loading');
const loadingTxt = document.getElementById('loading-text');
const lockMsg    = document.getElementById('lock-msg');

function setStatus(msg) {
  if (loadingTxt) loadingTxt.textContent = msg || '';
}

function showLoading() {
  loadingEl?.classList.remove('hidden');
}

function hideLoading() {
  loadingEl?.classList.add('hidden');
}

async function init() {
  setStatus('Loading world data…');

  try {
    await world.fetchWorld();
  } catch (err) {
    setStatus(`Failed to load world: ${err.message}`);
    console.error(err);
    return;
  }

  renderer.init(canvas);
  bot.init();
  player.init(world.getBuildings());
  chat.init();
  hud.init();
  hud.setConnected(false);

  // Click canvas to take manual control via pointer lock
  player.requestPointerLock(canvas);

  // Switch modes on pointer lock change
  document.addEventListener('pointerlockchange', () => {
    const locked = document.pointerLockElement !== null;
    if (locked && controlMode === 'bot') {
      const p = bot.getPosition();
      player.setPosition(p.x, p.y, p.z);
      controlMode = 'manual';
      active = player;
      hud.setControlMode('manual');
    } else if (!locked && controlMode === 'manual') {
      const p = player.getPosition();
      bot.setPosition(p.x, p.y, p.z);
      controlMode = 'bot';
      active = bot;
      hud.setControlMode('bot');
    }
    lockMsg?.classList.toggle('hidden', locked);
  });

  setStatus('Signing in as gremlin-peter…');
  await ensureNamedAccount();

  setStatus('Connecting to server…');

  // Wire protocol events before connecting
  protocol.on('auth_ok', (data) => {
    console.log('[main] auth_ok:', data);
    entities.setLocalPlayerId(data.player_id);
    setStatus('Joining city_01…');
    protocol.sendJSON(3, { room_id: 'city_01' }); // JOIN_ROOM
  });

  protocol.on('auth_fail', (data) => {
    console.error('[main] auth_fail:', data?.reason);
    sessionStorage.removeItem('lc_token'); // clear bad token
    setStatus('Auth failed — retrying…');
  });

  protocol.on('room_joined', (data) => {
    console.log('[main] room_joined:', data);
    renderer.addBuildings(world.getBuildings());
    hud.setConnected(true);
    hud.setPlayerCount(data.players ?? 0);
    hideLoading();
    startLoop();
  });

  protocol.on('state_sync',    (data) => entities.handleStateSync(data));
  protocol.on('entity_spawn',  (data) => entities.spawn(data));
  protocol.on('entity_despawn',(data) => entities.despawn(data.entity_id ?? data.id));

  protocol.on('position_batch', (batch) => {
    for (const e of batch) {
      entities.pushPosition(e.id, e.x, e.y, e.z, e.yaw);
    }
  });

  protocol.on('chat_recv',    (data) => chat.handleChatRecv(data));
  protocol.on('notification', (data) => console.log('[server]', data?.text ?? data));

  protocol.on('disconnected', () => {
    hud.setConnected(false);
    showLoading();
    setStatus('Reconnecting…');
  });

  protocol.connect();
}

// --- Game loop ---
let lastTs      = 0;
let loopStarted = false;

function startLoop() {
  if (loopStarted) return;
  loopStarted = true;
  requestAnimationFrame((ts) => {
    lastTs = ts;
    loop(ts);
  });
}

function loop(ts) {
  // Cap dt at 100ms so a backgrounded/paused tab doesn't cause a lurch on resume
  const dt = Math.min((ts - lastTs) / 1000, 0.1);
  lastTs = ts;

  active.update(dt);
  entities.update();
  renderer.render(
    active.getPosition(),
    active.getYaw(),
    active.getPitch(),
    active.getCameraMode(),
  );
  chat.update(entities.getEntityPosition, renderer.worldToScreen);
  hud.update(active.getPosition(), entities.getCount(), active.getNearbyBuilding());

  requestAnimationFrame(loop);
}

init().catch(err => {
  console.error('[main] unhandled init error:', err);
  setStatus('Error: ' + err.message);
});
