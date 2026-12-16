CHAOS RACE 3D V4.2.1 — IMPACT CIRCUITS

GitHub: Extract this archive. The folder you upload must directly contain server.py, requirements.txt and web/. Do not upload the ZIP or an extra parent folder. With the default Windows extraction of ChaosRace3D_V4.2.1.zip, upload the extracted ChaosRace3D_V4.2.1 folder at repository root.
Render Root Directory: ChaosRace3D_V4.2.1 (if using the default folder name above); otherwise the exact repository path to server.py.
Build Command: pip install -r requirements.txt
Start Command: python server.py
Health Check: /health

14 courses, 350 platforms, 604 obstacles, 13 hazard types. Narrower lanes, incoming obstacles, moving block gaps, swinging hammer heads, overhead presses, raised jumps. Obstacles and hit detection use shared geometric definitions on browser and server. One-second animated knockdown and recovery with a brief protection window. Falling off the course returns to the checkpoint. Character animation is articulated and procedural, not full ragdoll simulation. WebGL graphics are self-contained; CPU fallback is simpler and has a tiled painter renderer. Use Auto graphics on normal hardware.
WASD/arrow keys, Space jump, R checkpoint, Q/E or drag camera, F reset camera. Invite by nickname or room code. Endless mode rotates maps automatically.
Windows local: START_WINDOWS.bat, then http://localhost:8080. For other networks use the existing hosted service, administered by the authorized account holder.

Checks: 336 unobstructed transitions; 8124 browser/server geometry and hit comparisons; impact/recovery on a flat deck; two real local WebSocket sessions with invite, lobby, race and synchronized movement; CPU rendering of standing and recovery poses in Chromium. Syntax checked. WebGL and a complete browser-to-server playthrough are blocked by this environment; full obstacle course balance, online FPS and 24-player load not verified.

V4.2.1: mobile analog joystick rechts, Sprung links; Zieltrigger ohne Pflicht-Checkpoint, auch bei Sprung ueber Ziellinie.
