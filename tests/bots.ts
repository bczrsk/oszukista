// Boty do testowania gry w pojedynkę — łączą się przez prawdziwy Socket.IO jak zwykli gracze.
// Użycie: npm run bots -- KOD [liczba=2] [adres=http://localhost:3001]
import { io } from 'socket.io-client';
import type { RoomView } from '../shared/types.js';

const [code, countArg, urlArg] = process.argv.slice(2);
if (!code) {
  console.log('Użycie: npm run bots -- KOD_POKOJU [liczba_botów] [adres_serwera]');
  process.exit(1);
}
const count = Number(countArg ?? 2);
const URL = urlArg ?? 'http://localhost:3001';
const NAMES = ['Bot Bolek', 'Bot Lolek', 'Bot Reksio', 'Bot Pampalini', 'Bot Koziołek', 'Bot Smok', 'Bot Plastuś', 'Bot Miś'];
const GENERIC = ['ciekawe', 'codzienne', 'kolorowe', 'popularne', 'duże', 'znane', 'fajne', 'klasyka'];
const pick = <T,>(a: T[]) => a[Math.floor(Math.random() * a.length)];

for (let i = 0; i < count; i++) {
  const name = NAMES[i % NAMES.length];
  const s = io(URL, { transports: ['websocket'] });
  let acted = '';
  const emit = (ev: string, p?: unknown) =>
    new Promise<{ ok: boolean; error?: string }>((res) => (p === undefined ? s.emit(ev as never, res as never) : s.emit(ev as never, p as never, res as never)));

  let session: unknown = null;
  s.on('connect', async () => {
    if (session) {
      const back = await emit('room:resume', session);
      if (back.ok) return console.log(`🤖 ${name} wrócił`);
    }
    const r = await emit('room:join', {
      code,
      name,
      avatar: { color: (i * 5 + 3) % 12, eyes: i % 6, mouth: (i + 2) % 6, acc: (i + 1) % 8 },
    });
    if (r.ok) session = (r as unknown as { session: unknown }).session;
    console.log(r.ok ? `🤖 ${name} dołączył` : `🤖 ${name}: ${r.error}`);
  });
  s.on('kicked', () => {
    console.log(`🤖 ${name} wyrzucony`);
    s.close();
  });

  s.on('state', (v: RoomView) => {
    const me = v.players.find((p) => p.id === v.me.id);
    if (!me || !v.me.role) return;
    const key = `${v.round}-${v.phase}-${v.currentTurn}-${v.voting?.revote}`;
    if (key === acted) return;
    const later = (ms: number, fn: () => void) => {
      acted = key;
      setTimeout(fn, ms + Math.random() * 1500);
    };
    if (v.phase === 'reveal' && !me.ready) later(1500, () => emit('player:ready'));
    if (v.phase === 'discussion' && !me.ready) later(4000, () => emit('player:ready'));
    if (v.phase === 'clues' && v.currentTurn === me.id)
      later(2000, async () => {
        const r = await emit('game:clue', { text: pick(GENERIC) });
        if (!r.ok) await emit('game:clue', { text: pick(GENERIC) });
      });
    if (v.phase === 'voting' && v.voting && !v.voting.myVote) {
      const options = v.voting.candidates.filter((id) => id !== me.id);
      later(2500, () => emit('game:vote', { targetId: Math.random() < 0.2 ? '__skip__' : pick(options) }));
    }
    if (v.phase === 'lastChance' && v.lastChance?.impostorId === me.id) later(3000, () => emit('game:guess', { text: 'Pizza' }));
  });
}
