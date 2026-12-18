CHAOS RACE 3D V5.0 — EXTREME CIRCUITS

WHAT CHANGED
- 14 redesigned, compact courses, roughly 149–162 metres each.
- 12 platform sections per course (previous version: 25 including start).
- Three higher difficulties: Schwer, Extrem, Albtraum.
- 210 obstacle installations: rotating crossbars, moving wall openings,
  alternating piston bars, slalom blocks, oncoming rollers, swinging hammers,
  single spin beams and iris shutters.
- Narrower platforms, larger gaps, varied heights, four checkpoints including
  the finish platform. Time limits: 105/120/135 seconds.
- New native WebGL shaders: real directional shadow maps on high settings,
  procedural atmosphere/clouds/stars, metallic highlights and surface textures,
  mountain and glass-building environments, more detailed runner suits.
- Improved CPU opponents, collision parity, and a simpler fallback graphics
  mode. Phone/tablet touch layout remains jump LEFT, analog joystick RIGHT.
- Original lobby, invitation, round rotation and 24-player protocol retained.
- Python is the server. 3D rendering runs on the browser using WebGL.

LOCAL WINDOWS TEST
Extract the ZIP. Open the inner ChaosRace3D_V5.0 folder containing server.py.
Double-click START_WINDOWS.bat, then visit http://localhost:8080.
WASD / arrows, Space jump, R restart at checkpoint, Q/E or drag camera,
F reset camera. Select graphics quality from the HUD if needed.
Project root is the folder containing server.py, requirements.txt, and web/.
The existing host configuration is carried over for compatibility; the
authorized host administrator can use that project root.

TESTS
python tests/test_game.py
- All 14 complete simulated bot races reached the goal within the time limit.
- 154 adjacent jump transitions validated; hazard geometry valid across time.
- 3,528 browser/server hazard geometry and collision comparisons passed.
- EGL OpenGL ES 3 compiled, linked and rendered the shaders, meshes and shadow
  pass without GL errors. This is a software-rendered test, not a GPU benchmark.
- A full interactive browser run, actual mobile GPU FPS, large online lobbies,
  and live server redeployment have NOT been tested.
- Difficulty is newly tuned: the simulated bots take different routes than humans.

- Local two-client WebSocket test passed: logins, invitation, settings, countdown and synchronized movement.
