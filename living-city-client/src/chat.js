// chat.js — Chat input, message log panel, world-space speech bubbles

import * as protocol from './protocol.js';

const MAX_LOG = 60;
const BUBBLE_MS = 6000;

let logEl, inputWrap, inputEl;
let _typing = false;
const bubbles = new Map(); // entityId → { el, expiry }

export function init() {
  // Message log
  logEl = document.createElement('div');
  logEl.id = 'chat-log';
  document.body.appendChild(logEl);

  // Input bar
  inputWrap = document.createElement('div');
  inputWrap.id = 'chat-input-wrap';
  inputEl = document.createElement('input');
  inputEl.id = 'chat-input';
  inputEl.type = 'text';
  inputEl.placeholder = 'Say something… (Enter to send, Esc to cancel)';
  inputEl.maxLength = 200;
  inputWrap.appendChild(inputEl);
  document.body.appendChild(inputWrap);

  document.addEventListener('keydown', onKey);
}

function onKey(e) {
  if (e.code === 'Enter') {
    if (!_typing) {
      openInput();
    } else {
      const text = inputEl.value.trim();
      if (text) {
        protocol.sendJSON(6, { text }); // CHAT_SEND
        appendLog('You', text, true);
      }
      closeInput();
    }
    e.preventDefault();
    e.stopPropagation();
    return;
  }
  if (e.code === 'Escape' && _typing) {
    closeInput();
    e.preventDefault();
  }
}

function openInput() {
  _typing = true;
  inputWrap.classList.add('active');
  inputEl.value = '';
  inputEl.focus();
  document.dispatchEvent(new CustomEvent('chat:open'));
}

function closeInput() {
  _typing = false;
  inputWrap.classList.remove('active');
  inputEl.blur();
  document.dispatchEvent(new CustomEvent('chat:close'));
}

export function isTyping() { return _typing; }

// Called from main on CHAT_RECV
export function handleChatRecv(data) {
  const name = data.sender_name ?? data.display ?? 'Unknown';
  const text = data.text ?? '';
  appendLog(name, text, data.is_player ?? false);
  showBubble(String(data.sender_id), text);
}

function appendLog(name, text, isPlayer) {
  const row = document.createElement('div');
  row.className = 'chat-msg';
  const s = document.createElement('span');
  s.className = 'chat-sender';
  s.style.color = isPlayer ? '#7df' : '#fa8';
  s.textContent = name + ': ';
  row.appendChild(s);
  row.appendChild(document.createTextNode(text));
  logEl.appendChild(row);
  while (logEl.children.length > MAX_LOG) logEl.removeChild(logEl.firstChild);
  logEl.scrollTop = logEl.scrollHeight;
}

function showBubble(entityId, text) {
  const prev = bubbles.get(entityId);
  if (prev) prev.el.remove();
  const el = document.createElement('div');
  el.className = 'chat-bubble';
  el.textContent = text;
  document.body.appendChild(el);
  bubbles.set(entityId, { el, expiry: Date.now() + BUBBLE_MS });
}

// Called every frame — repositions bubbles using world-to-screen projection
export function update(getEntityPos, worldToScreen) {
  const now = Date.now();
  for (const [id, b] of bubbles) {
    if (now > b.expiry) { b.el.remove(); bubbles.delete(id); continue; }
    const pos = getEntityPos(id);
    if (!pos) { b.el.style.display = 'none'; continue; }
    const s = worldToScreen(pos.x, pos.y + 2.6, pos.z);
    if (s.behind || s.x < 0 || s.x > window.innerWidth || s.y < -40 || s.y > window.innerHeight) {
      b.el.style.display = 'none';
    } else {
      b.el.style.display = 'block';
      b.el.style.left = s.x + 'px';
      b.el.style.top  = s.y + 'px';
      const remaining = b.expiry - now;
      b.el.style.opacity = remaining < 1200 ? (remaining / 1200).toFixed(2) : '1';
    }
  }
}
