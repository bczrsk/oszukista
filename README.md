# 🎭 OSZUKISTA — imprezowa gra multiplayer

Wszyscy znają tajne hasło… prawie wszyscy. Gracze podają skojarzenia, dyskutują, głosują i próbują zdemaskować Oszukistę, zanim ten odgadnie hasło.

**Stack:** React 18 + TypeScript + Tailwind CSS + Framer Motion (klient) · Node.js + Express + Socket.IO (serwer) · trwały zapis pokoi w pliku JSON.

## Szybki start (lokalnie)

```bash
npm install
npm run dev
```

- Klient: http://localhost:5173 (Vite, proxy do serwera)
- Serwer gry: http://localhost:3001 (Socket.IO + `/api/health`)

Każda karta przeglądarki to osobny gracz — możesz otworzyć 3 karty i zagrać sam ze sobą.
Do testów w pojedynkę są też boty, które łączą się przez prawdziwy Socket.IO:

```bash
npm run bots -- KOD_POKOJU 3
```

### Gra ze znajomymi w tej samej sieci Wi-Fi
`npm run dev` wypisuje adres „Network” (np. `http://192.168.0.100:5173`). Znajomi wchodzą na niego z telefonów.

### Gra przez internet bez wdrażania (tunel)
```bash
npm run build
npm start                      # serwer + gotowa aplikacja na porcie 3001
npx cloudflared tunnel --url http://localhost:3001
```
Cloudflare poda publiczny adres `https://….trycloudflare.com` — wyślij go znajomym (link zaproszenia z lobby też będzie działał).

## Wdrożenie (stały adres w internecie)

Gra potrzebuje **stale działającego serwera Node.js z WebSocketami** — nie zadziała na hostingu „serverless” (np. sam Vercel/Netlify). Nie są potrzebne żadne klucze API.

**Render.com (darmowy plan):**
1. Wrzuć projekt do repozytorium GitHub.
2. Na render.com: *New → Blueprint* i wskaż repozytorium (użyje `render.yaml`) — albo *New → Web Service* z poleceniami:
   - Build: `npm ci --include=dev && npm run build`
   - Start: `npm start`
3. Po chwili dostaniesz adres `https://oszukista-xxxx.onrender.com`.

> Darmowy plan Render usypia serwer po ~15 min bez ruchu (pierwsze wejście trwa wtedy ~30 s) i nie ma trwałego dysku — po restarcie pokoje znikają. Na stałe granie wybierz płatny plan z dyskiem i ustaw `DATA_FILE=/var/data/rooms.json`.

**Railway / Fly.io / VPS:** użyj dołączonego `Dockerfile` (port z zmiennej `PORT`, domyślnie 3001).

**Osobny frontend i backend** (opcjonalnie): zbuduj klienta z `VITE_SERVER_URL=https://twoj-serwer` i ustaw na serwerze `CORS_ORIGIN=https://twoj-frontend`.

### Zmienne środowiskowe
| Zmienna | Domyślnie | Opis |
|---|---|---|
| `PORT` / `SERVER_PORT` | 3001 | port serwera |
| `DATA_FILE` | `data/rooms.json` | plik z zapisem pokoi |
| `CORS_ORIGIN` | (wszystkie) | dozwolone originy, po przecinku |
| `VITE_SERVER_URL` | (ten sam adres) | adres serwera dla klienta (czas budowania) |

## Testy

```bash
npm run test:e2e    # uruchamia prawdziwy serwer i 5+ niezależnych klientów Socket.IO
npm run typecheck
```
Test sprawdza m.in.: tworzenie/dołączanie (kod, wielkość liter, zajęty nick), wyrzucanie i uprawnienia gospodarza, **prywatność ról** (hasło nie trafia do Oszukisty, nikt nie dostaje listy Oszukistów), kolejkę skojarzeń, blokadę podwójnej odpowiedzi i zdradzenia hasła, tajne głosowanie (brak głosu na siebie, brak podwójnego głosu, wyniki ukryte), remis → dogrywka → ponowny remis, wskazanie niewinnego, odgadnięcie hasła z literówką, rozłączenie i powrót, przekazanie korony po wyjściu gospodarza, „Zagraj ponownie”, zakaz pomijania dyskusji przez gospodarza, pomijanie głosu, tajny strzał Oszukisty (pudło niewidoczne dla innych, jedna próba, trafienie kończy rundę).

## Zasady i mechanika

1. **Rozdanie ról** — animowana karta do odkrycia; hasło dostają tylko zwykli gracze. Opcjonalnie Oszukista widzi kategorię.
2. **Skojarzenia** — w pełni losowa kolejność niezależna od ról (Oszukista może być na dowolnym miejscu, więc pozycja nic nie zdradza), limit czasu na turę, 1–3 kolejki. Serwer odrzuca skojarzenia zdradzające hasło.
   - **Tajny strzał:** Oszukista może raz na rundę, w swojej turze lub w trakcie dyskusji, spróbować odgadnąć hasło. Trafienie natychmiast kończy rundę jego zwycięstwem. Pudło widzi tylko on — serwer nie wysyła wtedy innym graczom żadnej aktualizacji; strzał ujawnia się dopiero w podsumowaniu. Po pudle Oszukista nadal ma „ostatnią szansę”, jeśli zostanie zdemaskowany.
3. **Dyskusja** — licznik; kończy się wcześniej tylko wtedy, gdy wszyscy są gotowi. Gospodarz nie może przejść od razu do głosowania.
4. **Głosowanie** — tajne; można też **pominąć głos**. Wyniki dopiero po głosach wszystkich lub po czasie. Remis → dogrywka między remisującymi; ponowny remis, brak głosów → wygrywa Oszukista. Gdy pominięcia mają co najmniej tyle głosów co najczęściej wskazany gracz, nikt nie odpada i **gra toczy się dalej z tym samym hasłem**: kolejna kolejka skojarzeń, dyskusja i nowe głosowanie.
5. **Ostatnia szansa** — zdemaskowany Oszukista zgaduje hasło (tolerancja drobnych literówek i polskich znaków).
6. **Podsumowanie** — zwycięzca, hasło, Oszukista, wszystkie głosy i skojarzenia, ranking i statystyki; po ostatniej rundzie podium i „ZAGRAJ PONOWNIE”.

**Punkty:** wygrana graczy +1, trafny głos +1 · wygrana Oszukisty +2, odgadnięcie hasła +1.

**Ustawienia gospodarza:** liczba Oszukistów (1–3, zależnie od liczby graczy: 3–5 → 1, 6–8 → 2, 9–12 → 3), czas skojarzenia, dyskusji i głosowania, liczba rund, kolejki skojarzeń, poziom trudności, kategorie (9 kategorii + Losowe, 540 haseł), podpowiedź dla Oszukisty.

## Bezpieczeństwo i stabilność
- Cała logika i walidacja po stronie serwera; klient dostaje **osobny, przefiltrowany widok stanu** — ról innych graczy i hasła (dla Oszukisty) nie ma w żadnej odpowiedzi serwera.
- Sesja gracza = losowy identyfikator + tajny token (sessionStorage), więc odświeżenie strony przywraca gracza w pokoju; podszycie się pod innego gracza wymaga jego tokenu.
- Rozłączenia: gracz offline w swojej turze ma skrócony czas; gospodarz nieobecny > 20 s traci koronę; w lobby gracze offline > 2 min są usuwani; puste pokoje znikają po 30 min.
- Stan pokoi zapisywany jest na dysk, a po restarcie serwera liczniki są wznawiane.
- Limit zdarzeń na połączenie, sanitizacja tekstu, ograniczenia długości.

## Struktura
```
server/   index.ts (HTTP + Socket.IO) · game.ts (silnik gry) · words.ts (baza haseł) · store.ts (zapis)
shared/   types.ts (wspólne typy i protokół)
src/      App.tsx · lib/ (połączenie, stan, dźwięki) · components/ · screens/ (Home, Lobby, Round, Outcome)
tests/    simulate.ts (test e2e) · bots.ts (boty)
```
