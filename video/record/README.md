# Hero video pro isolix.ch

Krátké video (35 s, bez zvuku, smyčka) z appky Isolix: mobil (Mitarbeiter-App) + kancelář.
Data jsou VYMYŠLENÁ – ukázková firma „Muster Isolierungen AG“ v produkční Supabase.

## Soubory
- `../hero-de.mp4`, `../hero-de.webm`, `../hero-poster.jpg` – výstup, použité v `index.html` (hero vpravo)
- `stage.html` – „scéna“: tmavé pozadí jako hero, kancelář + mobil (iframy app.isolix.ch), štítky kapitol
- `record.mjs` – Playwright proklikne 4 kapitoly a nahraje snímky (CDP screencast) do `out/frames`
- `cut.mjs` – ffmpeg: snímky → MP4 (H.264) + WebM (VP9) + poster
- `demo-seed.sql` / `demo-unseed.sql` – založení / smazání ukázkové firmy (hesla nejsou v gitu)
- `demo.env` – přístupy ukázkové firmy (NENÍ v gitu, jen lokálně)

## Znovu nahrát
```
cd video/record
npm install
node record.mjs        # potřebuje Google Chrome a demo.env
node cut.mjs           # potřebuje ffmpeg (winget install Gyan.FFmpeg), případně FFMPEG=cesta
```
Skript si na začátku i na konci po sobě uklidí řádek Ausmass z videa a dnešní den v Arbeitszeit.
