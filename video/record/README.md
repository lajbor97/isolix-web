# Hero video pro isolix.ch

Krátké video (38.5 s, 1280×800 = 16:10, světlé, bez zvuku, smyčka) z appky Isolix: kancelář + mobil v jednom záběru.
Pro kartu v úvodu webu (návrh 3). Štítky kapitol ve videu nejsou – dává je web podle `../chapters.json`
(1 Baustellen · 2 Ausmass · 3 Arbeitszeit · 4 Brandschutz, začátky a délky v sekundách).
Data jsou VYMYŠLENÁ – ukázková firma „Muster Isolierungen AG“ v produkční Supabase.

## Soubory
- `../hero-de.mp4`, `../hero-de.webm`, `../hero-poster.jpg` – výstup; `../chapters.json` – časy kapitol (po novém záznamu přepočítat)
- `stage.html` – „scéna“: světlé pozadí, kancelář + mobil (iframy app.isolix.ch), žluté značky ťuknutí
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
