CHAOS RACE 3D V4.0 — VERTICAL CIRCUITS

GitHub: Extract this ZIP and upload the enclosed ChaosRace3D_GitHub folder to the repository root. Do not upload the ZIP or an extra parent folder.
Render Root Directory: ChaosRace3D_GitHub (or the exact repository path containing server.py and requirements.txt).
Build Command: pip install -r requirements.txt
Start Command: python server.py
Health Check: /health

14 courses, 23 platforms each, 9 hazard types. Height changes require jumps. WebGL renderer is bundled as source; no CDN required. CPU fallback is simpler and may show sorting artifacts. Use Auto graphics on normal hardware. WASD/arrow keys, Space jump, R checkpoint, Q/E or drag camera, F reset camera. Select a lobby, invite by nickname or share room code. Endless mode rotates maps automatically.

Local Windows: START_WINDOWS.bat, then http://localhost:8080. For players on other networks use the existing hosted service, administered by the authorized account holder.

Tests: syntax; 308 unobstructed platform transitions; 478 hazards checked at sample times; 3824 client/server collision comparisons; two WebSocket sessions. Full graphical browser test was blocked by the test environment. No FPS guarantee or full-course playthrough with obstacles. 
