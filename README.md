# 🎭 OSZUKISTA — imprezowa gra multiplayer

Wszyscy znają tajne hasło… prawie wszyscy. Gracze podają skojarzenia, dyskutują, głosują i próbują zdemaskować Oszukistę, zanim ten odgadnie hasło.

**Stack:** React 18 + TypeScript + Tailwind CSS + Framer Motion (klient) · Node.js + Express + Socket.IO (serwer) · trwały zapis pokoi w pliku JSON.

## Szybki start (lokalnie)

```bash
npm install
npm run dev
```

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
