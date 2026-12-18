CHAOS RACE 3D V6.0 — OVERDRIVE

NEW GAMEPLAY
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
Extract the ZIP and open the single inner folder ChaosRace3D_V6.0, which
contains server.py, requirements.txt, web/ and tests/.
On Windows run START_WINDOWS.bat, then visit http://localhost:8080.
The Python server and browser renderer are self-contained; aiohttp supports
WebSockets, with earlier HTTP fallback retained. Existing deployment config is
retained for an authorized host administrator. No image/CDN downloads needed.

VALIDATION
python tests/test_game.py
python tests/test_v6.py
- 14 original and 14 variable-timing complete simulated races completed.
- 154 adjacent jumps checked, moving floor carry/dash/collapse/knockout
  regressions passed, 588 browser/server prediction cases matched.
- Local WebSocket integration: two logins, invitation, robot, pose setting,
  mode selection, dive command, disconnect/reconnect to same race.
- JS client bootstrap and menu/lobby/countdown/race/spectator/results
  exercised against a mocked DOM and GL API.
- GLSL compiled/linked in Mesa EGL OpenGL ES 3; actual offscreen scene,
  shadow framebuffer and postprocessing executed with no GL error.
- Visual inspection surfaced a low start arch occluding the camera; removed
  overhead beam and raised finish arch; added camera obstacle checks.
- Not verified: full interactive real-browser session, actual phone/PC GPU
  FPS, 24 concurrent players online, every random timing, deployed site,
  or actual photo-file selection in a browser. Stats/skin unlocks are
  local convenience features, not an authenticated anti-cheat system.
