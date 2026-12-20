// Silnik gry OSZUKISTA — cała logika i walidacja po stronie serwera.
import { randomBytes } from 'node:crypto';
import {
  DEFAULT_SETTINGS,
  LIMITS,
  maxImpostorsFor,
  type Avatar,
  type CategoryId,
  type Clue,
  type Phase,
  type PlayerStats,
  type RoomView,
  type RoundResult,
  type Settings,
  type Tally,
  type ToastMsg,
  type Verdict,
  type Winner,
  type SecretGuess,
  CATEGORIES,
  SKIP_VOTE,
} from '../shared/types.js';
import { isCorrectGuess, pickWord, revealsWord } from './words.js';

const FAST = process.env.FAST_TIMINGS === '1'; // tylko do testów automatycznych
export const TIMINGS = {
  reveal: FAST ? 1_500 : 20_000,
  verdict: FAST ? 300 : 8_000,
  lastChance: 35_000,
  offlineTurn: 5_000, // gracz offline w swojej turze — krótszy czas
  hostGrace: 20_000, // po tylu ms nieobecny gospodarz traci koronę
  lobbyOfflineRemove: 120_000,
  emptyRoomDelete: 30 * 60_000,
};

export interface Player {
  id: string;
  token: string;
  name: string;
  avatar: Avatar;
  connected: boolean;
  lastSeen: number;
  spectator: boolean;
  score: number;
  ready: boolean;
  stats: PlayerStats;
}

interface RoundState {
  word: string;
  category: Exclude<CategoryId, 'losowe'>;
  impostorIds: string[];
  participants: string[];
  turnOrder: string[];
  turnIndex: number;
  cycle: number;
  clues: Clue[];
  votes: Record<string, string>;
  candidates: string[];
  revote: boolean;
  verdict: Verdict | null;
  guess: string | null;
  secretGuesses: SecretGuess[];
  /** ostatnia kolejka skojarzeń w tej rundzie (rośnie, gdy gracze pominą głosowanie) */
  maxCycle: number;
  /** ile razy w tej rundzie pominięto głosowanie */
  skippedVotes: number;
  result: RoundResult | null;
}

export interface Room {
  code: string;
  hostId: string;
  hostLostAt: number | null;
  players: Player[];
  kicked: string[];
  settings: Settings;
  phase: Phase;
  phaseEndsAt: number | null;
  round: number;
  usedWords: string[];
  rs: RoundState | null;
  history: { round: number; winner: Winner; word: string }[];
  createdAt: number;
  emptySince: number | null;
}

export class GameError extends Error {}

export interface GameHooks {
  changed(room: Room): void;
  toast(room: Room, msg: ToastMsg, onlyTo?: string, except?: string): void;
  kicked(room: Room, playerId: string): void;
  closed(room: Room): void;
}

const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
const emptyStats = (): PlayerStats => ({
  timesImpostor: 0,
  wins: 0,
  correctVotes: 0,
  votesReceived: 0,
  wordsGuessed: 0,
});

function shuffle<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function clamp(n: unknown, [min, max]: readonly [number, number], fallback: number): number {
  const v = typeof n === 'number' && Number.isFinite(n) ? Math.round(n) : fallback;
  return Math.min(max, Math.max(min, v));
}

export function sanitizeText(s: unknown, max: number): string {
  if (typeof s !== 'string') return '';
  return s
    .replace(/[\u0000-\u001f\u007f<>]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, max);
}

export function sanitizeAvatar(a: unknown): Avatar {
  const o = (a ?? {}) as Partial<Avatar>;
  const n = (v: unknown, max: number) => (typeof v === 'number' && v >= 0 && v < max ? Math.floor(v) : 0);
  return { color: n(o.color, 12), eyes: n(o.eyes, 6), mouth: n(o.mouth, 6), acc: n(o.acc, 8) };
}

export class Game {
  rooms = new Map<string, Room>();
  constructor(private hooks: GameHooks) {}

  // ===================== Pokoje =====================

  private newCode(): string {
    for (let tries = 0; tries < 1000; tries++) {
      const bytes = randomBytes(5);
      const code = Array.from(bytes, (b) => CODE_ALPHABET[b % CODE_ALPHABET.length]).join('');
      if (!this.rooms.has(code)) return code;
    }
    throw new GameError('Nie udało się wygenerować kodu pokoju.');
  }

  private newPlayer(name: string, avatar: Avatar): Player {
    const clean = sanitizeText(name, LIMITS.nameMax);
    if (clean.length < 2) throw new GameError('Nick musi mieć co najmniej 2 znaki.');
    return {
      id: randomBytes(6).toString('hex'),
      token: randomBytes(18).toString('hex'),
      name: clean,
      avatar: sanitizeAvatar(avatar),
      connected: true,
      lastSeen: Date.now(),
      spectator: false,
      score: 0,
      ready: false,
      stats: emptyStats(),
    };
  }

  createRoom(name: string, avatar: Avatar, settings?: Partial<Settings>) {
    const player = this.newPlayer(name, avatar);
    const room: Room = {
      code: this.newCode(),
      hostId: player.id,
      hostLostAt: null,
      players: [player],
      kicked: [],
      settings: { ...DEFAULT_SETTINGS },
      phase: 'lobby',
      phaseEndsAt: null,
      round: 0,
      usedWords: [],
      rs: null,
      history: [],
      createdAt: Date.now(),
      emptySince: null,
    };
    if (settings) this.applySettings(room, settings);
    this.rooms.set(room.code, room);
    return { room, player };
  }

  getRoom(code: unknown): Room {
    const c = typeof code === 'string' ? code.trim().toUpperCase() : '';
    const room = this.rooms.get(c);
    if (!room) throw new GameError('Nie znaleziono pokoju o takim kodzie.');
    return room;
  }

  joinRoom(code: string, name: string, avatar: Avatar) {
    const room = this.getRoom(code);
    if (room.players.length >= LIMITS.maxPlayers) throw new GameError('Pokój jest pełny (max 12 graczy).');
    const player = this.newPlayer(name, avatar);
    if (room.players.some((p) => p.name.toLowerCase() === player.name.toLowerCase())) {
      throw new GameError('Ten nick jest już zajęty w tym pokoju.');
    }
    player.spectator = room.phase !== 'lobby';
    room.players.push(player);
    room.emptySince = null;
    this.hooks.toast(room, {
      kind: 'join',
      text: player.spectator
        ? `${player.name} dołącza (zagra od następnej rundy)`
        : `${player.name} dołącza do pokoju`,
    });
    this.hooks.changed(room);
    return { room, player };
  }

  resume(code: string, playerId: string, token: string) {
    const room = this.getRoom(code);
    if (room.kicked.includes(playerId)) throw new GameError('Zostałeś wyrzucony z tego pokoju.');
    const player = room.players.find((p) => p.id === playerId);
    if (!player || player.token !== token) throw new GameError('Twoja sesja w tym pokoju wygasła.');
    return { room, player };
  }

  setConnected(room: Room, playerId: string, connected: boolean) {
    const p = room.players.find((x) => x.id === playerId);
    if (!p || p.connected === connected) return;
    p.connected = connected;
    p.lastSeen = Date.now();
    if (connected) {
      room.emptySince = null;
      if (room.hostId === p.id) room.hostLostAt = null;
      this.hooks.toast(room, { kind: 'join', text: `${p.name} wraca do gry` }, undefined, p.id);
    } else {
      if (room.hostId === p.id) room.hostLostAt = Date.now();
      if (room.players.every((x) => !x.connected)) room.emptySince = Date.now();
      this.hooks.toast(room, { kind: 'leave', text: `${p.name} stracił połączenie` });
      // gracz offline w swojej turze — skracamy czas
      if (room.phase === 'clues' && this.currentTurn(room) === p.id && room.phaseEndsAt) {
        room.phaseEndsAt = Math.min(room.phaseEndsAt, Date.now() + TIMINGS.offlineTurn);
      }
    }
    this.checkProgress(room);
    this.hooks.changed(room);
  }

  leave(room: Room, playerId: string) {
    const p = room.players.find((x) => x.id === playerId);
    if (!p) return;
    this.removePlayer(room, playerId);
    this.hooks.toast(room, { kind: 'leave', text: `${p.name} opuszcza pokój` });
    this.hooks.changed(room);
  }

  kick(room: Room, hostId: string, targetId: string) {
    this.requireHost(room, hostId);
    if (targetId === hostId) throw new GameError('Nie możesz wyrzucić samego siebie.');
    const p = room.players.find((x) => x.id === targetId);
    if (!p) throw new GameError('Nie ma takiego gracza.');
    room.kicked.push(targetId);
    this.hooks.kicked(room, targetId);
    this.removePlayer(room, targetId);
    this.hooks.toast(room, { kind: 'leave', text: `${p.name} został wyrzucony z pokoju` });
    this.hooks.changed(room);
  }

  transferHost(room: Room, hostId: string, targetId: string) {
    this.requireHost(room, hostId);
    const p = room.players.find((x) => x.id === targetId);
    if (!p) throw new GameError('Nie ma takiego gracza.');
    room.hostId = p.id;
    room.hostLostAt = p.connected ? null : Date.now();
    this.hooks.toast(room, { kind: 'info', text: `👑 ${p.name} jest teraz gospodarzem` });
    this.hooks.changed(room);
  }

  private removePlayer(room: Room, playerId: string) {
    room.players = room.players.filter((p) => p.id !== playerId);
    if (room.players.length === 0) {
      this.rooms.delete(room.code);
      this.hooks.closed(room);
      return;
    }
    if (room.hostId === playerId) this.pickNewHost(room);

    const rs = room.rs;
    if (rs && room.phase !== 'lobby' && room.phase !== 'summary') {
      rs.participants = rs.participants.filter((id) => id !== playerId);
      const idx = rs.turnOrder.indexOf(playerId);
      if (idx !== -1) {
        const wasCurrent = room.phase === 'clues' && idx === rs.turnIndex;
        rs.turnOrder.splice(idx, 1);
        if (idx < rs.turnIndex) rs.turnIndex--;
        if (wasCurrent) {
          rs.turnIndex--; // advanceTurn zrobi ++
          this.advanceTurn(room);
        }
      }
      delete rs.votes[playerId];
      for (const [voter, target] of Object.entries(rs.votes)) if (target === playerId) delete rs.votes[voter];
      rs.candidates = rs.candidates.filter((id) => id !== playerId);

      if (rs.impostorIds.includes(playerId)) {
        rs.impostorIds = rs.impostorIds.filter((id) => id !== playerId);
        if (rs.impostorIds.length === 0 || (room.phase === 'lastChance' && rs.verdict?.accusedId === playerId)) {
          this.finishRound(room, 'crew', 'Oszukista uciekł z pokoju! Wygrywają gracze.');
          return;
        }
      }
      if (rs.participants.length < LIMITS.minPlayers) {
        this.backToLobby(room);
        this.hooks.toast(room, { kind: 'warning', text: 'Za mało graczy, by kontynuować — powrót do lobby.' });
        return;
      }
      this.checkProgress(room);
    }
  }

  private pickNewHost(room: Room) {
    const next = room.players.find((p) => p.connected) ?? room.players[0];
    if (!next) return;
    room.hostId = next.id;
    room.hostLostAt = next.connected ? null : Date.now();
    this.hooks.toast(room, { kind: 'info', text: `👑 ${next.name} zostaje nowym gospodarzem` });
  }

  private requireHost(room: Room, playerId: string) {
    if (room.hostId !== playerId) throw new GameError('Tylko gospodarz może to zrobić.');
  }

  updatePlayer(room: Room, playerId: string, data: { name?: string; avatar?: Avatar }) {
    const p = this.player(room, playerId);
    if (room.phase !== 'lobby' && room.phase !== 'summary')
      throw new GameError('Nick i awatar zmienisz między rundami.');
    if (data.name !== undefined) {
      const name = sanitizeText(data.name, LIMITS.nameMax);
      if (name.length < 2) throw new GameError('Nick musi mieć co najmniej 2 znaki.');
      if (room.players.some((x) => x.id !== p.id && x.name.toLowerCase() === name.toLowerCase()))
        throw new GameError('Ten nick jest już zajęty.');
      p.name = name;
    }
    if (data.avatar !== undefined) p.avatar = sanitizeAvatar(data.avatar);
    this.hooks.changed(room);
  }

  private player(room: Room, playerId: string): Player {
    const p = room.players.find((x) => x.id === playerId);
    if (!p) throw new GameError('Nie jesteś w tym pokoju.');
    return p;
  }

  // ===================== Ustawienia =====================

  private applySettings(room: Room, s: Partial<Settings>) {
    const cur = room.settings;
    const next: Settings = { ...cur };
    if (s.clueTime !== undefined) next.clueTime = clamp(s.clueTime, LIMITS.clueTime, cur.clueTime);
    if (s.discussionTime !== undefined)
      next.discussionTime = clamp(s.discussionTime, LIMITS.discussionTime, cur.discussionTime);
    if (s.voteTime !== undefined) next.voteTime = clamp(s.voteTime, LIMITS.voteTime, cur.voteTime);
    if (s.rounds !== undefined) next.rounds = clamp(s.rounds, LIMITS.rounds, cur.rounds);
    if (s.clueCycles !== undefined) next.clueCycles = clamp(s.clueCycles, LIMITS.clueCycles, cur.clueCycles);
    if (s.impostors !== undefined) next.impostors = clamp(s.impostors, [1, 3], cur.impostors);
    if (s.difficulty !== undefined && ['easy', 'medium', 'hard', 'mixed'].includes(s.difficulty))
      next.difficulty = s.difficulty;
    if (s.impostorHint !== undefined) next.impostorHint = !!s.impostorHint;
    if (Array.isArray(s.categories)) {
      const valid = new Set(CATEGORIES.map((c) => c.id));
      let cats = [...new Set(s.categories.filter((c) => valid.has(c)))];
      if (cats.length === 0 || cats.includes('losowe')) cats = ['losowe'];
      next.categories = cats;
    }
    room.settings = next;
  }

  updateSettings(room: Room, playerId: string, s: Partial<Settings>) {
    this.requireHost(room, playerId);
    if (room.phase !== 'lobby' && room.phase !== 'summary')
      throw new GameError('Ustawienia można zmieniać tylko między rundami.');
    this.applySettings(room, s ?? {});
    this.hooks.changed(room);
  }

  // ===================== Przebieg gry =====================

  start(room: Room, playerId: string) {
    this.requireHost(room, playerId);
    if (room.phase !== 'lobby' && !(room.phase === 'summary' && this.isFinal(room)))
      throw new GameError('Gra już trwa.');
    // nowa gra — zerujemy wyniki
    for (const p of room.players) {
      p.score = 0;
      p.stats = emptyStats();
    }
    room.history = [];
    room.round = 0;
    this.startRound(room);
  }

  next(room: Room, playerId: string) {
    this.requireHost(room, playerId);
    if (room.phase !== 'summary') throw new GameError('Runda jeszcze trwa.');
    if (this.isFinal(room)) throw new GameError('To była ostatnia runda — zagraj ponownie.');
    this.startRound(room);
  }

  lobby(room: Room, playerId: string) {
    this.requireHost(room, playerId);
    this.backToLobby(room);
  }

  private backToLobby(room: Room) {
    room.phase = 'lobby';
    room.phaseEndsAt = null;
    room.rs = null;
    room.round = 0;
    for (const p of room.players) {
      p.spectator = false;
      p.ready = false;
    }
    this.hooks.changed(room);
  }

  private isFinal(room: Room) {
    return room.round >= room.settings.rounds;
  }

  private startRound(room: Room) {
    // usuń graczy długo offline
    const now = Date.now();
    for (const p of [...room.players]) {
      if (!p.connected && now - p.lastSeen > TIMINGS.lobbyOfflineRemove && p.id !== room.hostId) {
        room.players = room.players.filter((x) => x.id !== p.id);
      }
    }
    const participants = room.players.filter((p) => p.connected || now - p.lastSeen < 30_000);
    if (participants.length < LIMITS.minPlayers)
      throw new GameError(`Potrzeba co najmniej ${LIMITS.minPlayers} graczy online, aby zacząć.`);

    const impostorCount = Math.min(room.settings.impostors, maxImpostorsFor(participants.length));
    const used = new Set(room.usedWords);
    const entry = pickWord(room.settings.categories, room.settings.difficulty, used);
    used.add(entry.word);
    room.usedWords = [...used];

    const ids = participants.map((p) => p.id);
    const impostorIds = shuffle(ids).slice(0, impostorCount);
    for (const p of room.players) {
      p.spectator = !ids.includes(p.id);
      p.ready = false;
      if (impostorIds.includes(p.id)) p.stats.timesImpostor++;
    }
    room.round++;
    room.rs = {
      word: entry.word,
      category: entry.category,
      impostorIds,
      participants: ids,
      turnOrder: shuffle(ids),
      turnIndex: 0,
      cycle: 1,
      clues: [],
      votes: {},
      candidates: [],
      revote: false,
      verdict: null,
      guess: null,
      secretGuesses: [],
      maxCycle: room.settings.clueCycles,
      skippedVotes: 0,
      result: null,
    };
    // Kolejność skojarzeń jest w pełni losowa i NIEZALEŻNA od ról — Oszukista może trafić
    // na każde miejsce z tym samym prawdopodobieństwem (także pierwsze i ostatnie),
    // więc pozycja w kolejce niczego nie zdradza.
    this.setPhase(room, 'reveal', TIMINGS.reveal);
  }

  private setPhase(room: Room, phase: Phase, durationMs: number | null) {
    room.phase = phase;
    room.phaseEndsAt = durationMs ? Date.now() + durationMs : null;
    for (const p of room.players) p.ready = false;
    this.hooks.changed(room);
  }

  ready(room: Room, playerId: string) {
    const p = this.player(room, playerId);
    if (room.phase !== 'reveal' && room.phase !== 'discussion') throw new GameError('Teraz nie trzeba się zgłaszać.');
    if (!room.rs?.participants.includes(p.id)) throw new GameError('Obserwujesz tę rundę.');
    p.ready = true;
    this.checkProgress(room);
    this.hooks.changed(room);
  }

  skip(room: Room, playerId: string) {
    this.requireHost(room, playerId);
    // Dyskusji NIE można pominąć — kończy się po czasie albo gdy wszyscy są gotowi.
    if (room.phase === 'discussion') throw new GameError('Dyskusji nie można pominąć — wszyscy muszą być gotowi.');
    if (room.phase === 'reveal' || room.phase === 'verdict') {
      this.onTimeout(room);
    } else if (room.phase === 'clues') {
      this.recordTimeout(room);
      this.advanceTurn(room);
      this.hooks.changed(room);
    } else throw new GameError('Tej fazy nie można pominąć.');
  }

  private currentTurn(room: Room): string | null {
    if (room.phase !== 'clues' || !room.rs) return null;
    return room.rs.turnOrder[room.rs.turnIndex] ?? null;
  }

  private startTurn(room: Room) {
    const id = this.currentTurn(room);
    const p = room.players.find((x) => x.id === id);
    const ms = p && p.connected ? room.settings.clueTime * 1000 : TIMINGS.offlineTurn;
    room.phaseEndsAt = Date.now() + ms;
  }

  private beginClues(room: Room) {
    const rs = room.rs!;
    rs.turnIndex = 0;
    rs.cycle = 1;
    room.phase = 'clues';
    for (const p of room.players) p.ready = false;
    this.startTurn(room);
    this.hooks.changed(room);
  }

  submitClue(room: Room, playerId: string, text: string) {
    if (room.phase !== 'clues' || !room.rs) throw new GameError('Teraz nie jest czas na skojarzenia.');
    if (this.currentTurn(room) !== playerId) throw new GameError('To nie Twoja kolej!');
    const rs = room.rs;
    if (rs.clues.some((c) => c.playerId === playerId && c.cycle === rs.cycle))
      throw new GameError('Już podałeś skojarzenie w tej turze.');
    const clean = sanitizeText(text, LIMITS.clueMax);
    if (!clean) throw new GameError('Wpisz skojarzenie.');
    if (!rs.impostorIds.includes(playerId) && revealsWord(clean, rs.word))
      throw new GameError('Nie możesz zdradzić hasła wprost! Spróbuj innego skojarzenia.');
    rs.clues.push({ playerId, text: clean, cycle: rs.cycle, timedOut: false });
    this.advanceTurn(room);
    this.hooks.changed(room);
  }

  private recordTimeout(room: Room) {
    const rs = room.rs!;
    const id = this.currentTurn(room);
    if (id && !rs.clues.some((c) => c.playerId === id && c.cycle === rs.cycle)) {
      rs.clues.push({ playerId: id, text: '…', cycle: rs.cycle, timedOut: true });
    }
  }

  private advanceTurn(room: Room) {
    const rs = room.rs!;
    rs.turnIndex++;
    if (rs.turnIndex >= rs.turnOrder.length) {
      rs.turnIndex = 0;
      rs.cycle++;
      const last = rs.maxCycle ?? room.settings.clueCycles;
      if (rs.cycle > last) {
        rs.cycle = last;
        this.setPhase(room, 'discussion', room.settings.discussionTime * 1000);
        return;
      }
    }
    this.startTurn(room);
  }

  private beginVoting(room: Room, candidates: string[], revote: boolean) {
    const rs = room.rs!;
    rs.votes = {};
    rs.candidates = candidates;
    rs.revote = revote;
    this.setPhase(room, 'voting', room.settings.voteTime * 1000);
  }

  vote(room: Room, playerId: string, targetId: string) {
    if (room.phase !== 'voting' || !room.rs) throw new GameError('Głosowanie jeszcze się nie zaczęło.');
    const rs = room.rs;
    if (!rs.participants.includes(playerId)) throw new GameError('Obserwujesz tę rundę — nie głosujesz.');
    if (rs.votes[playerId]) throw new GameError('Już oddałeś głos.');
    if (targetId === playerId) throw new GameError('Nie możesz głosować na siebie!');
    if (targetId !== SKIP_VOTE && !rs.candidates.includes(targetId))
      throw new GameError('Na tę osobę nie można teraz głosować.');
    rs.votes[playerId] = targetId;
    this.checkProgress(room);
    this.hooks.changed(room);
  }

  private resolveVotes(room: Room) {
    const rs = room.rs!;
    const counts = new Map<string, number>(rs.candidates.map((id) => [id, 0]));
    for (const t of Object.values(rs.votes)) if (counts.has(t)) counts.set(t, counts.get(t)! + 1);
    const tally: Tally[] = [...counts.entries()]
      .map(([playerId, votes]) => ({ playerId, votes }))
      .sort((a, b) => b.votes - a.votes);
    const skips = Object.values(rs.votes).filter((t) => t === SKIP_VOTE).length;
    const max = tally[0]?.votes ?? 0;
    // pominięcie wygrywa, gdy ma co najmniej tyle głosów co najpopularniejszy gracz
    const skipWon = skips > 0 && skips >= max;
    const top = skipWon ? [] : tally.filter((t) => t.votes === max && max > 0);
    const tie = top.length > 1;
    const accusedId = top.length === 1 ? top[0].playerId : null;
    rs.verdict = {
      tally,
      accusedId,
      tie,
      skips,
      skipWon,
      accusedWasImpostor: accusedId ? rs.impostorIds.includes(accusedId) : false,
      revote: rs.revote,
    };
    this.setPhase(room, 'verdict', TIMINGS.verdict);
  }

  private afterVerdict(room: Room) {
    const rs = room.rs!;
    const v = rs.verdict!;
    if (v.tie && !v.revote) {
      // dogrywka między remisującymi
      const tied = v.tally.filter((t) => t.votes === v.tally[0].votes).map((t) => t.playerId);
      this.hooks.toast(room, { kind: 'warning', text: 'Remis! Dogrywka — głosujecie tylko na remisujących.' });
      this.beginVoting(room, tied, true);
      return;
    }
    if (v.skipWon) {
      // Pominięcie wygrało: nikt nie odpada, gra toczy się dalej z TYM SAMYM hasłem —
      // kolejna kolejka skojarzeń, potem znów dyskusja i głosowanie.
      rs.skippedVotes = (rs.skippedVotes ?? 0) + 1;
      rs.maxCycle = (rs.maxCycle ?? room.settings.clueCycles) + 1;
      rs.cycle = rs.maxCycle;
      rs.turnIndex = 0;
      rs.votes = {};
      rs.candidates = [];
      rs.revote = false;
      rs.verdict = null;
      this.hooks.toast(room, { kind: 'info', text: 'Głosowanie pominięte — kolejna kolejka skojarzeń z tym samym hasłem!' });
      room.phase = 'clues';
      for (const p of room.players) p.ready = false;
      this.startTurn(room);
      this.hooks.changed(room);
      return;
    }
    if (!v.accusedId) {
      this.finishRound(
        room,
        'impostor',
        v.tie ? 'Ponowny remis — nikt nie został wskazany. Oszukista się wymknął!' : 'Nikt nie oddał głosu. Oszukista się wymknął!',
      );
      return;
    }
    if (v.accusedWasImpostor) {
      this.setPhase(room, 'lastChance', TIMINGS.lastChance);
    } else {
      const name = room.players.find((p) => p.id === v.accusedId)?.name ?? 'Niewinny gracz';
      this.finishRound(room, 'impostor', `${name} był niewinny! Oszukista wygrywa.`);
    }
  }

  guess(room: Room, playerId: string, text: string) {
    if (room.phase !== 'lastChance' || !room.rs) throw new GameError('Teraz nie można zgadywać.');
    const rs = room.rs;
    if (rs.verdict?.accusedId !== playerId) throw new GameError('Tylko zdemaskowany Oszukista może zgadywać.');
    if (rs.guess !== null) throw new GameError('Już zgadywałeś.');
    const clean = sanitizeText(text, LIMITS.guessMax);
    if (!clean) throw new GameError('Wpisz hasło.');
    rs.guess = clean;
    const correct = isCorrectGuess(clean, rs.word);
    if (correct) {
      const p = room.players.find((x) => x.id === playerId);
      if (p) p.stats.wordsGuessed++;
      this.finishRound(room, 'impostor', 'Oszukista został zdemaskowany, ale odgadł hasło!', true);
    } else {
      this.finishRound(room, 'crew', 'Oszukista zdemaskowany i nie odgadł hasła!');
    }
  }

  /** Czy Oszukista może teraz oddać tajny strzał: w swojej turze skojarzeń lub w trakcie dyskusji. */
  private canSecretGuess(room: Room, playerId: string): boolean {
    const rs = room.rs;
    if (!rs || !rs.impostorIds.includes(playerId)) return false;
    if ((rs.secretGuesses ?? []).some((g) => g.playerId === playerId)) return false;
    if (room.phase === 'discussion') return true;
    return room.phase === 'clues' && this.currentTurn(room) === playerId;
  }

  /**
   * Tajny strzał Oszukisty. Inni gracze NIC nie widzą — dopiero trafienie kończy rundę
   * zwycięstwem Oszukisty. Jedna próba na rundę; pudło zna tylko sam Oszukista.
   */
  secretGuess(room: Room, playerId: string, text: string): { correct: boolean } {
    if (!room.rs) throw new GameError('Runda nie trwa.');
    const rs = room.rs;
    if (!rs.impostorIds.includes(playerId)) throw new GameError('Tylko Oszukista może zgadywać hasło.');
    if ((rs.secretGuesses ?? []).some((g) => g.playerId === playerId))
      throw new GameError('Wykorzystałeś już swoją szansę w tej rundzie.');
    if (!this.canSecretGuess(room, playerId))
      throw new GameError('Zgadywać możesz w swojej turze skojarzeń albo w trakcie dyskusji.');
    const clean = sanitizeText(text, LIMITS.guessMax);
    if (!clean) throw new GameError('Wpisz hasło.');
    const correct = isCorrectGuess(clean, rs.word);
    rs.secretGuesses = [...(rs.secretGuesses ?? []), { playerId, text: clean, correct }];
    if (correct) {
      const p = room.players.find((x) => x.id === playerId);
      if (p) p.stats.wordsGuessed++;
      this.finishRound(room, 'impostor', `${p?.name ?? 'Oszukista'} odgadł tajne hasło w trakcie gry! Oszukista wygrywa.`, true, playerId);
    }
    // Przy pudle celowo NIE rozsyłamy stanu — inni gracze nie mogą nawet zauważyć,
    // że coś się wydarzyło. Zgadujący dowiaduje się o wyniku z odpowiedzi (ack).
    return { correct };
  }

  private finishRound(room: Room, winner: Winner, reason: string, guessCorrect = false, guesserId?: string) {
    const rs = room.rs!;
    const delta: Record<string, number> = {};
    const add = (id: string, n: number) => (delta[id] = (delta[id] ?? 0) + n);

    for (const id of rs.participants) {
      const isImp = rs.impostorIds.includes(id);
      if (winner === 'crew' && !isImp) add(id, 1);
      if (winner === 'impostor' && isImp) add(id, 2);
      const target = rs.votes[id];
      if (target && rs.impostorIds.includes(target) && !isImp) add(id, 1);
    }
    const guesser = guesserId ?? rs.verdict?.accusedId;
    if (guessCorrect && guesser) add(guesser, 1);

    for (const p of room.players) {
      if (!rs.participants.includes(p.id)) continue;
      const isImp = rs.impostorIds.includes(p.id);
      p.score += delta[p.id] ?? 0;
      if ((winner === 'crew') !== isImp) p.stats.wins++;
      const target = rs.votes[p.id];
      if (target && rs.impostorIds.includes(target)) p.stats.correctVotes++;
      p.stats.votesReceived += Object.values(rs.votes).filter((t) => t === p.id).length;
    }

    rs.result = {
      round: room.round,
      word: rs.word,
      category: rs.category,
      impostorIds: [...rs.impostorIds],
      winner,
      reason,
      votes: rs.participants.map((id) => {
        const t = rs.votes[id];
        return { voterId: id, targetId: t && t !== SKIP_VOTE ? t : null, skipped: t === SKIP_VOTE };
      }),
      clues: rs.clues,
      accusedId: rs.verdict?.accusedId ?? null,
      guess: rs.guess,
      guessCorrect,
      secretGuesses: rs.secretGuesses ?? [],
      scoreDelta: delta,
    };
    room.history.push({ round: room.round, winner, word: rs.word });
    this.setPhase(room, 'summary', null);
  }

  /** Sprawdza, czy można przejść dalej bez czekania na licznik. */
  private checkProgress(room: Room) {
    const rs = room.rs;
    if (!rs) return;
    const active = room.players.filter((p) => p.connected && rs.participants.includes(p.id));
    if (room.phase === 'reveal' || room.phase === 'discussion') {
      if (active.length > 0 && active.every((p) => p.ready)) this.onTimeout(room);
    } else if (room.phase === 'voting') {
      if (active.length > 0 && active.every((p) => rs.votes[p.id])) this.resolveVotes(room);
    }
  }

  private onTimeout(room: Room) {
    switch (room.phase) {
      case 'reveal':
        return this.beginClues(room);
      case 'clues':
        this.recordTimeout(room);
        this.advanceTurn(room);
        return this.hooks.changed(room);
      case 'discussion':
        return this.beginVoting(room, [...room.rs!.participants], false);
      case 'voting':
        return this.resolveVotes(room);
      case 'verdict':
        return this.afterVerdict(room);
      case 'lastChance':
        room.rs!.guess = room.rs!.guess ?? '';
        return this.finishRound(room, 'crew', 'Oszukiście skończył się czas na zgadywanie!');
    }
  }

  /** Wywoływane cyklicznie — liczniki faz, przekazanie gospodarza, sprzątanie. */
  tick(now = Date.now()) {
    for (const room of [...this.rooms.values()]) {
      try {
        if (room.phaseEndsAt && now >= room.phaseEndsAt) {
          room.phaseEndsAt = null;
          this.onTimeout(room);
        }
        if (room.hostLostAt && now - room.hostLostAt > TIMINGS.hostGrace) {
          const host = room.players.find((p) => p.id === room.hostId);
          if (!host?.connected && room.players.some((p) => p.connected)) {
            const old = host?.name ?? 'Gospodarz';
            this.pickNewHost(room);
            this.hooks.toast(room, { kind: 'info', text: `${old} jest nieobecny — korona przechodzi dalej` });
            this.hooks.changed(room);
          } else room.hostLostAt = null;
        }
        if (room.phase === 'lobby') {
          const stale = room.players.filter(
            (p) => !p.connected && now - p.lastSeen > TIMINGS.lobbyOfflineRemove,
          );
          if (stale.length && stale.length < room.players.length) {
            for (const p of stale) this.removePlayer(room, p.id);
            this.hooks.changed(room);
          }
        }
        if (room.emptySince && now - room.emptySince > TIMINGS.emptyRoomDelete) {
          this.rooms.delete(room.code);
          this.hooks.closed(room);
        }
      } catch (e) {
        console.error('[tick]', room.code, e);
      }
    }
  }

  // ===================== Widok (prywatność!) =====================

  view(room: Room, playerId: string): RoomView {
    const rs = room.rs;
    const me = room.players.find((p) => p.id === playerId);
    const participant = !!rs && rs.participants.includes(playerId);
    const inRound = rs && room.phase !== 'lobby';
    const isImp = !!rs && rs.impostorIds.includes(playerId);
    const showRole = inRound && participant;

    return {
      code: room.code,
      hostId: room.hostId,
      phase: room.phase,
      settings: room.settings,
      players: room.players.map((p) => ({
        id: p.id,
        name: p.name,
        avatar: p.avatar,
        connected: p.connected,
        isHost: p.id === room.hostId,
        spectator: p.spectator,
        score: p.score,
        ready: p.ready,
        hasVoted: room.phase === 'voting' && !!rs?.votes[p.id],
      })),
      round: room.round,
      phaseEndsAt: room.phaseEndsAt,
      serverNow: Date.now(),
      me: {
        id: me?.id ?? playerId,
        role: showRole ? (isImp ? 'impostor' : 'crew') : null,
        // HASŁO trafia wyłącznie do zwykłych graczy biorących udział w rundzie
        word: showRole && !isImp ? rs!.word : null,
        category: showRole && (!isImp || room.settings.impostorHint) ? rs!.category : null,
        impostorCount: rs?.impostorIds.length ?? 0,
        canSecretGuess: showRole ? this.canSecretGuess(room, playerId) : false,
        secretGuessUsed: !!rs && isImp && (rs.secretGuesses ?? []).some((g) => g.playerId === playerId),
      },
      turnOrder: inRound ? rs!.turnOrder : [],
      currentTurn: this.currentTurn(room),
      cycle: rs?.cycle ?? 0,
      clues: inRound ? rs!.clues : [],
      voting:
        room.phase === 'voting' && rs
          ? { myVote: rs.votes[playerId] ?? null, candidates: rs.candidates, revote: rs.revote }
          : null,
      verdict: (room.phase === 'verdict' || room.phase === 'lastChance') && rs ? rs.verdict : null,
      lastChance:
        room.phase === 'lastChance' && rs?.verdict?.accusedId
          ? { impostorId: rs.verdict.accusedId, guess: null }
          : null,
      result: room.phase === 'summary' && rs ? rs.result : null,
      isFinal: room.phase === 'summary' && this.isFinal(room),
      stats: Object.fromEntries(room.players.map((p) => [p.id, p.stats])),
      history: room.history,
    };
  }
}
