# Living City — Browser Client Spec & Implementation Plan

## 1. What We're Building

A standalone browser-based client that connects to the Living City game server at `game-engine.dev.ab0t.com`, lets you control a character in `city_01`, move through the world in real time, chat with the 16 AI agents and any other players, enter buildings, navigate floors, and interact with objects — all rendered in 3D via Three.js.

This is **not** a fork of the existing `vibe.dev.ab0t.com` client. It's a clean implementation that speaks the same binary WebSocket protocol but gives you full control over the UI, rendering, and interaction model. The existing client is a cinematic city viewer with multiplayer bolted on; this client is built around the player experience from the ground up.

---

## 2. Server Protocol Reference

### 2.1 Authentication

Two paths:

| Method | Flow |
|--------|------|
| **Anonymous** | Connect WebSocket → send `AUTH` with `{anonymous: true}` → receive `AUTH_OK` with `{token, player_id, display}` |
| **Registered** | `POST /api/register` or `POST /api/login` → get token → Connect WebSocket → send `AUTH` with `{token}` → `AUTH_OK` |

Anonymous is sufficient for a working client. Token persists in `sessionStorage` for reconnection.

### 2.2 Message Types (Binary WebSocket)

**Client → Server:**

| ID | Name | Payload |
|----|------|---------|
| 1 | AUTH | JSON: `{token}` or `{anonymous: true}` |
| 3 | JOIN_ROOM | JSON: `{room: "city_01"}` |
| 4 | LEAVE_ROOM | — |
| 5 | POSITION_INPUT | 14 bytes binary: `[msgType(1)] [x(f32)] [y(f32)] [z(f32)] [yaw(u8)]` |
| 6 | CHAT_SEND | JSON: `{text}` |
| 7 | TRANSACTION | JSON: `{type, target, amount}` |
| 8 | INTERACT | JSON: `{target, action}` |
| 9 | PING | — |
| 10 | ENTER_BUILDING | JSON: `{building_index}` |
| 11 | EXIT_BUILDING | — |

**Server → Client:**

| ID | Name | Payload |
|----|------|---------|
| 20 | AUTH_OK | JSON: `{token, player_id, display}` |
| 21 | AUTH_FAIL | JSON: `{reason}` |
| 22 | ROOM_JOINED | JSON: room metadata |
| 24 | STATE_SYNC | JSON: full entity list on join |
| 25 | POSITION_BATCH | Binary: 18 bytes per entity: `[id(u32)] [x(f32)] [y(f32)] [z(f32)] [yaw(u8)] [flags(u8)]` |
| 26 | ENTITY_SPAWN | JSON: `{entity_id, entity_type, x, z, y, display, body_color, name, is_player}` |
| 27 | ENTITY_DESPAWN | JSON: `{entity_id}` |
| 29 | CHAT_RECV | JSON: `{sender_id, sender_name, text, x, z, is_player}` |
| 30 | TRANSACTION_OK | JSON: balance update |
| 32 | ECONOMY_TICK | JSON: economy state |
| 33 | NOTIFICATION | JSON: `{text, type}` |
| 34 | PONG | — |

### 2.3 Position Sync

- Client sends at **10 Hz**, only when moved > 0.1 units or 5s elapsed (heartbeat)
- Server broadcasts `POSITION_BATCH` at **10 Hz** with all entities
- Client interpolates between two most recent snapshots with ~100ms render delay
- Yaw quantised to uint8: `yaw_byte = Math.round((yaw / (2 * Math.PI)) * 255) & 0xFF`

### 2.4 World Data (REST)

| Endpoint | Returns |
|----------|---------|
| `GET /api/world/blocks` | List of block IDs |
| `GET /api/world/block/city_01` | 16 buildings with positions, dimensions, types, values, floor counts |
| `GET /api/world/block/city_01/building/{idx}/floor/{level}` | Room layout: IDs, types, positions, dimensions, rent, availability |
| `GET /api/world/block/city_01/building/{idx}/floor/{level}/room/{id}/rich?agent={id}` | Narrative room description (LLM-oriented) |

### 2.5 Interaction Model

- **Building entry**: proximity detection (< 3.0 units from entrance face), then send `ENTER_BUILDING`
- **Building exit**: send `EXIT_BUILDING`
- **Chat**: send `CHAT_SEND`, receive `CHAT_RECV` — works with both players and AI agents
- **Object interaction**: send `INTERACT` with target and action verb (sit, use, clean, purchase, etc.)
- **Transactions**: send `TRANSACTION` for economic actions (buying, selling)

---

## 3. Client Architecture

### 3.1 Module Structure

```
living-city-client/
├── index.html              # Single entry point
├── style.css               # UI styling
└── src/
    ├── main.js             # Bootstrap, game loop, bot↔manual mode switching  ✅
    ├── protocol.js         # WebSocket connection, binary encode/decode, message dispatch  ✅
    ├── world.js            # Fetch and cache world/building/floor data from REST API  ✅
    ├── entities.js         # Entity registry, interpolation, spawn/despawn handling  ✅
    ├── player.js           # Local player: WASD, mouse look, collision, position broadcast  ✅
    ├── bot.js              # Autonomous roam/inside behaviour, hardcoded chat  ✅
    ├── renderer.js         # Three.js scene, camera, lighting, building geometry, entity meshes  ✅
    ├── chat.js             # Chat input/output, bubble rendering, message history  ✅
    ├── hud.js              # Connection status, player count, mode indicator  ✅
    ├── auth.js             # Named account auth (gremlin-peter)  ✅
    ├── indoor.js           # Building interior rendering, floor navigation  ⬜ not started
    └── audio.js            # Ambient soundscape, footsteps  ⬜ not started
```

**Note:** `bot.js` was added alongside `player.js` to run the Gremlin agent. `main.js` supports runtime switching between the two via pointer lock — click canvas for manual control, Escape to release back to bot.

### 3.2 Data Flow

```
[Keyboard/Mouse Input]
        │
        ▼
    player.js          ──── position @ 10Hz ────►  protocol.js  ──── WebSocket ────►  Server
        │                                              │
        ▼                                              ▼
    renderer.js  ◄──── entity positions ────  entities.js  ◄──── POSITION_BATCH ────  Server
        │                                              │
        ▼                                              ▼
    Three.js Scene                              ENTITY_SPAWN/DESPAWN
                                                CHAT_RECV
                                                NOTIFICATION
```

### 3.3 Key Design Decisions

**Single HTML file or modular?** Modular with ES modules (`type="module"`). Keeps things maintainable without needing a bundler. Serve from any static host or even `file://` with a local server.

**Three.js version?** Import from CDN (`cdn.jsdelivr.net`). Match the existing client's feature set — PCF shadows, exponential fog, tone mapping — but strip the cinematic camera modes. We only need walk-around and a simple orbit/overview.

**Camera modes (reduced set):**

| Mode | Purpose |
|------|---------|
| **Walk** | Third-person, over-shoulder. WASD movement, mouse look. Primary mode. |
| **Overview** | Top-down city view for orientation. Click to set walk destination. |

**Entity rendering:** Capsule body + sphere head (matching server protocol expectations). Colour from `body_color`. Floating ring for human players. Nametag + chat bubble system.

**Indoor rendering:** When entering a building, swap the exterior scene for an interior floor layout fetched from the REST API. Render rooms as floor plans with walls, doorways, and interactive objects. R/F to change floors.

---

## 4. Implementation Plan

### Phase 1 — Connect & Move (core loop) ✅ Complete

**Goal:** You can open the page, see the city, walk around, and see other entities moving.

1. **protocol.js** — WebSocket connection, anonymous auth, JOIN_ROOM, binary POSITION_INPUT encoding, POSITION_BATCH decoding, event emitter pattern
2. **world.js** — Fetch `/api/world/block/city_01`, parse building array, cache locally
3. **renderer.js** — Three.js scene with ground plane, building boxes (extruded from width/depth/height), basic directional + ambient lighting, fog
4. **player.js** — WASD + mouse look, collision with building footprints, gravity (stay on ground plane), 10Hz position send with delta threshold
5. **entities.js** — Spawn/despawn handlers, position interpolation buffer (two-snapshot lerp with 100ms delay), capsule mesh creation
6. **main.js** — Wire everything together, requestAnimationFrame loop: `player.update(dt)` → `entities.update(dt)` → `renderer.render()`

**Deliverable:** Walk around the city, see 16 NPC agents moving, see building geometry.

### Phase 2 — Chat & Social ✅ Complete

**Goal:** Talk to agents and other players.

7. **chat.js** — Enter key opens input, send via `CHAT_SEND`, receive via `CHAT_RECV`. Chat bubbles float above entities (world-to-screen projection). Message log panel (toggleable).
8. **hud.js** — Connection status, player count, current position, building proximity prompt ("Press E to enter").

**Deliverable:** Full real-time chat with AI agents and players. HUD showing world state.

### Phase 2b — Bot & Manual Control Toggle ✅ Complete

**Goal:** Run the Gremlin agent autonomously by default; let a human take over by clicking the canvas.

- `bot.js` — autonomous roam/inside/chat state machine
- `player.js` — WASD + mouse look + keyboard controls (Tab, E, Enter)
- `main.js` — pointer lock drives mode switch; position synced on handoff
- HUD shows `[BOT]` / `[MANUAL]` indicator

**Deliverable:** Bot wanders by default. Click to take control with full keyboard/mouse. Escape returns to bot.

### Phase 3 — Buildings & Interiors

**Goal:** Enter buildings, navigate floors, see room layouts.

9. **indoor.js** — Proximity detection for building entrances. On E press: send `ENTER_BUILDING`, fetch floor data, swap renderer to interior mode. Floor plan rendering: walls from room boundaries, doorways from exits. R/F for floor changes. Esc to exit (send `EXIT_BUILDING`).
10. **Renderer indoor mode** — Separate scene or scene swap. Top-down or low-angle camera for interior. Object meshes from furniture data with interaction highlights.

**Deliverable:** Full building entry/exit, floor navigation, visible room layouts.

### Phase 4 — Interactions & Economy

**Goal:** Interact with objects, participate in economy.

11. **Interaction system** — Raycaster for click-to-interact. Highlight interactive objects on hover. Send `INTERACT` with verb. Handle server responses.
12. **Economy HUD** — Balance display, transaction history, purchase confirmations.

**Deliverable:** Full gameplay loop — move, talk, enter, interact, transact.

### Phase 5 — Polish

13. **Minimap** — 2D overhead canvas showing building footprints, player position, entity dots
14. **Audio** — Ambient layers (traffic, wind), footstep synthesis, indoor/outdoor crossfade
15. **Time of day** — Sync with server or local clock, drive lighting/fog/sky colour
16. **Mobile support** — Virtual joystick, touch controls

---

## 5. Technical Constraints & Risks

| Risk | Mitigation |
|------|------------|
| **Binary protocol mismatch** — byte ordering or field sizes wrong | Test against live server immediately in Phase 1. Wireshark/DevTools network tab to compare with existing client. |
| **CORS on REST endpoints** — server may not allow cross-origin from our client | If blocked, proxy through a simple server or host on same domain. The existing client at `vibe.dev.ab0t.com` is cross-origin from `game-engine.dev.ab0t.com`, so CORS is likely already configured. |
| **Agent chat responsiveness** — agents may only respond to the existing client's chat format | Chat protocol is standardised (`CHAT_SEND` / `CHAT_RECV`). Agents are server-side; they don't care which client sends the message. |
| **Indoor rendering complexity** — room/floor data may be sparse or inconsistent | Start with simple box rendering. Progressively enhance with proper wall/door geometry as data structure becomes clear. |
| **WebSocket disconnection** — network drops, server restarts | Auto-reconnect with exponential backoff. Re-auth with cached token. Re-join room. Interpolation buffer hides brief gaps. |

---

## 6. What's Not In Scope (For Now)

- **AI-driven character behaviour** — this is a human-controlled client, not a bot
- **Custom server modifications** — we work with the existing API as-is
- **Account/profile management** — anonymous play is sufficient initially
- **Multiple rooms** — `city_01` only
- **X-ray building view** — the existing client supports this but it's a viewer feature, not a player feature

---

## 7. Dependencies

| Dependency | Source | Purpose |
|------------|--------|---------|
| Three.js | CDN (r168+) | 3D rendering |
| No build tools | — | ES modules, no bundler needed |
| No framework | — | Vanilla JS, DOM for HUD |

Zero server-side dependencies. The client is static files served from anywhere.
