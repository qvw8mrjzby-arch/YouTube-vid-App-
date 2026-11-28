# SOG Cut

Video-Editor im Browser – für YouTube, Shorts und Reels. Läuft auf iPad, iPhone und PC, ohne Installation und ohne Upload: alle Clips bleiben auf deinem Gerät.

**Öffnen:** https://qvw8mrjzby-arch.github.io/YouTube-vid-App-/

## Was es kann

- Clips und Fotos importieren, teilen, trimmen, umsortieren, Tempo, Lautstärke
- Looks (Gym Dark, Cinematic, S/W …) und Anpassen: Helligkeit, Kontrast, Sättigung, Temperatur, Vignette
- Zuschnitt, Zoom und Position (z. B. Querformat → Shorts), Ein-/Ausblenden
- Texte mit Schriften und Animationen, Musikspur mit Blenden, Musik-Bibliothek
- **Transform direkt in der Vorschau:** verschieben, skalieren, drehen (Griff + zwei Finger), Einrasten an der Mitte, Spiegeln, Deckkraft
- **Keyframes** (◆) für Position, Größe, Drehung und Deckkraft
- **Überlagern:** zweite Bildebene für Bild-in-Bild, B-Roll, Logos und Sticker (auch transparente PNGs)
- Unscharfer Hintergrund bei Balken, Standbild, Ersetzen, Look kopieren/einfügen, Text-Animationen Bounce und Schreibmaschine
- Formate 16:9, 9:16, 4:5, 1:1
- Export als MP4 in 1080p, 2K und 4K, 30 oder 60 fps – mit **Turbo-Export**: Bilder werden direkt aus den Dateien hardware-dekodiert (H.264/HEVC), bildgenau und unabhängig von Echtzeit
- **Social & KI:** SOG Agent macht aus langen Videos fertige 9:16-Shorts (Gemini sieht und hört das Video, schreibt Hooks, Captions, Hashtags und Untertitel; alternativ Claude oder ohne KI)
- **YouTube-Video automatisch schneiden:** Pausen und Versprecher raus, Kapitel, Titel-Ideen (Gemini oder lokal per Stille-Erkennung)
- **Kanal-Statistik:** beste und schwächste Uploads, Zuschauerbindung, Abos pro Video, 28-Tage-Zahlen, KI-Coach (YouTube Analytics API)
- Editor-KI: Untertitel auf Knopfdruck, Stille entfernen, Beat-Schnitt, Zoom-Punch; Übergänge (Blitz, Zoom, Shake); Voiceover-Aufnahme
- Live-Status in den Jarvis-HUD-Ordner (PC)
- **Sync über Google Drive** zwischen iPad und PC, alternativ Paketdatei (.sogcut)

## Als App installieren

- **iPad/iPhone:** in Safari öffnen → Teilen → „Zum Home-Bildschirm“
- **PC:** in Chrome oder Edge öffnen → in der Adressleiste „App installieren“

## Technik

Reines HTML/JS ohne Server. Vorschau mit WebGL, Export über WebCodecs (H.264 + AAC) mit eigenem MP4-Muxer (`mux.js`) und eigenem MP4/MOV-Leser (`demux.js`) für den Turbo-Export, Fallback über MediaRecorder. Daten in IndexedDB, offline über Service Worker.
