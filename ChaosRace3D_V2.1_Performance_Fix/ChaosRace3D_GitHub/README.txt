CHAOS RACE 3D — V2.1 PERFORMANCE FIX

GitHub: Den INHALT dieses Ordners in den bereits vorhandenen Ordner ChaosRace3D_GitHub hochladen, nicht nochmals den ganzen Ordner. Commit changes. Render-Einstellungen bleiben unverändert. Nach dem Deploy Strg+F5 drücken.
Oben rechts muss V2.1 erscheinen. TURBO ist die Standardgrafik und nutzt eine vereinfachte 3D-Projektion auf Canvas. Auto und die anderen Qualitätsstufen verwenden WebGL (sofern verfügbar). WebSocket-Verbindung: WS; HTTP ist der Rückfallmodus.
Neu: Sofortige lokale Tasteneingabe, konstante Physik-Zeitschritte, weniger Netzwerknachrichten, direkte Kamera, 14 überarbeitete Strecken mit ebenen Plattformen und kürzeren Sprunglücken. Alle Lobby- und Rotationsfunktionen bleiben erhalten.

CHAOS RACE 3D — V2.0 / CHAOS UPDATE
====================================

UPDATE DER BESTEHENDEN RENDER-WEBSITE
1. ZIP entpacken. Das GitHub-Repository öffnen und in den bereits vorhandenen
   Ordner ChaosRace3D_GitHub wechseln.
2. Add file -> Upload files. Den INHALT des neuen Ordners ChaosRace3D_GitHub
   (nicht den Ordner selbst) einschließlich web hineinziehen.
3. Commit changes. Render sollte den neuen Commit automatisch deployen.
4. Falls nicht: mit der berechtigten Lehrkraft in Render -> Manual Deploy ->
   Deploy latest commit. Sobald Live erscheint, Website mit Strg+F5 neu laden.
5. Root Directory: ChaosRace3D_GitHub (unverändert)
   Build Command: pip install -r requirements.txt
   Start Command: python server.py
   Health Check Path: /health (optional)
Der bisherige öffentliche Link bleibt bei demselben Render-Service bestehen.
Alte Lobbys/Sitzungen werden beim Neustart nicht übernommen. Namen sind
Spitznamen, keine dauerhaften Accounts. Private Lobbys über Einladung.

LOKAL STARTEN
Python installieren, falls noch nicht vorhanden. START_WINDOWS.bat ausführen.
Das Skript installiert die benötigte aiohttp-Bibliothek, wenn sie fehlt.
Browser: http://localhost:8080. LAN-Adresse wird im Serverfenster angezeigt.

STEUERUNG
WASD/Pfeiltasten = relativ zur Kamera laufen; Leertaste = springen.
Maus auf der Spielfläche ziehen oder Q/E = Kamera drehen; F = Kamera ausrichten.
R = am letzten Checkpoint neu starten. Touch-Steuerung ist vorhanden.
Grafik: Auto passt die Auflösung an, Low/Medium/High sind manuell wählbar.
FPS = Grafikrate, ms = Netzwerk-Rundlaufzeit, WS = WebSocket (HTTP ist Fallback).

NEU IN V2.0
14 Strecken, 17–20 Plattformen pro Strecke, 23–29 Hindernisse.
Sieben Hindernisarten: Drehbalken, seitliche Blöcke, Kugeln, Hürden,
Hubblöcke, bewegliche Tore, feste Bumper.
Endlosmodus standardmäßig aktiv. Alle Spieler im Ziel ODER Zeitlimit ->
6 Sekunden Rangliste -> neue Map. Alle 14 Maps werden gemischt, ohne
unmittelbare Wiederholung; optional 1–14 Runden mit Gesamtsieger.
Strecken haben 150–240 Sekunden Zeitlimit; Punkte bleiben im Turnier erhalten.
Serverseitige Physik, lokales Vorhersagen der Eingaben, WebSocket-Updates,
Interpolation anderer Spieler, WebGL2/1-Instancing und Sichtweitenbegrenzung.
Grafik bleibt stilisierte 3D-Grafik, nicht fotorealistisch.

TESTS
Python/JS Syntax, Strecken-Geometrie, 40 Map-Wechsel, beide Auslöser des
Rundenendes, zwei getrennte WebSocket-Spielersitzungen (Login, Einladung,
Beitritt, Start, Bewegung, Synchronisierung, Host beendet Rennen).
Die grafische Browser-Testumgebung blockierte WebGL; echte FPS und
24-Spieler-Last auf Render sind nicht verifiziert. Hardwarebeschleunigung
im Browser muss verfügbar sein. Der kostenlose Server kann weiterhin
Netzwerklatenz und Leistungsgrenzen haben.
