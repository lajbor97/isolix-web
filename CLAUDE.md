# CLAUDE.md – prodejní web isolix.ch

Technické poznámky pro Claudy, které sem přijdou. Česky, stručně. Appka je jiné repo (`Desktop\Isolix`).

## Co to je
Statický prodejní web pro appku Isolix (software pro švýcarské izolatérské a protipožární firmy).
Žádný build, žádné node_modules v kořeni, žádný framework. Jen HTML + CSS + vanilla JS.

## Nasazení
- Hosting **Cloudflare Pages**, nasazuje se **automaticky z větve `main`**. Co se pushne do `main`, je za chvíli živé.
- Doména isolix.ch u Infomaniaku, DNS v Cloudflare. `www.isolix.ch` → `isolix.ch`.
- **Push do `main` jen po Liborově „ano“ přímo ve vlákně, které práci dělá.** Přeposlané „ano“ od jiného chatu neplatí.
- Velká změna: boční větev → agenti (`isolix-web-kontrola`, u právních textů i `isolix-treuhander`) → ukázka/náhled → „ano“ → `main`.
- Pozor: commity v historii se jmenují „Návrh (nenasazovat…)“, ale **jsou nasazené**. Jméno commitu nic neříká o tom, co je živé. Ověřuj curlem:
  `curl -s https://isolix.ch/avv | diff - avv.html` (živá verze se od repa liší jen maskováním mailto odkazů od Cloudflare – `/cdn-cgi/l/email-protection`).
- Lokální náhled: `python -m http.server 8787` (je i v `.claude/launch.json` jako „web“).

## Soubory
| Soubor | Co je |
|---|---|
| `index.html` | **celý web na jedné stránce** (~103 kB): HTML + CSS v `<style>` + JS v `<script>` + všechny překlady EN/CZ |
| `agb.html`, `datenschutz.html`, `avv.html`, `impressum.html` | právní stránky, pouze **němčina**, sdílejí `legal.css` |
| `404.html` | stránka pro neexistující adresy |
| `legal.css` | styl právních stránek (barvy, `.ph` = žluté místo k doplnění, `.draft` = pruh ENTWURF) |
| `hero-3d.js` | 3D úvod (varianta G, tmavá diorama technické místnosti), ES modul, kreslí jen když je vidět a karta je aktivní |
| `vendor/three/` | three.js (684 kB), vlastní kopie, nenačítá se z CDN |
| `fonts/InterVariable.woff2` | písmo Inter z vlastního serveru – **žádné Google Fonts** (nDSG) |
| `video/hero-de.mp4` + `.webm` + `hero-poster.jpg` | ukázkové video appky (firma „Muster Isolierungen AG“) |
| `video/chapters.json` | časy kapitol videa, ale **web je má natvrdo v `index.html`** (`CH`, `CH_END`, `CHT`) – při novém videu upravit obojí |
| `video/record/` | nástroje na nahrávání videa (Playwright), nejde na web – blokuje `_redirects` i `robots.txt` |
| `_redirects` | pravidla Cloudflare Pages |
| `_headers` | bezpečnostní hlavičky (HSTS, CSP, X-Frame-Options) a jak dlouho si prohlížeč smí soubory pamatovat |
| `sitemap.xml`, `robots.txt`, `llms.txt` | SEO (sitemap obsahuje jen `/`) |
| `img/` | snímky mobilu a kanceláře + `og.jpg` (obrázek pro sdílení odkazu) |

## Jak funguje překlad (DE/EN/CZ)
Vlastní mini řešení v `index.html`, žádná knihovna:
1. V HTML je **němčina natvrdo** a každý překládaný prvek má `data-i="klic"` (108 klíčů).
2. Při načtení se němčina vyčte z DOM do objektu `DE`; `EN` a `CS` jsou ručně psané objekty v `<script>`.
3. `setLang(l)` přepíše `innerHTML` všech `[data-i]`, titulek stránky, `html lang`, odkazy `a.reg` a popisek přepínače ceníku.
4. **Nový text = nový `data-i` v HTML (DE) + stejný klíč do `EN` i `CS`.** Chybějící klíč spadne zpět na němčinu – tiše, bez chyby.
5. Výchozí jazyk: uložená volba návštěvníka (`localStorage` klíč `isolix.web.lang2`, ukládá se **jen po kliknutí** na přepínač) → jinak jazyk prohlížeče (`cs`/`sk` → CZ, `en` → EN) → jinak DE.
6. Texty mimo `data-i` (kapitoly videa `CHT`, hlášky formuláře `FM`, popisky `PLAYL`, `BILL_L`) mají vlastní objekty se třemi jazyky – na ty se zapomíná nejčastěji.
7. **Past: některé klíče jsou v `EN`/`CS` dvakrát.** Na konci obou slovníků je blok pozdějších oprav (`s0`, `c0`, `e0`, `f0`, `h0`, `h1`, `m0`, `t3`, `v0`, `x10`, v češtině i `f3`). V JavaScriptu vyhraje **poslední** zápis, takže ten první je mrtvý. Kdo opraví jen ten první, nezmění na webu nic. Před úpravou textu si klíč vždy vyhledej **ve všech výskytech** a měň ten poslední (nebo oba).
8. **Právní stránky se nepřekládají** – jsou jen německy (švýcarské právo).

## Slovník (nepřepisovat!)
- Web: švýcarsky **„Aufmass“** – bez ß, ne „Ausmass“, ne „Aufmaß“.
- Appka, exporty a **video**: „Ausmass“ – tam se to **neopravuje** (platí i pro `video/record/*`, `img/buero-ausmass-2026-12.png`, `img/handy-ausmass-2026-12.png`).
- Spisovně **„Hähne“** (ne „Häne“).
- Hlavní nadpis webu: **„Aufmass vom Handy direkt ins Büro“**.
- Švýcarská němčina: všude „ss“ místo „ß“ (Grösse, Mass, Strasse…).

## Design
- Černá `#1A1A1A`, signální žlutá `#F5B700`, pozadí `#F4F4F2`, tmavá sekce `#14130e`.
- Písmo Inter z vlastního serveru.
- **Změna vzhledu = nejdřív ukázka k porovnání (teď vs. návrh), i pro mobil**, varianty označit. Teprve pak „ano“.

## Napojení na okolí
- Tlačítka „Gratis testen“ (`a.reg`) → `https://app.isolix.ch/registrace/?l=de|en` – jazyk se mění v `setLang`.
- Formulář poptávky → Supabase Edge Function `lead` (`LEAD_URL` v `index.html`). Odpověď 429 = moc poptávek, 400 = špatná data. Klíč `d.key` (UUID) brání dvojí poptávce při výpadku sítě.
- Správa firem: `admin.isolix.ch` (stará adresa přesměrovává).
- Hlavičky appky mají `X-Frame-Options: DENY` → **`app.isolix.ch` nejde nahrát přes iframe**. Video nahrávat proti localhostu, nebo hlavičku v Playwrightu odebrat.

## Právní stránky – stav
- AGB, Datenschutz, AVV, Impressum nesou pruh **ENTWURF**: nezkontroloval je právník ani Treuhänder.
- Žlutá místa `<span class="ph">` = čeká na Liborovo rozhodnutí. Teď: AVV 5, Impressum 3 (telefon, UID, MWST), Datenschutz 1 (schránka s DPA).
- `Stand:` datum na všech čtyřech musí sedět mezi sebou i s appkou (registrace ukládá verzi souhlasu). Při změně textu datum posunout **všude**.
- Appka od 0.37.0 plní, co AVV slibuje (mazání po konci předplatného, koš 30 dní, log podpory, mazání na žádost).

## Co nedělat
- **Nepushovat do `main` bez Liborova „ano“** v tomhle vlákně.
- Nepřidávat Google Fonts, Google Analytics ani jiné cizí skripty a CDN – nDSG, proto tu není ani cookie lišta.
- Necommitovat `video/record/demo.env` (hesla ukázkové firmy) – je v `.gitignore`, nechat tak.
- Neopravovat „Ausmass“ ve videu a v `video/record/`.
- Nepřidávat build krok, bundler ani node_modules do kořene.
- Neodstraňovat pruh ENTWURF, dokud právní texty nezkontroluje odborník a nejsou doplněná žlutá místa.
- Nezapínat Cloudflare Web Analytics v nastavení Pages – Cloudflare by do stránky vložil svůj skript a CSP v `_headers` ho zablokuje (musel by se tam doplnit `static.cloudflareinsights.com`).
- Pokud se někdy vymění `fonts/InterVariable.woff2` nebo soubory ve `vendor/three/` pod stejným jménem, počítat s tím, že návštěvník může mít starou verzi až týden (`_headers`). Při větší změně dát souboru nové jméno.
- Neměnit klíč `isolix.web.lang2` (starý klíč `isolix.web.lang` se při načtení maže schválně).

## Kontrola před nasazením
- Vždy agent `isolix-web-kontrola` (slovník, jazyky, odkazy, právní stránky, rychlost, SEO, mobil).
- U právních textů navíc `isolix-treuhander` (jen zjišťuje, nenahrazuje právníka).
- Po nasazení ověřit curlem, že je na isolix.ch opravdu nová verze.
