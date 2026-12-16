CHAOS RACE 3D | Multiplayer Edition 1.0
=====================================

SCHNELLSTART (Windows, Python 3.9 oder neuer)
1. ZIP vollständig entpacken. Nicht direkt aus dem ZIP starten.
2. START_WINDOWS.bat doppelklicken. Alternativ Terminal im Ordner öffnen
   und `python server.py` ausführen. In Thonny: server.py öffnen und F5.
3. Auf dem Host-PC http://localhost:8080 öffnen. Andere Spieler im gleichen
   LAN öffnen die zweite URL, die im Serverfenster angezeigt wird.
4. Jeder wählt einen eigenen Nickname. Host: Lobby erstellen, Nicknames
   eingeben und einladen, oder den fünfstelligen Lobby-Code teilen.
   In einer privaten Lobby ist eine Einladung erforderlich.
5. Map, Rundenzahl und optionale Bots auswählen, Rennen starten.
   Serverfenster während des Spiels geöffnet lassen.

NETZWERK: Die LAN-Adresse funktioniert nur, wenn sich die Geräte gegenseitig
im selben Netzwerk erreichen können. Schulnetze trennen Geräte oft voneinander.
Nur mit Erlaubnis der Schule/IT verwenden. Keine Firewall abschalten oder
Schulsperren umgehen. Wenn es nicht geht, öffentliche Hosting-Variante nutzen.

ONLINE (optional; alle Spieler öffnen nur dieselbe HTTPS-Website)
GitHub Pages allein reicht NICHT: Multiplayer benötigt server.py.
Mit einem geeigneten Hostingkonto (ggf. mit Eltern/Lehrkraft) kann z.B. Render
verwendet werden. Die gesamte entpackte Ordnerstruktur in ein GitHub-Repository
hochladen: server.py, requirements.txt, render.yaml und den Ordner web/.
Auf https://dashboard.render.com/ einen Web Service aus dem Repository erstellen.
Runtime Python; Build Command: pip install -r requirements.txt
Start Command: python server.py; Free Plan falls verfügbar.
Nach erfolgreichem Deploy die angezeigte onrender.com-Adresse teilen.
Die Datei render.yaml bietet alternativ eine Blueprint-Konfiguration.
Kostenlose Dienste können schlafen/Limitierungen haben; nicht für Produktion.
Der Server ist nicht von ChatGPT gehostet. Keine Portweiterleitung nötig.

STEUERUNG: WASD / Pfeiltasten, Leertaste = springen, R = letzter Checkpoint.
Auf Touchgeräten erscheinen Richtungstasten und JUMP. Beim ersten Fall
wird man automatisch zum letzten Checkpoint gesetzt. Checkpoints in Reihenfolge
berühren; Ziellinie erreichen. 110 Sekunden pro Runde. Punkte nach Platzierung.
Bis zu sechs Runden, sechs verschiedene Maps, acht Skins, bis zu acht Bots,
maximal 24 Spieler einschließlich Bots pro Lobby (nicht unter Volllast getestet).
Host kann Spieler entfernen und nach dem Turnier wieder zur Lobby wechseln.

TECHNIK: Python-Standardbibliothek, HTML/CSS/JavaScript, natives WebGL.
Keine CDN-Abhängigkeiten, keine externen Assets, keine Bibliothek zu installieren.
Server berechnet Bewegung, Checkpoints, Kollisionen, Zeit und Punkte.
Gast-Nicknames sind keine verifizierten Benutzerkonten. Keine Passwörter.
Lobbys und Ergebnisse werden im Arbeitsspeicher gespeichert und gehen beim
Neustart verloren. Browser-Session läuft nach etwa 100 s Inaktivität ab.
Für private Spiele nur mit bekannten Personen teilen. Kein Produktionsserver.

DESKTOP-VERKNÜPFUNG: Rechtsklick START_WINDOWS.bat -> Weitere Optionen anzeigen
-> Senden an -> Desktop (Verknüpfung erstellen).
Oder Ziel: "C:\Pfad\ChaosRace3D\START_WINDOWS.bat"
Ausführen in: "C:\Pfad\ChaosRace3D" (beide Pfade an tatsächlichen Ort anpassen)
Name: Chaos Race 3D - Server
Optional: Website als Browser-Verknüpfung hinzufügen.
