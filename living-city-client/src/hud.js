// hud.js — Connection status, player count, position, proximity prompt

let hudEl, promptEl;
let _connected = false;
let _playerCount = 0;
let _controlMode = 'bot';

export function init() {
  hudEl = document.createElement('div');
  hudEl.id = 'hud';
  document.body.appendChild(hudEl);

  promptEl = document.createElement('div');
  promptEl.id = 'proximity-prompt';
  document.body.appendChild(promptEl);
}

export function setConnected(v) { _connected = v; }
export function setPlayerCount(n) { _playerCount = n; }
export function setControlMode(m) { _controlMode = m; }

export function update(playerPos, entityCount, nearBuilding) {
  const dot = `<span class="hud-dot${_connected ? '' : ' off'}"></span>`;
  const mode = _controlMode === 'manual' ? '<span style="color:#4df">[MANUAL]</span>' : '<span style="color:#fa8">[BOT]</span>';
  hudEl.innerHTML =
    `${dot}${_connected ? 'Connected' : 'Reconnecting…'}&nbsp;&nbsp;` +
    `Players: ${_playerCount}&nbsp;&nbsp;` +
    `NPCs: ${entityCount}&nbsp;&nbsp;${mode}<br>` +
    `[Tab] overview &nbsp; [Enter] chat &nbsp; [E] enter building<br>` +
    `${playerPos.x.toFixed(1)}, ${playerPos.z.toFixed(1)}`;

  if (nearBuilding) {
    promptEl.textContent = `[E]  Enter  ${nearBuilding.name}`;
    promptEl.style.display = 'block';
  } else {
    promptEl.style.display = 'none';
  }
}
