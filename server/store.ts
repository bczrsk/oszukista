// Prosta trwała baza pokoi (plik JSON). Pozwala przetrwać restart serwera:
// pokoje, gracze, wyniki i stan rundy są odtwarzane, a liczniki wznawiane.
import { mkdirSync, readFileSync, renameSync, writeFileSync, existsSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import type { Room } from './game.js';

const FILE = resolve(process.env.DATA_FILE ?? 'data/rooms.json');
let timer: NodeJS.Timeout | null = null;

export function loadRooms(): Room[] {
  try {
    if (!existsSync(FILE)) return [];
    const data = JSON.parse(readFileSync(FILE, 'utf8')) as { rooms: Room[]; savedAt: number };
    const downtime = Date.now() - data.savedAt;
    return data.rooms.map((r) => {
      // przesuwamy liczniki o czas niedostępności serwera
      if (r.phaseEndsAt) r.phaseEndsAt += downtime;
      for (const p of r.players) {
        p.connected = false;
        p.lastSeen = Date.now();
      }
      r.hostLostAt = Date.now();
      r.emptySince = Date.now();
      return r;
    });
  } catch (e) {
    console.warn('[store] nie udało się wczytać pokoi:', e);
    return [];
  }
}

export function scheduleSave(getRooms: () => Room[]) {
  if (timer) return;
  timer = setTimeout(() => {
    timer = null;
    saveNow(getRooms());
  }, 1000);
}

export function saveNow(rooms: Room[]) {
  try {
    mkdirSync(dirname(FILE), { recursive: true });
    const tmp = FILE + '.tmp';
    writeFileSync(tmp, JSON.stringify({ savedAt: Date.now(), rooms }));
    renameSync(tmp, FILE);
  } catch (e) {
    console.warn('[store] zapis nieudany:', e);
  }
}
