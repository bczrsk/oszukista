// Serwer HTTP + Socket.IO dla OSZUKISTY.
import express from 'express';
import { createServer } from 'node:http';
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { Server, type Socket } from 'socket.io';
import type { Avatar, ClientToServer, ServerToClient } from '../shared/types.js';
import { Game, GameError, type Room } from './game.js';
import { loadRooms, saveNow, scheduleSave } from './store.js';
import { WORD_COUNT } from './words.js';

const PORT = Number(process.env.SERVER_PORT ?? process.env.PORT ?? 3001);
const app = express();
const http = createServer(app);
const io = new Server<ClientToServer, ServerToClient, Record<string, never>, { code?: string; playerId?: string }>(
  http,
  {
    cors: { origin: process.env.CORS_ORIGIN?.split(',') ?? true },
    pingInterval: 10_000,
    pingTimeout: 8_000,
    maxHttpBufferSize: 16_000,
  },
);

// playerId -> socket.id (jedna aktywna karta na gracza)
const sockets = new Map<string, string>();

const game: Game = new Game({
  changed(room) {
    for (const p of room.players) {
      const sid = sockets.get(p.id);
      if (sid) io.to(sid).emit('state', game.view(room, p.id));
    }
    scheduleSave(() => [...game.rooms.values()]);
  },
  toast(room, msg, onlyTo, except) {
    for (const p of room.players) {
      if ((onlyTo && p.id !== onlyTo) || p.id === except) continue;
      const sid = sockets.get(p.id);
      if (sid) io.to(sid).emit('toast', msg);
    }
  },
  kicked(_room, playerId) {
    const sid = sockets.get(playerId);
    if (sid) {
      io.to(sid).emit('kicked');
      const s = io.sockets.sockets.get(sid);
      if (s) s.data = {};
      sockets.delete(playerId);
    }
  },
  closed(room) {
    for (const p of room.players) {
      const sid = sockets.get(p.id);
      if (sid) io.to(sid).emit('room:closed');
    }
    scheduleSave(() => [...game.rooms.values()]);
  },
});

for (const r of loadRooms()) game.rooms.set(r.code, r);
if (game.rooms.size) console.log(`[store] wczytano ${game.rooms.size} pokoi`);

setInterval(() => game.tick(), 250);

// ====== HTTP ======
app.get('/api/health', (_req, res) => {
  res.json({ ok: true, rooms: game.rooms.size, words: WORD_COUNT, uptime: process.uptime() });
});

const dist = resolve('dist');
if (existsSync(dist)) {
  app.use(express.static(dist, { maxAge: '1h', index: false }));
  app.get('*', (_req, res) => res.sendFile(resolve(dist, 'index.html')));
}

// ====== Socket.IO ======
type S = Socket<ClientToServer, ServerToClient, Record<string, never>, { code?: string; playerId?: string }>;

/** Wiąże gniazdo z graczem; poprzednia karta tego gracza zostaje odłączona. */
function bind(socket: S, room: Room, playerId: string) {
  const prev = sockets.get(playerId);
  if (prev && prev !== socket.id) {
    const old = io.sockets.sockets.get(prev);
    if (old) {
      old.data = {};
      old.emit('toast', { kind: 'warning', text: 'Otworzono grę w innej karcie.' });
      old.emit('room:closed');
    }
  }
  // gniazdo mogło być wcześniej przypisane do innego gracza
  if (socket.data.playerId && socket.data.playerId !== playerId) unbind(socket, true);
  sockets.set(playerId, socket.id);
  socket.data = { code: room.code, playerId };
  game.setConnected(room, playerId, true);
  socket.emit('state', game.view(room, playerId));
}

function unbind(socket: S, markOffline = true) {
  const { code, playerId } = socket.data;
  if (!code || !playerId) return;
  if (sockets.get(playerId) === socket.id) {
    sockets.delete(playerId);
    const room = game.rooms.get(code);
    if (room && markOffline) game.setConnected(room, playerId, false);
  }
  socket.data = {};
}

function current(socket: S): { room: Room; playerId: string } {
  const { code, playerId } = socket.data;
  if (!code || !playerId) throw new GameError('Nie jesteś w żadnym pokoju.');
  const room = game.rooms.get(code);
  if (!room) throw new GameError('Ten pokój już nie istnieje.');
  return { room, playerId };
}

io.on('connection', (socket: S) => {
  // prosty limit zdarzeń na gniazdo
  let bucket = 30;
  const refill = setInterval(() => (bucket = Math.min(30, bucket + 10)), 1000);

  const handle =
    <A extends unknown[]>(fn: (...args: A) => object | void) =>
    (...args: [...A, unknown]) => {
      const ack = args[args.length - 1];
      const reply = typeof ack === 'function' ? (ack as (r: unknown) => void) : () => {};
      if (bucket-- <= 0) return reply({ ok: false, error: 'Zwolnij trochę! Za dużo akcji naraz.' });
      try {
        const out = fn(...(args.slice(0, -1) as A));
        reply({ ok: true, ...(out ?? {}) });
      } catch (e) {
        if (e instanceof GameError) reply({ ok: false, error: e.message });
        else {
          console.error(e);
          reply({ ok: false, error: 'Ups! Coś poszło nie tak po stronie serwera.' });
        }
      }
    };

  socket.on(
    'room:create',
    handle((p: Parameters<ClientToServer['room:create']>[0]) => {
      const { room, player } = game.createRoom(p?.name, p?.avatar, p?.settings);
      bind(socket, room, player.id);
      return { session: { code: room.code, playerId: player.id, token: player.token } };
    }),
  );

  socket.on(
    'room:join',
    handle((p: Parameters<ClientToServer['room:join']>[0]) => {
      const { room, player } = game.joinRoom(p?.code, p?.name, p?.avatar);
      bind(socket, room, player.id);
      return { session: { code: room.code, playerId: player.id, token: player.token } };
    }),
  );

  socket.on(
    'room:resume',
    handle((p: Parameters<ClientToServer['room:resume']>[0]) => {
      const { room, player } = game.resume(p?.code, p?.playerId, p?.token);
      bind(socket, room, player.id);
    }),
  );

  socket.on(
    'room:check',
    handle((p: { code: string }) => {
      const room = game.getRoom(p?.code);
      return { players: room.players.length, phase: room.phase };
    }),
  );

  socket.on(
    'room:leave',
    handle(() => {
      const { room, playerId } = current(socket);
      sockets.delete(playerId);
      socket.data = {};
      game.leave(room, playerId);
    }),
  );

  socket.on('player:update', handle((p: { name?: string; avatar?: Avatar }) => {
    const { room, playerId } = current(socket);
    game.updatePlayer(room, playerId, p ?? {});
  }));
  socket.on('player:ready', handle(() => {
    const { room, playerId } = current(socket);
    game.ready(room, playerId);
  }));
  socket.on('host:kick', handle((p: { playerId: string }) => {
    const { room, playerId } = current(socket);
    game.kick(room, playerId, p?.playerId);
  }));
  socket.on('host:transfer', handle((p: { playerId: string }) => {
    const { room, playerId } = current(socket);
    game.transferHost(room, playerId, p?.playerId);
  }));
  socket.on('host:settings', handle((p: object) => {
    const { room, playerId } = current(socket);
    game.updateSettings(room, playerId, p ?? {});
  }));
  socket.on('host:start', handle(() => {
    const { room, playerId } = current(socket);
    game.start(room, playerId);
  }));
  socket.on('host:skip', handle(() => {
    const { room, playerId } = current(socket);
    game.skip(room, playerId);
  }));
  socket.on('host:next', handle(() => {
    const { room, playerId } = current(socket);
    game.next(room, playerId);
  }));
  socket.on('host:lobby', handle(() => {
    const { room, playerId } = current(socket);
    game.lobby(room, playerId);
  }));
  socket.on('game:clue', handle((p: { text: string }) => {
    const { room, playerId } = current(socket);
    game.submitClue(room, playerId, p?.text);
  }));
  socket.on('game:vote', handle((p: { targetId: string }) => {
    const { room, playerId } = current(socket);
    game.vote(room, playerId, p?.targetId);
  }));
  socket.on('game:guess', handle((p: { text: string }) => {
    const { room, playerId } = current(socket);
    game.guess(room, playerId, p?.text);
  }));

  socket.on('game:secretGuess', handle((p: { text: string }) => {
    const { room, playerId } = current(socket);
    return game.secretGuess(room, playerId, p?.text);
  }));

  socket.on('disconnect', () => {
    clearInterval(refill);
    unbind(socket);
  });
});

function shutdown() {
  saveNow([...game.rooms.values()]);
  process.exit(0);
}
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);

http.listen(PORT, () => {
  console.log(`🎭 OSZUKISTA serwer działa na http://localhost:${PORT}  (hasła w bazie: ${WORD_COUNT})`);
});
