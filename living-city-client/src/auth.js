// auth.js — Ensure the bot has a named registered account

const API_BASE   = 'https://game-engine.dev.ab0t.com';
const USERNAME   = 'gremlin-peter';
const PASSWORD   = 'gremlin-peter-2024';
const DISPLAY    = 'gremlin-peter';

export async function ensureNamedAccount() {
  // Try login first (account may already exist)
  try {
    const res = await fetch(`${API_BASE}/api/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: USERNAME, password: PASSWORD }),
    });
    if (res.ok) {
      const data = await res.json();
      localStorage.setItem('lc_token', data.token);
      console.log('[auth] logged in as', data.display);
      return;
    }
  } catch (_) {}

  // If login failed, register
  try {
    const res = await fetch(`${API_BASE}/api/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: USERNAME, password: PASSWORD, display: DISPLAY }),
    });
    if (res.ok) {
      const data = await res.json();
      localStorage.setItem('lc_token', data.token);
      console.log('[auth] registered as', data.display);
      return;
    }
    const err = await res.json().catch(() => ({}));
    console.warn('[auth] register failed:', err);
  } catch (e) {
    console.warn('[auth] register error:', e);
  }

  // Fall back to anonymous (display name won't be gremlin-peter)
  console.log('[auth] falling back to anonymous');
}
