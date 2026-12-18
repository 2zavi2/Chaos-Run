CHAOS RACE 3D V6.1 — OVERDRIVE

V6.1 BUGFIX UPDATE
- Unified HTTP API responses and explicit JSON/media/status validation.
- Friendly handling for reverse-proxy HTML, bad JSON, wrong URLs, timeouts,
  and incompatible client/server versions. Startup can be retried.
- Recoverable sessions, duplicate-login protection, HTTP fallback, socket
  reconnect and stale packet/input rejection.
- Room simulation fault isolation, simulation health check and no-store assets.
- Defensive profile/record parsing and graphics failure handling.
- V6.0 gameplay retained.

GAMEPLAY
- All 14 compact V5.0 courses retained and extended with risk/reward shortcuts.
- Oscillating moving decks, collapsing decks that warn for 0.85 s and restore
  after 4.2 s, and randomized hazard timing each round, synchronized by server.
- Dash / dive with 1.65-second cooldown. Shift or the mobile HECHT button.
- Normal racing and knockout modes. In knockout, the bottom third (at least
  one) are eliminated each round until only one racer remains, or round cap.
  Eliminated and finished players can spectate the remaining racers.
- Host can choose all, Schwer, Extrem or Albtraum maps and round count.
- Live full leaderboard (L), and spectator previous/next controls.
- 12 skins, including free Barebot exposed metal robot; Chrome, Phantom and
  Champion unlock after 1, 3 and 5 round victories. Four victory poses.
- Browser-local personal bests, finish/win/fall counters, personal best ghosts.
- Custom face picture: choose JPG/PNG/WebP/GIF; image is cropped to 160px and
  shown as a camera-facing billboard above your character. Stored in the
  browser only, never sent to the server or other players. You can remove it.
- Reconnect via existing session token; the server retains disconnected
  players for up to 240 seconds. A host/server restart loses the active room.
- Weather (rain, storm, snow, dust, embers), varying lighting, animated map
  preview, landing dust and impact sparks. High graphics: shadow map,
  glow/bloom, dash radial blur, more detailed models and biome landmarks.
- Adaptive render scale, distance and geometric LOD; separate graphics and
  effects options; CPU fallback. Character animations are procedural poses,
  not a full body physics simulation. Ghosts and stats are browser-local.

CONTROLS
PC: WASD or arrows, Space jump, Shift dive, R restart from checkpoint,
Q/E or drag camera, F reset camera, L live leaderboard.
Phone/tablet: Jump and dive on the LEFT, joystick on the RIGHT. 
Use the graphics menu if your device runs slowly.

LOCAL START
Extract the ZIP and open the single inner folder ChaosRace3D_V6.1, which
contains server.py, requirements.txt, web/ and tests/.
On Windows run START_WINDOWS.bat, then visit http://localhost:8080.
The Python server and browser renderer are self-contained; aiohttp supports
WebSockets, with earlier HTTP fallback retained. Existing deployment config is
retained for an authorized host administrator. No image/CDN downloads needed.

VALIDATION (V6.1)
python tests/test_game.py
python tests/test_v6.py
python tests/test_api.py
node tests/test_client.cjs

Passed during development:
- All 14 original and 14 variable-timing complete simulated races.
- 154 adjacent jumps and goal tests. Moving floor carry, dash, collapsing
  deck and knockout regressions.
- Real local HTTP + WebSocket and HTTP-only integration: malformed requests,
  JSON error responses, version headers, two logins, retry after interrupted
  login, private-room invitation, invalid permissions, robot, pose setting,
  race start, input sequence validation, socket reconnect and lobby recovery.
- Node browser API/DOM/Canvas mock with actual local HTTP server: the exact
  HTML/JSON login failure is reproduced, failure messages are checked, login
  retry succeeds, corrupt stored profiles are recovered, lobby/race/input
  tested. Syntax checks of every JS file and Python server.
- Fault isolation tested with an intentionally failing room simulation.

Not verified: full real-browser or deployed-host session, actual mobile/PC
GPU FPS, 24 concurrent players online, every random timing, or picture-file
selection in a real browser. Python test environment used aiohttp 3.14.5;
requirements.txt retains the project's existing aiohttp 3.13.3 pin.
The application cannot control HTML errors returned by an external proxy,
but the browser now reports those errors without attempting JSON parsing.
All game assets and the backend must be served from the same origin.
The project root is the directory containing server.py.
