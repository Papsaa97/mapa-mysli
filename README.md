# Mapa Mysli

**Hloubkový profil osobnosti a způsobu myšlení** – česká webová aplikace běžící 100 % lokálně v prohlížeči, bez registrace, paywallu a externího sledování.

## O aplikaci

Mapa Mysli propojuje psychometrický základ inspirovaný modelem HEXACO se dvěma osami způsobu uvažování a rozhodování do přehledného, čitelného a tisknutelného osobního reportu.

- **8 měřených bipolárních os:**
  1. **Poctivost a pokora** (Přímý a férový ↔ Strategický a ambiciózní)
  2. **Emoční reaktivita** (Klidný a odolný ↔ Citlivý a vnímavý)
  3. **Extraverze a energie** (Tichý pozorovatel ↔ Společenský tahoun)
  4. **Přívětivost v konfliktu** (Konfrontační a přímý ↔ Smířlivý a tolerantní)
  5. **Svědomitost a řád** (Spontánní a flexibilní ↔ Systematický a disciplinovaný)
  6. **Otevřenost a zvídavost** (Pragmatický realista ↔ Hledač nových myšlenek)
  7. **Kognitivní styl** (Analyticko-datový ↔ Intuitivně-celostní)
  8. **Tempo a vztah k riziku** (Opatrný stratég ↔ Odvážný experimentátor)
- **Dva režimy testu a ukázkový profil:**
  - **Rychlý profil:** 32 vyvážených tvrzení (4 na osu, cca 4 minuty).
  - **Hloubkový profil:** 64 vyvážených tvrzení (8 na osu, cca 10 minut).
  - **Ukázkový výsledek:** předvyplněná sada odpovědí procházející reálným výpočetním jádrem pro okamžité prozkoumání celého reportu.
- **Psychometrické skórování:** 5bodová Likertova škála s vyváženým podílem přímých a reverzně skórovaných položek, normalizace na 0–100 % a zařazení do pásem **Nízké** (0–39 %), **Vyvážené** (40–60 %) a **Vysoké** (61–100 %).
- **Výstupní report a nástroje:** syntetizovaný český archetyp (12+ archetypů), radarový graf a bipolární lišty, hloubkový rozbor všech os bez skrytých karuselů, detektor vnitřních kontrastů a synergií, silné stránky i výzvy s praktickými řešeními, vestavěný audio report přes Web Speech API (`cs-CZ`), čistý tisk do PDF (`@media print`) a export/import do Markdownu i JSONu.
- **100 % soukromí:** veškeré výpočty, ukládání rozpracovaného testu i historie výsledků běží lokálně v prohlížeči (`localStorage`), bez backendu, bez cookies třetích stran a s lokálně přibalenými českými fonty.

> **Upozornění:** Mapa Mysli slouží pro osobní sebereflexi, inspiraci a porozumění vlastním sklonům v myšlení a rozhodování. Nenahrazuje odbornou psychologickou ani lékařskou diagnostiku či péči.

## Lokální spuštění a testy

```bash
npm install
npm run dev        # vývojový server (http://127.0.0.1:5173)
npm run typecheck  # kontrola TypeScriptu (strict)
npm test           # jednotkové a UI testy (Vitest)
npm run build      # produkční build do složky dist/
npm run test:e2e   # E2E testy v prohlížeči (Playwright)
```

## Nasazení

Repozitář obsahuje připravenou konfiguraci `vercel.json` pro nasazení statické Vite SPA aplikace bez dalšího nastavení serveru.
