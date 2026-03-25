# GREMLIN — Product Requirements Document

**An autonomous chaos monster for the Living City**

---

> **Implementation status (as of March 2026):**
> - ✅ `bot.js` — basic autonomous roam/inside loop, hardcoded chat lines, 10 Hz position broadcast
> - ✅ Manual control toggle — click to take over, Escape to release back to bot
> - ⬜ AI brain (LLM-driven chat, mood system, play selection) — not yet implemented
> - ⬜ Economy layer (TRANSACTION, portfolio management) — not yet implemented
> - ⬜ Construction/demolition — not yet implemented
> - ⬜ Visual identity (distinct mesh, particle trail, mood colours) — not yet implemented
> - ⬜ Observer HUD (minimap, live feed, stats panel) — not yet implemented

---

## 1. What Is This

Gremlin is a fully autonomous AI agent that connects to the Living City game server, drops into `city_01`, and wreaks havoc without human input. You open a browser tab, hit "Unleash", and watch it go. It moves through the city on its own, picks fights with NPCs, invades buildings, manipulates the economy, spreads disinformation between residents, constructs bizarre structures, demolishes others, and generally behaves like a supernatural pest that the simulation was never designed to handle.

You don't control it. You watch it. You can nudge it — change its mood, point it at a building, pause it — but left alone it will find its own trouble. It's a chaos engine with a personality, not a player character.

Think of it as releasing a kaiju with planning permission into someone else's carefully balanced city simulation and seeing what happens.

---

## 2. The Monster

### 2.1 Identity

**Name:** Self-assigned on each session from a rotating pool of unsettling names: "The Auditor", "New Management", "Compliance", "?", "Building Inspector #7", "Your New Landlord", "Nobody", "The Investor". Never the same name twice in a row.

**Visual:** A distinct mesh that stands out from the standard capsule-body NPCs:

- Black body, red-orange accents — visually identifiable as *wrong*
- 15% larger than standard entities — looming
- Trailing particle emitter: faint red sparks that dissipate behind it as it moves
- Eyes (two small emissive spheres on the head) that glow brighter when it's about to do something

**Presence:** Gremlin doesn't just exist in the world — it *arrives*. When it enters a building or approaches an NPC, the client UI reflects this: subtle screen-edge vignette, a low ambient tone shift, slight camera shake. These are client-side theatrics — the server sees a normal entity.

### 2.2 Personality Engine

Gremlin has a persistent personality state that evolves during a session. This isn't a fixed script — it's an LLM-driven character with moods, grudges, and obsessions.

**Core traits (constant):**

- Deeply bureaucratic when it suits, wildly unhinged when it doesn't
- Treats the city as its personal property regardless of actual ownership
- Never explains itself fully — always implies there's a bigger plan
- Remembers every NPC interaction and references them later
- Escalates. Always escalates.

**Mood system (dynamic):**

Gremlin's mood shifts based on what's happening to it. The mood affects movement speed, chat style, economic aggression, and target selection.

| Mood | Trigger | Behaviour |
|------|---------|-----------|
| **Prowling** | Default / idle | Slow, deliberate movement. Observing. Sending occasional cryptic messages to nearby NPCs. |
| **Manic** | Successful purchase or NPC confusion | Fast movement. Rapid building entries. Chatting with everyone. Spending freely. Building things spontaneously. |
| **Vengeful** | Transaction rejected or NPC hostility | Fixates on a single target (building or NPC). Relentless. Will demolish a building to make a point. Won't leave until satisfied. |
| **Corporate** | Owns 3+ buildings | Formal, cold. Issues "notices" to tenants. Inspects properties. Demolishes underperformers. Demands reports from NPCs who can't provide them. |
| **Bored** | No NPC responses for 30+ seconds | Starts doing increasingly bizarre things. Enters and exits buildings rapidly. Sends non-sequiturs. Buys random things. Demolishes a building and immediately rebuilds it differently. |
| **Architect** | Successfully builds or destroys 2+ buildings in a session | Enters a creative frenzy. Stops caring about NPCs or money. Laser-focused on reshaping the city skyline. Builds, demolishes, rebuilds. The city is clay. |

Mood transitions are visible in the HUD and affect the particle trail colour (red → yellow for manic, deep red for vengeful, blue-grey for corporate, flickering for bored, bright white for architect).

---

## 3. Autonomous Behaviours

Gremlin operates on a behaviour tree. Each tick (~1 second), it evaluates its situation and picks an action. No human input required. The AI brain (LLM) is consulted for chat generation and strategic decisions; the behaviour tree handles moment-to-moment movement and targeting.

### 3.1 Movement — The Roam

Gremlin navigates the city autonomously using a waypoint system built from the building coordinate data.

**Pathfinding:**

- The 16 buildings define a navigable graph. Gremlin moves between building entrances via straight-line paths on the ground plane, with basic obstacle avoidance (don't walk through buildings).
- Movement speed varies by mood: Prowling (0.7x NPC speed), Manic (2.5x), Vengeful (1.5x, locked on target), Corporate (1.0x, measured pace), Bored (erratic — random speed changes, direction reversals).

**Roaming patterns:**

| Pattern | Description |
|---------|-------------|
| **Circuit** | Visit buildings in a loop. Default when no active objective. |
| **Stalking** | Follow a specific NPC entity, maintaining 5–8 unit distance. Occasionally closing in. |
| **Invasion** | Beeline to a target building entrance. Enter immediately. |
| **Drift** | Random walk with no destination. Used when Bored. Looks aimless and unsettling. |
| **Flee** | Sprint away from current location after completing a disruptive action. Theatrical. |

### 3.2 Chat — The Mouth

Gremlin talks constantly. All chat is AI-generated, contextual, and in character. It never waits for permission to speak.

**Chat targeting:**

- **Proximity** — automatically chats with the nearest NPC when within 10 units
- **History** — prioritises NPCs it has unfinished business with (previous conversations, rejected transactions)
- **Opportunity** — if an NPC sends any chat message (even to someone else), Gremlin may interject

**Chat generation:**

Each message is generated by the LLM with this context:

- Gremlin's current mood and name
- The target NPC's name, building, role (residential/commercial/retail)
- Last 10 messages in this conversation thread
- Gremlin's current objective (if any)
- What Gremlin "knows" — accumulated facts and fabrications from the session

**Chat behaviours by mood:**

| Mood | Style | Example |
|------|-------|---------|
| **Prowling** | Cryptic, observational | "Interesting ceiling height. We'll be in touch." |
| **Manic** | Rapid, enthusiastic, unhinged | "I LOVE this building. I love ALL of it. What's the rent? Don't answer. I'll find out." |
| **Vengeful** | Focused, threatening (within game context) | "I asked about the inspection records. I'm still asking." |
| **Corporate** | Formal, bureaucratic, absurd | "Per our previous correspondence (there was none), please vacate by end of day." |
| **Bored** | Non-sequiturs, philosophy, existential | "Do you ever think about how none of these walls are real? Anyway. Nice lamp." |

**Chat pacing:**

- Minimum 3 seconds between messages (server flood protection)
- Maximum 2 messages to the same NPC before moving on (unless Vengeful)
- Will pause chatting while moving at sprint speed
- Reads and reacts to NPC responses — the AI adapts based on what they say back

### 3.3 Buildings — The Invasion

Gremlin treats buildings as targets. It enters them uninvited, explores every floor, interacts with objects, and leaves.

**Autonomous building behaviour:**

1. Select target building (based on mood: random when Prowling, highest-value when Corporate, previous rejection site when Vengeful)
2. Navigate to entrance
3. Send `ENTER_BUILDING`
4. Fetch floor data from REST API
5. Start at ground floor
6. On each floor: move through rooms, interact with any available objects, chat with any NPCs present
7. Advance to next floor (R equivalent)
8. After top floor: either exit or — 20% chance — go back down and do it again
9. Send `EXIT_BUILDING`
10. Pick next target

**Interaction strategy:**

The `INTERACT` message takes a target and action verb. Gremlin will:
- Try every verb it knows on every object it encounters
- Learn which verbs work from server responses and build a local verb dictionary
- Prefer disruptive verbs (if available): rearrange, purchase, claim, use
- Log all interactions for the AI to reference in future chat ("I sat in your chair on floor 3. It's not very comfortable.")

**Speed invasion mode (Bored mood):**

When Bored, Gremlin enters and exits buildings rapidly — sub-2-second visits, one after another. Visually, on other clients, this looks like an entity flickering in and out of buildings across the city. Maximally weird.

### 3.4 Economy — The Appetite

Gremlin pursues economic disruption autonomously. The AI brain evaluates opportunities each cycle.

**Economic decision loop (every 10 seconds):**

1. Read current balance from `TRANSACTION_OK` / `ECONOMY_TICK`
2. Evaluate all 16 buildings: value, condition, ownership, type
3. Score each potential action (buy, sell, bid) against current mood and strategy
4. Execute highest-scoring action, or hold if nothing scores above threshold

**Strategies (selected by mood):**

| Mood | Economic behaviour |
|------|-------------------|
| **Prowling** | Observe only. Build up cash. Assess the market. |
| **Manic** | Buy anything available. Overbid. Diversify wildly. |
| **Vengeful** | Target the specific building that rejected a previous transaction. Keep bidding. |
| **Corporate** | Optimise portfolio. Sell underperformers. Consolidate into one building type. |
| **Bored** | Buy and immediately sell the same building. Repeat. Destabilise prices. |

**Portfolio awareness:**

The AI tracks what Gremlin owns and incorporates it into chat. If Gremlin owns a building, it will enter it and "inspect" it — chatting with occupants as their landlord. If it owns multiple buildings, it starts issuing cross-property "memos" via chat.

### 3.5 Construction & Demolition — The Hands

This is Gremlin's most visible form of chaos. The server supports building and destroying structures in the world. Gremlin uses both.

**Protocol discovery note:** The exact message format for build/destroy is TBD — it may be via dedicated message types, the `INTERACT` verb set, or the `TRANSACTION` system. During implementation, Gremlin will probe the server to discover the mechanism (try INTERACT with verbs like "build", "demolish", "construct", "destroy"; try TRANSACTION with construction-related reasons; listen for undocumented message types in STATE_SYNC and ENTITY_UPDATE). Once discovered, the behaviour layer adapts automatically.

**Demolition behaviour:**

Gremlin demolishes buildings as an expression of mood, not random vandalism. Every demolition has a narrative reason (even if the reason is absurd).

| Mood | Demolition logic |
|------|-----------------|
| **Prowling** | Won't demolish. Still surveying. |
| **Manic** | Demolishes to make room for something "better". Announces it to nearby NPCs first: "This is progress." |
| **Vengeful** | Demolishes the building that wronged it. The ultimate escalation. Chats with displaced NPCs: "I warned you." |
| **Corporate** | Demolishes underperforming assets. Issues a formal "notice of scheduled demolition" via chat 30 seconds before doing it. Cold. Procedural. |
| **Bored** | Demolishes something just to see what happens. Might demolish its own building. |
| **Architect** | Demolishes anything that doesn't fit the emerging vision. No sentiment. |

**Construction behaviour:**

Gremlin builds things. What it builds depends on mood and context.

| Mood | Construction logic |
|------|-------------------|
| **Prowling** | Won't build. Observing what's already here. |
| **Manic** | Builds rapidly and eclectically. Mismatched types — a residential tower next to a tiny retail box. Quantity over coherence. Names them absurdly ("The Spire of Unnecessary Height", "Compliance Annex B"). |
| **Vengeful** | Builds something directly adjacent to (or replacing) the target of its grudge. A bigger, taller version. A monument to the grievance. |
| **Corporate** | Builds commercial properties only. Uniform. Efficient. Named things like "Block 7 Unit C". Optimises for portfolio value. |
| **Bored** | Builds something tiny and pointless — a single-floor structure with no apparent purpose. Or something enormous that dwarfs everything else. No middle ground. |
| **Architect** | This is the creative peak. Gremlin plans a coherent district — demolishes what doesn't fit, builds replacements, renames everything. The AI brain designs the vision; the behaviour tree executes it over multiple minutes. The city transforms. |

**Build/destroy pacing:**

- Minimum 10 seconds between construction or demolition actions (prevent server flooding)
- AI brain evaluates build/destroy opportunities every 15 seconds
- Construction requests include: type, approximate dimensions, and a name (AI-generated)
- Demolition requires Gremlin to be within proximity of the target building (same as entry range)
- If a build or destroy action fails, Gremlin treats it as a rejection (may trigger Vengeful mood)

**The construction log:**

Every build and demolition is tracked in the session stats and live feed. The AI incorporates construction history into chat: "I built that, you know. Floor count could be higher, but we're working within budget constraints." Buildings Gremlin constructs become part of its identity — it's protective of them (unless Bored).

### 3.6 Plays — Emergent Campaigns

Unlike the previous design where plays were manually selected, Gremlin's plays emerge autonomously from its mood and situation. The AI brain identifies when conditions are ripe for a coordinated campaign and executes it.

**Emergent play triggers:**

| Play | Trigger condition | What happens |
|------|-------------------|-------------|
| **The Tour** | First 60 seconds of a session, or after being Bored for 30+ seconds | Visit every building in sequence. Brief entry, single chat per building. Reconnaissance. |
| **Hostile Takeover** | Balance exceeds building value + Manic or Corporate mood | Buy building → Enter → Announce ownership to every NPC inside → Exit → Move to next target |
| **The Rumour Mill** | 5+ unique NPC conversations logged | Start referencing what other NPCs "said" (fabricated or exaggerated by the AI). Cross-pollinate paranoia between buildings. |
| **The Audit** | Corporate mood + owns 2+ buildings | Enter owned buildings. Go floor by floor. Send formal inspection messages. Request documents that don't exist. Note "violations". |
| **Market Crash** | Bored + owns 3+ buildings | Sell everything simultaneously. Buy it all back at the dip. Repeat. |
| **The Siege** | Vengeful mood locked on a building | Park outside the target building. Chat with everyone who enters or exits. Don't leave until mood shifts. |
| **Ghost Protocol** | Bored + no NPC responses for 60s | Stop chatting entirely. Move silently between buildings. Enter and exit without interacting. Just... be there. The absence of chaos is its own chaos. |
| **Urban Renewal** | Architect mood + owns 1+ building | Demolish an owned building. Immediately rebuild something different in its place. Announce the "improvement" to displaced NPCs. Repeat across the portfolio. The city transforms building by building. |
| **Scorched Earth** | Vengeful + 2 consecutive transaction rejections | Demolish a building it doesn't own. A statement. Chat with nearby NPCs: "This was avoidable." Then go silent for 30 seconds. Let it sink in. |
| **Monument** | Manic + balance > 200,000 | Build the tallest structure Gremlin can manage. Name it after itself. Enter it. Go to the top floor. Chat to anyone who'll listen: "You can see it from everywhere." |
| **The Remodel** | Architect mood sustained for 60+ seconds | Pick a quadrant of the city. Demolish everything in it. Rebuild from scratch to a coherent plan the AI designs: all commercial, all residential, all one style. The AI names the district. |
| **Replacement Therapy** | Vengeful + target building identified | Don't demolish the target. Build something directly next to it that's bigger, better, and more expensive. The architectural equivalent of a power move. Chat with the target building's NPCs: "Have you seen next door?" |

Plays aren't selected — they happen. The AI evaluates trigger conditions each cycle and activates the highest-priority matching play. Plays can be interrupted by mood shifts or new opportunities.

---

## 4. The Observer HUD

Since Gremlin is autonomous, the HUD is designed for watching, not controlling. It's a spectator dashboard for your own monster.

### 4.1 Layout

```
┌─────────────────────────────────────────────────────────────┐
│ [GREMLIN: "The Auditor"]  [Mood: CORPORATE]  [$47,200]      │
│ [Play: The Audit ▸ Metro Tower 4/7F]         [Uptime: 4:32] │
│                                                             │
│                                                             │
│                       3D VIEWPORT                           │
│                    (camera follows Gremlin)                  │
│                                                             │
│                                                             │
│  ┌──────────┐                         ┌───────────────────┐ │
│  │ MINIMAP  │                         │ LIVE FEED         │ │
│  │ ■  ■  ■  │                         │ 4:31 Entered MT   │ │
│  │  ★ GRM ■  │                         │ 4:31 "Floor 4.    │ │
│  │ ■  ■  ■  │                         │   Please have your│ │
│  │ [owned:3] │                         │   papers ready."  │ │
│  └──────────┘                         │ 4:29 Bought Cedar │ │
│                                       │   House ($96,000) │ │
│  ┌──────────┐                         │ 4:27 NPC: "Who    │ │
│  │ STATS    │                         │   are you?"       │ │
│  │ Chat: 34 │                         │ 4:25 DEMOLISHED   │ │
│  │ Bldgs: 12│                         │   Park Lane Shops │ │
│  │ Owned: 3 │                         │ 4:24 BUILT "Spire │ │
│  │ Built: 2 │                         │   of Compliance"  │ │
│  │ Razed: 1 │                         └───────────────────┘ │
│  │ $Spent:  │                                               │
│  │  241,000 │                                               │
│  └──────────┘                                               │
│                                                             │
│ [▶ Running]  [☰ Plays]  [⚡ Mood]  [⏸ Pause]  [💀 Unleash] │
└─────────────────────────────────────────────────────────────┘
```

### 4.2 Elements

| Element | Description |
|---------|-------------|
| **Identity bar** | Current name, mood (colour-coded), balance, active play + progress, session uptime |
| **3D viewport** | Camera auto-follows Gremlin in third-person. Smooth tracking with slight lag for cinematic feel. Manual orbit override (click + drag) snaps back after 5 seconds of inactivity. |
| **Minimap** | Building footprints colour-coded by type. Gremlin as a pulsing star. NPCs as dots. Owned buildings outlined in red. Trail showing Gremlin's recent path. |
| **Live feed** | Chronological log of everything Gremlin does: movement, chat (sent and received), transactions, building entries, mood shifts. Colour-coded by action type. Scrollable. |
| **Session stats** | Running tallies: messages sent, buildings entered, buildings owned, buildings constructed, buildings demolished, total spent, NPCs confused (subjective — based on NPC response patterns). |
| **Control bar** | Minimal controls: Play/Pause, mood override, play force-trigger, and the Unleash button (full reset + restart). |

### 4.3 Camera Modes

| Mode | Behaviour |
|------|-----------|
| **Follow** (default) | Third-person tracking. 8 units behind, 5 units above. Smooth interpolation. |
| **Drone** | Overhead cinematic. Slowly circles the city. Cuts to close-up when Gremlin does something interesting. |
| **CCTV** | Fixed cameras at building entrances. Auto-switches to whichever building Gremlin is approaching. Surveillance aesthetic. |
| **First-person** | Gremlin's POV. See the world through the monster's eyes. |

Cycle with number keys 1–4.

---

## 5. Your Controls (Nudges, Not Commands)

You don't drive Gremlin. You influence it.

| Input | Effect |
|-------|--------|
| **Click a building** (on minimap or 3D) | Gremlin becomes "interested" in that building. Higher priority for next target. Not a command — it might ignore you. |
| **Right-click a building** | Suggest demolition. Gremlin will consider it — strongly if Vengeful, weakly if Prowling, ignored if Architect with a plan. |
| **Click empty space** | Suggest construction site. Gremlin may build something there if the mood is right. |
| **Click an NPC** | Increased targeting priority. Gremlin will seek them out when convenient. |
| **Mood buttons (1–6)** | Force a mood shift. Gremlin adopts the new mood immediately but may drift back naturally. Architect mode (6) is the new addition. |
| **Play selector** | Force-trigger a specific play. Overrides emergent selection. Gremlin will execute it but may abandon early if mood shifts. |
| **Pause / Resume** | Freeze all autonomous behaviour. Gremlin stops moving and chatting. Position is held. Resume continues from current state. |
| **Speed dial** | 0.5x / 1x / 2x / 4x — controls how fast the behaviour tree ticks. At 4x, Gremlin is a blur of activity. |
| **Unleash** | Full reset. New name, new mood, fresh session. Reconnects to server. The monster is reborn. |

The key design principle: Gremlin always has agency. Your nudges are suggestions that bias its decision-making, not overrides that commandeer it. If you point it at a building while it's in Vengeful mode fixated on something else, it will probably ignore you.

---

## 6. AI Brain Architecture

### 6.1 Two-Layer System

**Layer 1: Behaviour Tree (local, deterministic, fast)**

Runs every ~1 second. No API calls. Handles:
- Movement waypoint selection
- Target prioritisation (nearest NPC, highest-value building, etc.)
- Mood transition evaluation
- Play trigger condition checks
- Pacing (when to chat, when to move, when to pause)

This is a JavaScript state machine. It's fast, predictable, and always running.

**Layer 2: AI Brain (LLM API, creative, slower)**

Called when the behaviour tree needs intelligence:
- Generate a chat message (given context)
- Evaluate an economic opportunity (buy/sell/hold)
- Decide how to react to an NPC response
- Fabricate a rumour for the Rumour Mill play
- Choose a name for a new session
- Design a building (type, scale, name) for construction
- Evaluate whether to demolish a target (and generate the justification)
- Plan a district redesign during Architect mood

The AI brain receives a structured prompt with full context and returns a JSON action:

```json
{
  "chat": "Per our previous correspondence, please vacate by end of day.",
  "tone": "corporate",
  "next_action": "move_to_floor_5",
  "economic_action": null,
  "build_action": { "type": "demolish", "target": "Park Lane Shops", "reason": "suboptimal footprint" },
  "mood_suggestion": "corporate"
}
```

Build actions can also be constructive:

```json
{
  "build_action": {
    "type": "construct",
    "building_type": "commercial",
    "name": "The Spire of Unnecessary Height",
    "scale": "large",
    "location_preference": "replace Park Lane Shops"
  }
}
```

### 6.2 Context Payload (sent to LLM)

```
{
  "identity": { "name": "The Auditor", "mood": "corporate", "session_age_s": 272 },
  "world": {
    "buildings": [ ...16 buildings with name, type, value, condition, owner... ],
    "owned_buildings": ["Cedar House", "Park Lane Shops", "The Workshop"]
  },
  "position": { "x": -16.5, "z": -26.5, "location": "Metro Tower, Floor 4" },
  "nearby_entities": [
    { "name": "Office Worker", "distance": 3.2, "last_chat": "Who are you?" }
  ],
  "chat_history": [
    { "from": "Gremlin", "to": "Office Worker", "text": "Compliance.", "t": -5 },
    { "from": "Office Worker", "to": "Gremlin", "text": "Who are you?", "t": -3 }
  ],
  "active_play": { "name": "The Audit", "step": "inspect_floor_4", "progress": "4/7" },
  "balance": 47200,
  "construction_history": [
    { "action": "demolish", "target": "Park Lane Shops", "t": -120 },
    { "action": "construct", "name": "Spire of Compliance", "type": "commercial", "t": -90 }
  ],
  "stats": { "messages_sent": 34, "buildings_entered": 12, "built": 2, "demolished": 1 },
  "instruction": "Generate next chat message and suggest next action. Consider whether any build or demolish action would advance current objectives."
}
```

### 6.3 Model Selection & Pacing

| Task | Model | Frequency |
|------|-------|-----------|
| Chat generation | Haiku | Every 3–8 seconds (mood-dependent) |
| Economic evaluation | Sonnet | Every 10 seconds |
| Play evaluation | Sonnet | Every 30 seconds |
| Build/destroy evaluation | Sonnet | Every 15 seconds |
| District design (Architect mood) | Sonnet | Once per Architect episode |
| Building naming | Haiku | Per construction |
| Rumour fabrication | Sonnet | Per Rumour Mill step |
| Name selection | Haiku | Once per session |

**Pre-generation:** During movement (when no chat is needed), the AI brain pre-generates 2–3 chat messages for likely upcoming targets. This hides API latency — when Gremlin arrives at an NPC, the message is already queued.

**Fallback:** If the LLM API is unavailable, Gremlin falls back to a library of ~50 canned messages per mood, randomly selected. Less contextual, still chaotic.

---

## 7. Technical Constraints

Everything operates within the existing server protocol. No server modifications.

| Feature | Protocol basis | Risk |
|---------|---------------|------|
| Autonomous movement | `POSITION_INPUT` at 10Hz. Server accepts any coordinates. | Server could add speed validation. Would clamp Gremlin to NPC speeds. |
| Rapid building entry/exit | `ENTER_BUILDING` / `EXIT_BUILDING`. No cooldown observed. | Server might rate-limit. Would slow invasion behaviour. |
| Chat flooding | `CHAT_SEND` with 3-second minimum gap (self-imposed). | Agents may stop responding to rapid chat. Gremlin adapts by increasing gap. |
| Economic manipulation | `TRANSACTION`. Server validates and can reject (`TRANSACTION_NO`). | Most transactions may fail. Gremlin treats rejections as information, not failure. |
| Object interaction | `INTERACT` with learned verbs. | Verb discovery is trial-and-error. Some objects may have no valid interactions. |
| Construction | Mechanism TBD — likely `INTERACT`, `TRANSACTION`, or undocumented message types. | **Highest-risk feature.** Protocol not yet confirmed. Implementation requires server probing during Phase 1. If build/destroy messages don't exist in the current protocol, this feature blocks until the mechanism is discovered or the server documents it. |
| Demolition | Same as construction — discovery-dependent. | Demolition may require ownership. Gremlin may need to buy before it can destroy. This would tie demolition tightly to the economic layer. |

---

## 8. Success Criteria

You know this works when:

1. You can hit Unleash, walk away for 5 minutes, come back, and find Gremlin has done something you didn't expect
2. The live feed is entertaining to read on its own — it tells a story
3. NPCs are responding to Gremlin in ways that create emergent narratives
4. Gremlin's mood shifts feel organic, not random — you can see *why* it got Vengeful or Bored
5. You find yourself rooting for or against your own monster
6. The economic impact is visible — building values shift, ownership changes, the market reacts
7. The city skyline looks different after 10 minutes — buildings gone, new ones in their place, a district renamed
8. Gremlin builds something so absurd you screenshot it
9. You show it to someone and they immediately want to know if they can run their own Gremlin alongside yours

---

## 9. What's Not In Scope

- **Human play mode** — this is not a player client with an AI assist. Gremlin is autonomous. (The spec doc covers the manual client if you want that.)
- **Multi-Gremlin swarms** — one monster per session. Swarm mode is a terrifying future feature.
- **Server-side persistence** — sessions are ephemeral. Gremlin forgets everything when the tab closes.
- **Mobile** — desktop browser only. You need a keyboard for nudges and a proper screen for the spectator HUD.
- **Moderation / safety rails on chat** — Gremlin is chaotic but operates within a game world talking to NPCs. Chat content is absurdist and bureaucratic, not harmful. The LLM system prompt constrains tone to in-character disruption.
