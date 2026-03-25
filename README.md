# ab0t — Living City Client & Gremlin Agent

A browser-based 3D client for the Living City multiplayer world (`city_01`), plus an autonomous chaos agent (Gremlin) that roams the city, enters buildings, and harasses NPCs.

## What's Here

| Path | Description |
|------|-------------|
| `living-city-client/` | The browser client — serves the world in 3D, handles multiplayer, chat, and movement |
| `living-city-client-spec.md` | Full protocol reference and implementation plan |
| `living-city-chaos-agent-prd.md` | Product spec for the Gremlin autonomous agent |

## Quick Start

```bash
cd living-city-client
python3 -m http.server 8080
# open http://localhost:8080
```

No build step. No dependencies. Pure ES modules served statically.

## Controls

The client starts in **bot mode** — Gremlin wanders autonomously.

| Input | Action |
|-------|--------|
| **Click canvas** | Take manual control (pointer lock) |
| **Escape** | Release control → bot resumes from your position |
| **WASD / Arrow keys** | Move |
| **Mouse** | Look around |
| **Tab** | Toggle walk / overview camera |
| **E** | Enter nearby building |
| **Enter** | Open chat input |
| **Esc** (in chat) | Cancel chat |

The HUD shows `[BOT]` or `[MANUAL]` in the top-right corner.

## Architecture

```
living-city-client/src/
├── main.js       — game loop, mode switching (bot ↔ manual)
├── protocol.js   — WebSocket binary protocol, auto-reconnect
├── world.js      — REST API: building/floor data
├── entities.js   — entity registry, snapshot interpolation
├── player.js     — WASD input, mouse look, collision, position broadcast
├── bot.js        — autonomous roam/inside behaviour, chat
├── renderer.js   — Three.js scene: buildings, entities, camera
├── chat.js       — chat input/log/bubbles
├── hud.js        — connection status, player count, mode indicator
└── auth.js       — named account auth (gremlin-peter)
```

**Server:** `wss://game-engine.dev.ab0t.com/ws`
**Protocol:** binary WebSocket (14-byte position frames) + JSON messages
**Rendering:** Three.js r168 via CDN, no bundler

## Implementation Status

| Phase | Feature | Status |
|-------|---------|--------|
| 1 | Connect, move, render city | ✅ Done |
| 2 | Chat, HUD | ✅ Done |
| 2b | Bot mode + manual control toggle | ✅ Done |
| 3 | Building interiors, floor navigation | ⬜ Not started |
| 4 | Object interaction, economy | ⬜ Not started |
| 5 | Minimap, audio, time of day | ⬜ Not started |

**Gremlin AI brain** (LLM-driven mood/play system per the PRD) is not yet implemented — the current bot uses a simple state machine with hardcoded chat lines.
