// Test end-to-end: uruchamia prawdziwy serwer i łączy kilku niezależnych klientów Socket.IO.
// Uruchom: npm run test:e2e
import { spawn } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { io, type Socket } from 'socket.io-client';
import type { ClientToServer, RoomView, ServerToClient, SessionInfo } from '../shared/types.js';

const PORT = 3999;
const URL = `http://localhost:${PORT}`;
type C = Socket<ServerToClient, ClientToServer>;

let failures = 0;
let passes = 0;
function check(cond: unknown, msg: string) {
  if (cond) {
    passes++;
    console.log('  ✅', msg);
  } else {
    failures++;
    console.log('  ❌', msg);
  }
}
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

class Client {
  s: C;
  view: RoomView | null = null;
  session: SessionInfo | null = null;
  toasts: string[] = [];
  kicked = false;
  states = 0;
  seen = new Set<string>();
  lastVerdict: RoomView['verdict'] = null;
  constructor(public name: string) {
    this.s = io(URL, { transports: ['websocket'], forceNew: true });
    this.s.on('state', (v) => {
      this.view = v;
      this.states++;
      this.seen.add(v.round + ':' + v.phase + (v.voting?.revote ? ':r' : ''));
      if (v.verdict) this.lastVerdict = v.verdict;
    });
    this.s.on('toast', (t) => this.toasts.push(t.text));
    this.s.on('kicked', () => (this.kicked = true));
  }
  emit<T = Record<string, unknown>>(ev: string, payload?: unknown): Promise<{ ok: boolean; error?: string } & T> {
    return new Promise((res) => {
      const s = this.s as unknown as { emit: (...a: unknown[]) => void };
      if (payload === undefined) s.emit(ev, res);
      else s.emit(ev, payload, res);
    });
  }
  get id() {
    return this.session!.playerId;
  }
}

async function waitFor(fn: () => boolean, label: string, timeout = 8000) {
  const start = Date.now();
  while (!fn()) {
    if (Date.now() - start > timeout) throw new Error('Timeout: ' + label);
    await sleep(30);
  }
}

const avatar = (i: number) => ({ color: i % 12, eyes: i % 6, mouth: i % 6, acc: i % 8 });

async function playClues(clients: Client[], text = (c: Client) => `skoj-${c.name}`) {
  const v = clients[0].view!;
  const cycles = v.settings.clueCycles;
  for (let i = 0; i < v.turnOrder.length * cycles; i++) {
    await waitFor(() => clients[0].view!.phase !== 'clues' || !!clients[0].view!.currentTurn, 'turn');
    if (clients[0].view!.phase !== 'clues') break;
    const turnId = clients[0].view!.currentTurn!;
    const c = clients.find((x) => x.id === turnId)!;
    const before = clients[0].view!.clues.length;
    const r = await c.emit('game:clue', { text: text(c) });
    if (!r.ok) throw new Error('clue failed: ' + r.error);
    await waitFor(() => clients[0].view!.clues.length > before, 'clue arrive');
  }
}

const readyAll = (cs: Client[]) => Promise.all(cs.map((c) => c.emit('player:ready')));

async function main() {
  console.log('▶ Uruchamiam serwer testowy...');
  const server = spawn(process.execPath, ['--import', 'tsx', 'server/index.ts'], {
    env: { ...process.env, PORT: String(PORT), FAST_TIMINGS: '1', DATA_FILE: join(tmpdir(), `oszukista-test-${Date.now()}.json`) },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  server.stderr.on('data', (d) => process.stderr.write('[server] ' + d));
  await new Promise<void>((res) => server.stdout.on('data', (d) => String(d).includes('działa') && res()));

  try {
    // ---------- POKÓJ ----------
    console.log('\n■ Tworzenie i dołączanie');
    const host = new Client('Ala');
    const bad = await host.emit('room:create', { name: 'A', avatar: avatar(0) });
    check(!bad.ok, 'za krótki nick odrzucony');
    const cr = await host.emit<{ session: SessionInfo }>('room:create', { name: 'Ala', avatar: avatar(0) });
    check(cr.ok && /^[A-Z]{5}$/.test(cr.session.code), `pokój utworzony (kod ${cr.session?.code})`);
    host.session = cr.session;
    const code = cr.session.code;

    const names = ['Bartek', 'Celina', 'Darek', 'Ewa'];
    const others = names.map((n) => new Client(n));
    const wrong = await others[0].emit('room:join', { code: 'ZZZZZ', name: 'Bartek', avatar: avatar(1) });
    check(!wrong.ok, 'zły kod: ' + wrong.error);
    const chk = await others[0].emit<{ players: number }>('room:check', { code: code.toLowerCase() });
    check(chk.ok && chk.players === 1, 'room:check działa (link zaproszenia, wielkość liter bez znaczenia)');

    for (const [i, c] of others.entries()) {
      const r = await c.emit<{ session: SessionInfo }>('room:join', { code, name: c.name, avatar: avatar(i + 1) });
      if (!r.ok) throw new Error(r.error);
      c.session = r.session;
    }
    const dup = await new Client('x').emit('room:join', { code, name: 'ewa', avatar: avatar(3) });
    check(!dup.ok, 'zajęty nick odrzucony');
    const all = [host, ...others];
    await waitFor(() => all.every((c) => c.view?.players.length === 5), 'all see 5 players');
    check(true, 'wszyscy widzą 5 graczy w czasie rzeczywistym');
    check(host.toasts.some((t) => t.includes('Ewa dołącza')), 'komunikat o dołączeniu');

    // ---------- KICK ----------
    console.log('\n■ Wyrzucanie i uprawnienia gospodarza');
    const intruder = new Client('Intruz');
    const ir = await intruder.emit<{ session: SessionInfo }>('room:join', { code, name: 'Intruz', avatar: avatar(9) });
    intruder.session = ir.session;
    const notHost = await others[0].emit('host:kick', { playerId: intruder.id });
    check(!notHost.ok, 'zwykły gracz nie może wyrzucać');
    const k = await host.emit('host:kick', { playerId: intruder.id });
    await waitFor(() => intruder.kicked, 'kicked');
    check(k.ok && intruder.kicked, 'gospodarz wyrzucił gracza');
    const back = await new Client('Intruz2').emit('room:resume', intruder.session);
    check(!back.ok, 'wyrzucony nie może wrócić tą samą sesją');
    await waitFor(() => host.view!.players.length === 5, 'after kick');

    const st = await others[1].emit('host:settings', { rounds: 5 });
    check(!st.ok, 'zwykły gracz nie zmienia ustawień');
    const st2 = await host.emit('host:settings', { rounds: 99, clueTime: 1, categories: ['jedzenie', 'zwierzeta'], difficulty: 'easy' });
    await waitFor(() => others[0].view!.settings.rounds === 10, 'settings');
    check(st2.ok && others[0].view!.settings.clueTime === 10, 'ustawienia zsynchronizowane i ograniczone do limitów');
    await host.emit('host:settings', { rounds: 7, clueCycles: 1, voteTime: 15 });

    const early = await others[0].emit('host:start');
    check(!early.ok, 'zwykły gracz nie może startować');

    // ---------- RUNDA 1: trafiony Oszukista, zły strzał ----------
    console.log('\n■ Runda 1 — role i prywatność');
    const s = await host.emit('host:start');
    check(s.ok, 'gra wystartowała');
    await waitFor(() => all.every((c) => c.view?.phase === 'reveal'), 'reveal');
    const imps = all.filter((c) => c.view!.me.role === 'impostor');
    const crew = all.filter((c) => c.view!.me.role === 'crew');
    check(imps.length === 1 && crew.length === 4, '1 Oszukista, 4 graczy');
    const word = crew[0].view!.me.word!;
    check(crew.every((c) => c.view!.me.word === word), `zwykli gracze znają hasło (${word})`);
    check(imps[0].view!.me.word === null, 'Oszukista NIE zna hasła');
    const impJson = JSON.stringify(imps[0].view);
    check(!impJson.includes(word), 'hasła nie ma nigdzie w danych wysłanych Oszukiście');
    check(all.every((c) => !JSON.stringify(c.view).includes('impostorIds')), 'nikt nie dostaje listy Oszukistów');
    check(crew.every((c) => !JSON.stringify(c.view).includes('"impostor"')), 'zwykły gracz nie widzi ról innych');

    await Promise.all(all.map((c) => c.emit('player:ready')));
    await waitFor(() => host.view!.phase === 'clues', 'clues');
    check(true, 'wszyscy gotowi → faza skojarzeń');

    const turnId = host.view!.currentTurn!;
    const notTurn = all.find((c) => c.id !== turnId)!;
    const nt = await notTurn.emit('game:clue', { text: 'hej' });
    check(!nt.ok, 'poza kolejką: ' + nt.error);
    const turnClient = all.find((c) => c.id === turnId)!;
    if (turnClient.view!.me.role === 'crew') {
      const leak = await turnClient.emit('game:clue', { text: `to ${word}!` });
      check(!leak.ok, 'zdradzenie hasła zablokowane: ' + leak.error);
    }
    const first = await turnClient.emit('game:clue', { text: 'pierwsze' });
    check(first.ok, 'skojarzenie przyjęte');
    const again = await turnClient.emit('game:clue', { text: 'drugie' });
    check(!again.ok, 'brak podwójnej odpowiedzi w tej turze');
    await playClues(all);
    await waitFor(() => host.view!.phase === 'discussion', 'discussion');
    check(host.view!.clues.length === 5, 'wszystkie 5 skojarzeń widoczne dla wszystkich');

    await Promise.all(all.map((c) => c.emit('player:ready')));
    await waitFor(() => all.every((c) => c.view!.phase === 'voting'), 'voting');
    check(true, 'koniec dyskusji → głosowanie');

    const self = await host.emit('game:vote', { targetId: host.id });
    check(!self.ok, 'głos na siebie zablokowany');
    const impId = imps[0].id;
    const innocent = crew[0].id;
    for (const c of all) {
      if (c.id === impId) await c.emit('game:vote', { targetId: innocent });
      else await c.emit('game:vote', { targetId: impId });
      if (c === host) {
        const dbl = await host.emit('game:vote', { targetId: innocent });
        check(!dbl.ok, 'drugi głos odrzucony');
        const hv = others[0].view!.voting!;
        check(!('votes' in hv) && others[0].view!.verdict === null, 'wyniki ukryte przed końcem głosowania');
      }
    }
    await waitFor(() => host.seen.has('1:verdict') || host.seen.has('1:lastChance'), 'verdict');
    const v = host.lastVerdict!;
    check(v.accusedId === impId && v.accusedWasImpostor, 'Oszukista wskazany poprawnie');
    await waitFor(() => host.view!.phase === 'lastChance', 'lastChance');
    const crewGuess = await crew[0].emit('game:guess', { text: word });
    check(!crewGuess.ok, 'tylko Oszukista może zgadywać');
    await imps[0].emit('game:guess', { text: 'zdecydowanie-nie-to' });
    await waitFor(() => host.view!.phase === 'summary', 'summary');
    const r1 = host.view!.result!;
    check(r1.winner === 'crew' && r1.word === word && r1.impostorIds[0] === impId, 'wygrywają gracze, podsumowanie poprawne');
    check(crew.every((c) => host.view!.players.find((p) => p.id === c.id)!.score === 2), 'gracze: +1 wygrana +1 trafny głos');
    check(host.view!.stats[impId].timesImpostor === 1, 'statystyki zapisane');

    // ---------- RECONNECT ----------
    console.log('\n■ Rozłączenie i powrót');
    const ewa = others[3];
    ewa.s.disconnect();
    await waitFor(() => host.view!.players.find((p) => p.id === ewa.id)!.connected === false, 'offline');
    check(true, 'rozłączenie widoczne dla innych');
    const ewa2 = new Client('Ewa');
    const bt = await ewa2.emit('room:resume', { ...ewa.session!, token: 'zly' });
    check(!bt.ok, 'zły token odrzucony');
    const rs = await ewa2.emit('room:resume', ewa.session!);
    ewa2.session = ewa.session;
    await waitFor(() => !!ewa2.view, 'resume view');
    check(rs.ok && ewa2.view!.phase === 'summary' && ewa2.view!.players.find((p) => p.id === ewa.id)!.score >= 0, 'powrót po odświeżeniu z zachowaniem postępu');
    others[3] = ewa2;
    const all2 = [host, ...others];

    // ---------- RUNDA 2: remis → dogrywka → remis ----------
    console.log('\n■ Runda 2 — remisy');
    const nx = await host.emit('host:next');
    check(nx.ok, 'następna runda');
    await waitFor(() => all2.every((c) => c.view?.phase === 'reveal' && c.view.round === 2), 'round2');
    check(all2[0].view!.me.word !== word || all2[0].view!.me.role === 'impostor', 'nowe hasło w nowej rundzie');
    await host.emit('host:skip');
    await waitFor(() => host.view!.phase === 'clues', 'clues2');
    await playClues(all2);
    await waitFor(() => host.view!.phase === 'discussion', 'disc2');
    const hs = await host.emit('host:skip');
    check(!hs.ok && host.view!.phase === 'discussion', 'gospodarz NIE może pominąć dyskusji: ' + hs.error);
    await readyAll(all2);
    await waitFor(() => all2.every((c) => c.view!.phase === 'voting'), 'vote2');
    // 2 głosy na A, 2 na B, 1 na C → remis
    const [A, B, C] = [all2[0].id, all2[1].id, all2[2].id];
    const plan: Record<number, string> = { 0: B, 1: A, 2: A, 3: B, 4: C };
    const vr2 = await Promise.all(all2.map((c, i) => c.emit('game:vote', { targetId: plan[i] })));
    if (vr2.some((r) => !r.ok)) console.log('DEBUG votes', JSON.stringify(vr2), host.view!.phase);
    await waitFor(() => host.seen.has('2:verdict'), 'verdict2').catch((e) => {
      console.log('DEBUG r2', [...host.seen].join(','), host.view?.phase, JSON.stringify(vr2), JSON.stringify(host.view?.players.map((p) => [p.name, p.connected, p.spectator, p.hasVoted])));
      throw e;
    });
    check(!!host.lastVerdict?.tie && !host.lastVerdict.accusedId, 'remis wykryty');
    await waitFor(() => host.view!.phase === 'voting' && host.view!.voting!.revote, 'revote');
    check(host.view!.voting!.candidates.length === 2, 'dogrywka tylko między remisującymi');
    const outside = await all2[3].emit('game:vote', { targetId: C });
    check(!outside.ok, 'głos na spoza dogrywki odrzucony');
    // A i B głosują na siebie nawzajem, reszta po równo
    const plan2: Record<number, string> = { 0: B, 1: A, 2: A, 3: B };
    await Promise.all(all2.map((c, i) => (plan2[i] ? c.emit('game:vote', { targetId: plan2[i] }) : null)));
    // gracz 4 wstrzymuje się — rozstrzyga licznik czasu (min. 15 s)
    await waitFor(() => host.view!.phase === 'summary', 'summary2', 25000);
    const r2 = host.view!.result!;
    check(r2.winner === 'impostor' && r2.accusedId === null, `ponowny remis → Oszukista wygrywa: ${r2.reason}`);

    // ---------- RUNDA 3: niewinny wskazany ----------
    console.log('\n■ Runda 3 — wskazanie niewinnego');
    await host.emit('host:next');
    await waitFor(() => all2.every((c) => c.view?.phase === 'reveal' && c.view.round === 3), 'round3');
    await host.emit('host:skip');
    await waitFor(() => host.view!.phase === 'clues', 'clues3');
    await playClues(all2);
    await waitFor(() => host.view!.phase === 'discussion', 'disc');
    await readyAll(all2);
    await waitFor(() => all2.every((c) => c.view!.phase === 'voting'), 'vote3');
    const imp3 = all2.find((c) => c.view!.me.role === 'impostor')!;
    const inn3 = all2.find((c) => c.view!.me.role === 'crew')!;
    const scapegoatVoter = all2.find((c) => c !== inn3)!;
    await Promise.all(all2.map((c) => c.emit('game:vote', { targetId: c === inn3 ? scapegoatVoter.id === c.id ? imp3.id : scapegoatVoter.id : inn3.id })));
    await waitFor(() => host.view!.phase === 'summary', 'summary3', 12000);
    check(host.view!.result!.winner === 'impostor' && host.view!.result!.impostorIds.includes(imp3.id), 'niewinny wskazany → Oszukista wygrywa');

    // ---------- RUNDA 4: Oszukista zgaduje ----------
    console.log('\n■ Runda 4 — Oszukista odgaduje hasło (z literówką)');
    await host.emit('host:next');
    await waitFor(() => all2.every((c) => c.view?.phase === 'reveal' && c.view.round === 4), 'round4');
    const imp4 = all2.find((c) => c.view!.me.role === 'impostor')!;
    const w4 = all2.find((c) => c.view!.me.role === 'crew')!.view!.me.word!;
    await host.emit('host:skip');
    await waitFor(() => host.view!.phase === 'clues', 'clues4');
    await playClues(all2);
    await waitFor(() => host.view!.phase === 'discussion', 'disc');
    await readyAll(all2);
    await waitFor(() => all2.every((c) => c.view!.phase === 'voting'), 'vote4');
    await Promise.all(all2.map((c) => c.emit('game:vote', { targetId: c === imp4 ? all2.find((x) => x !== imp4)!.id : imp4.id })));
    await waitFor(() => host.view!.phase === 'lastChance', 'lc4');
    const typo = w4.length >= 5 ? w4.toUpperCase().slice(0, -1) : w4.toLowerCase();
    await imp4.emit('game:guess', { text: typo });
    await waitFor(() => host.view!.phase === 'summary', 'summary4');
    check(host.view!.result!.winner === 'impostor' && host.view!.result!.guessCorrect, `Oszukista odgadł „${typo}” ≈ „${w4}”`);

    // ---------- RUNDA 5: pominięcie głosowania ----------
    console.log('\n■ Runda 5 — pomijanie głosu');
    await host.emit('host:next');
    await waitFor(() => all2.every((c) => c.view?.phase === 'reveal' && c.view.round === 5), 'round5');
    await host.emit('host:skip');
    await waitFor(() => host.view!.phase === 'clues', 'clues5');
    await playClues(all2);
    await waitFor(() => host.view!.phase === 'discussion', 'disc5');
    await readyAll(all2);
    await waitFor(() => all2.every((c) => c.view!.phase === 'voting'), 'vote5');
    // 3 pominięcia, 2 głosy na jednego gracza → pominięcie wygrywa
    const t5 = all2[0].id;
    await Promise.all(all2.map((c, i) => c.emit('game:vote', { targetId: i >= 1 && i <= 2 ? t5 : '__skip__' })));
    const dblSkip = await all2[3].emit('game:vote', { targetId: '__skip__' });
    check(!dblSkip.ok, 'po pominięciu nie można zagłosować ponownie');
    await waitFor(() => host.seen.has('5:verdict'), 'verdict5');
    check(!!host.lastVerdict?.skipWon && host.lastVerdict.skips === 3 && !host.lastVerdict.accusedId, 'pominięcie wygrało głosowanie (3 vs 2)');
    await waitFor(() => host.view!.phase === 'clues' && host.view!.cycle === 2, 'clues5b');
    const w5 = all2.find((c) => c.view!.me.role === 'crew')!.view!.me.word;
    check(all2.filter((c) => c.view!.me.role === 'crew').every((c) => c.view!.me.word === w5) && host.view!.round === 5, 'pominięcie → gra trwa dalej z tym samym hasłem (kolejna kolejka skojarzeń)');
    check(host.view!.clues.length === 5, 'skojarzenia z poprzedniej kolejki zostają widoczne');
    await playClues(all2);
    await waitFor(() => host.view!.phase === 'discussion', 'disc5b');
    check(host.view!.clues.length === 10, 'druga kolejka skojarzeń dopisana');
    await readyAll(all2);
    await waitFor(() => all2.every((c) => c.view!.phase === 'voting'), 'vote5b');
    const imp5 = all2.find((c) => c.view!.me.role === 'impostor')!;
    await Promise.all(all2.map((c) => c.emit('game:vote', { targetId: c === imp5 ? all2.find((x) => x !== imp5)!.id : imp5.id })));
    await waitFor(() => host.view!.phase === 'lastChance', 'lc5');
    await imp5.emit('game:guess', { text: 'nie-wiem' });
    await waitFor(() => host.view!.phase === 'summary', 'summary5');
    check(host.view!.result!.winner === 'crew', 'po dodatkowej kolejce Oszukista złapany → wygrywają gracze');

    // ---------- RUNDA 6: tajny strzał — pudło ----------
    console.log('\n■ Runda 6 — tajny strzał Oszukisty (pudło)');
    await host.emit('host:next');
    await waitFor(() => all2.every((c) => c.view?.phase === 'reveal' && c.view.round === 6), 'round6');
    const imp6 = all2.find((c) => c.view!.me.role === 'impostor')!;
    const crew6 = all2.filter((c) => c !== imp6);
    await host.emit('host:skip');
    await waitFor(() => host.view!.phase === 'clues', 'clues6');
    const early6 = await imp6.emit('game:secretGuess', { text: 'cokolwiek' });
    check(!early6.ok, 'tajny strzał poza swoją turą odrzucony: ' + early6.error);
    const crewTry = await crew6[0].emit('game:secretGuess', { text: 'cokolwiek' });
    check(!crewTry.ok, 'zwykły gracz nie może oddać tajnego strzału');
    check(crew6.every((c) => c.view!.me.canSecretGuess === false), 'zwykli gracze nie widzą opcji strzału');
    // dochodzimy do tury Oszukisty
    while (host.view!.phase === 'clues' && host.view!.currentTurn !== imp6.id) {
      const cur = all2.find((c) => c.id === host.view!.currentTurn)!;
      const before = host.view!.clues.length;
      await cur.emit('game:clue', { text: 'skoj' + before });
      await waitFor(() => host.view!.clues.length > before, 'clue6');
    }
    await waitFor(() => imp6.view!.me.canSecretGuess, 'imp can guess');
    check(imp6.view!.me.canSecretGuess, 'Oszukista widzi opcję strzału w swojej turze');
    await sleep(400); // niech dojdą wcześniejsze aktualizacje
    const statesBefore = crew6.map((c) => c.states);
    const miss = await imp6.emit<{ correct: boolean }>('game:secretGuess', { text: 'zdecydowanie-zle-haslo' });
    await sleep(400);
    check(miss.ok && miss.correct === false, 'pudło zgłoszone tylko zgadującemu');
    check(crew6.every((c, i) => c.states === statesBefore[i]), 'inni gracze nie dostali żadnej aktualizacji po pudle');
    check(host.view!.phase === 'clues', 'gra toczy się dalej po pudle');
    const again6 = await imp6.emit('game:secretGuess', { text: 'drugi raz' });
    check(!again6.ok, 'drugi tajny strzał w tej samej rundzie odrzucony');
    await playClues(all2);
    await waitFor(() => host.view!.phase === 'discussion', 'disc6');
    const discTry = await imp6.emit('game:secretGuess', { text: 'jeszcze raz' });
    check(!discTry.ok, 'po pudle nie można strzelać także w dyskusji');
    await readyAll(all2);
    await waitFor(() => host.view!.phase === 'voting', 'vote6');
    await Promise.all(all2.map((c) => c.emit('game:vote', { targetId: c === imp6 ? crew6[0].id : imp6.id })));
    await waitFor(() => host.view!.phase === 'lastChance', 'lc6');
    check(true, 'po pudle Oszukista nadal ma ostatnią szansę po zdemaskowaniu');
    await imp6.emit('game:guess', { text: 'nie-wiem' });
    await waitFor(() => host.view!.phase === 'summary', 'summary6');
    check(host.view!.result!.secretGuesses.length === 1 && !host.view!.result!.secretGuesses[0].correct, 'tajny strzał ujawniony dopiero w podsumowaniu');

    // ---------- RUNDA 7: tajny strzał w dyskusji — trafiony ----------
    console.log('\n■ Runda 7 — tajny strzał w trakcie dyskusji (trafiony)');
    await host.emit('host:next');
    await waitFor(() => all2.every((c) => c.view?.phase === 'reveal' && c.view.round === 7), 'round7');
    const imp7 = all2.find((c) => c.view!.me.role === 'impostor')!;
    const w7 = all2.find((c) => c.view!.me.role === 'crew')!.view!.me.word!;
    await host.emit('host:skip');
    await waitFor(() => host.view!.phase === 'clues', 'clues7');
    await playClues(all2);
    await waitFor(() => host.view!.phase === 'discussion', 'disc7');
    check(imp7.view!.me.canSecretGuess, 'Oszukista może strzelać w trakcie dyskusji');
    const hit = await imp7.emit<{ correct: boolean }>('game:secretGuess', { text: w7.toLowerCase() });
    check(hit.ok && hit.correct, 'trafiony tajny strzał');
    await waitFor(() => host.view!.phase === 'summary', 'summary7');
    const r7 = host.view!.result!;
    check(r7.winner === 'impostor' && r7.guessCorrect && (r7.scoreDelta[imp7.id] ?? 0) === 3, `Oszukista wygrywa od razu (+3 pkt): ${r7.reason}`);
    check(host.view!.isFinal, 'ostatnia runda oznaczona jako finał');
    const nx5 = await host.emit('host:next');
    check(!nx5.ok, 'po finale nie ma kolejnej rundy');

    // ---------- Gospodarz wychodzi ----------
    console.log('\n■ Gospodarz opuszcza pokój');
    const lv = await host.emit('room:leave');
    if (!lv.ok) console.log('DEBUG leave', JSON.stringify(lv));
    await waitFor(() => others[0].view!.hostId !== host.id, 'host transfer').catch((e) => { console.log('DEBUG host', others[0].view?.hostId, host.id, others[0].view?.players.map((p) => p.id + ':' + p.connected)); throw e; });
    const newHost = others.find((c) => c.id === others[0].view!.hostId)!;
    check(!!newHost, `nowy gospodarz: ${newHost.name}`);
    const again2 = await newHost.emit('host:start');
    check(again2.ok, 'ZAGRAJ PONOWNIE działa (nowy gospodarz, 4 graczy)');
    await waitFor(() => newHost.view!.phase === 'reveal' && newHost.view!.round === 1, 'replay');
    check(newHost.view!.players.every((p) => p.score === 0), 'wyniki wyzerowane w nowej grze');

    // za mało graczy
    await newHost.emit('host:lobby');
    const rest = others.filter((c) => c !== newHost);
    await rest[0].emit('room:leave');
    await rest[1].emit('room:leave');
    await waitFor(() => newHost.view!.players.length === 2, '2 left');
    const few = await newHost.emit('host:start');
    check(!few.ok, 'start z 2 graczami zablokowany: ' + few.error);

    [host, ...others, intruder].forEach((c) => c.s.close());
  } catch (e) {
    failures++;
    console.error('💥', e);
  } finally {
    server.kill();
  }
  console.log(`\nWynik: ${passes} ✅  /  ${failures} ❌`);
  process.exit(failures ? 1 : 0);
}

main();
