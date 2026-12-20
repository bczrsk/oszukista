// Wspólne typy dla klienta i serwera OSZUKISTY.

export type Phase =
  | 'lobby'
  | 'reveal'
  | 'clues'
  | 'discussion'
  | 'voting'
  | 'verdict'
  | 'lastChance'
  | 'summary';

export type Difficulty = 'easy' | 'medium' | 'hard' | 'mixed';

export type CategoryId =
  | 'jedzenie'
  | 'zwierzeta'
  | 'sport'
  | 'filmy'
  | 'gry'
  | 'przedmioty'
  | 'miejsca'
  | 'osoby'
  | 'zawody'
  | 'losowe';

export const CATEGORIES: { id: CategoryId; name: string; emoji: string }[] = [
  { id: 'jedzenie', name: 'Jedzenie', emoji: '🍕' },
  { id: 'zwierzeta', name: 'Zwierzęta', emoji: '🦊' },
  { id: 'sport', name: 'Sport', emoji: '⚽' },
  { id: 'filmy', name: 'Filmy i seriale', emoji: '🎬' },
  { id: 'gry', name: 'Gry komputerowe', emoji: '🎮' },
  { id: 'przedmioty', name: 'Przedmioty', emoji: '🧸' },
  { id: 'miejsca', name: 'Miejsca', emoji: '🗺️' },
  { id: 'osoby', name: 'Znane osoby', emoji: '⭐' },
  { id: 'zawody', name: 'Zawody', emoji: '👷' },
  { id: 'losowe', name: 'Losowe', emoji: '🎲' },
];

export const DIFFICULTIES: { id: Difficulty; name: string }[] = [
  { id: 'easy', name: 'Łatwe' },
  { id: 'medium', name: 'Średnie' },
  { id: 'hard', name: 'Trudne' },
  { id: 'mixed', name: 'Mieszane' },
];

export interface Avatar {
  color: number; // indeks palety
  eyes: number;
  mouth: number;
  acc: number; // dodatek (czapka, korona...)
}

export interface Settings {
  impostors: number; // 1–3
  clueTime: number; // sekundy
  discussionTime: number;
  voteTime: number;
  rounds: number; // 1–10
  clueCycles: number; // ile razy każdy podaje skojarzenie w rundzie (1–3)
  difficulty: Difficulty;
  categories: CategoryId[];
  impostorHint: boolean; // Oszukista widzi kategorię
}

export const DEFAULT_SETTINGS: Settings = {
  impostors: 1,
  clueTime: 30,
  discussionTime: 60,
  voteTime: 40,
  rounds: 3,
  clueCycles: 1,
  difficulty: 'mixed',
  categories: ['losowe'],
  impostorHint: true,
};

export const LIMITS = {
  minPlayers: 3,
  maxPlayers: 12,
  nameMax: 16,
  clueMax: 32,
  guessMax: 40,
  clueTime: [10, 90] as const,
  discussionTime: [15, 300] as const,
  voteTime: [15, 120] as const,
  rounds: [1, 10] as const,
  clueCycles: [1, 3] as const,
};

/** Maksymalna liczba Oszukistów dla danej liczby graczy. */
export function maxImpostorsFor(playerCount: number): number {
  if (playerCount >= 9) return 3;
  if (playerCount >= 6) return 2;
  return 1;
}

export interface PublicPlayer {
  id: string;
  name: string;
  avatar: Avatar;
  connected: boolean;
  isHost: boolean;
  spectator: boolean; // dołączył w trakcie rundy
  score: number;
  ready: boolean; // gotowość w fazie odkrywania / dyskusji
  hasVoted: boolean; // tylko informacja CZY głosował (nie na kogo)
}

export interface Clue {
  playerId: string;
  text: string;
  cycle: number;
  timedOut: boolean;
}

/** Specjalna wartość głosu: gracz pomija głosowanie (nie wskazuje nikogo). */
export const SKIP_VOTE = '__skip__';

export interface VoteRecord {
  voterId: string;
  targetId: string | null;
  skipped: boolean;
}

export interface SecretGuess {
  playerId: string;
  text: string;
  correct: boolean;
}

export interface Tally {
  playerId: string;
  votes: number;
}

export interface Verdict {
  tally: Tally[];
  accusedId: string | null;
  tie: boolean;
  skips: number; // liczba pominiętych głosów
  skipWon: boolean; // pominięcie wygrało (nikt nie zostaje wskazany)
  accusedWasImpostor: boolean;
  revote: boolean; // czy była to dogrywka
}

export type Winner = 'crew' | 'impostor';

export interface RoundResult {
  round: number;
  word: string;
  category: CategoryId;
  impostorIds: string[];
  winner: Winner;
  reason: string;
  votes: VoteRecord[];
  clues: Clue[];
  accusedId: string | null;
  guess: string | null;
  guessCorrect: boolean;
  secretGuesses: SecretGuess[]; // tajne strzały Oszukistów w trakcie rundy
  scoreDelta: Record<string, number>;
}

export interface PlayerStats {
  timesImpostor: number;
  wins: number;
  correctVotes: number;
  votesReceived: number;
  wordsGuessed: number;
}

/** Widok stanu pokoju — budowany osobno dla każdego gracza (prywatność!). */
export interface RoomView {
  code: string;
  hostId: string;
  phase: Phase;
  settings: Settings;
  players: PublicPlayer[];
  round: number;
  phaseEndsAt: number | null;
  serverNow: number;
  me: {
    id: string;
    role: 'crew' | 'impostor' | null;
    word: string | null;
    category: CategoryId | null;
    impostorCount: number;
    /** czy mogę teraz oddać tajny strzał (tylko Oszukista, 1 na rundę) */
    canSecretGuess: boolean;
    secretGuessUsed: boolean;
  };
  turnOrder: string[];
  currentTurn: string | null;
  cycle: number;
  clues: Clue[];
  voting: {
    myVote: string | null;
    candidates: string[];
    revote: boolean;
  } | null;
  verdict: Verdict | null;
  lastChance: { impostorId: string; guess: string | null } | null;
  result: RoundResult | null;
  isFinal: boolean;
  stats: Record<string, PlayerStats>;
  history: { round: number; winner: Winner; word: string }[];
}

export type ToastKind = 'info' | 'success' | 'warning' | 'error' | 'join' | 'leave';
export interface ToastMsg {
  kind: ToastKind;
  text: string;
}

export type Ack<T = object> = (res: ({ ok: true } & T) | { ok: false; error: string }) => void;

export interface SessionInfo {
  code: string;
  playerId: string;
  token: string;
}

// ===== Zdarzenia Socket.IO =====
export interface ClientToServer {
  'room:create': (
    p: { name: string; avatar: Avatar; settings?: Partial<Settings> },
    ack: Ack<{ session: SessionInfo }>,
  ) => void;
  'room:join': (p: { code: string; name: string; avatar: Avatar }, ack: Ack<{ session: SessionInfo }>) => void;
  'room:resume': (p: SessionInfo, ack: Ack) => void;
  'room:leave': (ack: Ack) => void;
  'player:update': (p: { name?: string; avatar?: Avatar }, ack: Ack) => void;
  'player:ready': (ack: Ack) => void;
  'host:kick': (p: { playerId: string }, ack: Ack) => void;
  'host:settings': (p: Partial<Settings>, ack: Ack) => void;
  'host:start': (ack: Ack) => void;
  'host:skip': (ack: Ack) => void;
  'host:next': (ack: Ack) => void;
  'host:lobby': (ack: Ack) => void;
  'host:transfer': (p: { playerId: string }, ack: Ack) => void;
  'game:clue': (p: { text: string }, ack: Ack) => void;
  'game:vote': (p: { targetId: string }, ack: Ack) => void;
  'game:guess': (p: { text: string }, ack: Ack) => void;
  'game:secretGuess': (p: { text: string }, ack: Ack<{ correct: boolean }>) => void;
  'room:check': (p: { code: string }, ack: Ack<{ players: number; phase: Phase }>) => void;
}

export interface ServerToClient {
  state: (view: RoomView) => void;
  toast: (t: ToastMsg) => void;
  kicked: () => void;
  'room:closed': () => void;
  sfx: (name: SfxName) => void;
}

export type SfxName = 'join' | 'leave' | 'turn' | 'clue' | 'vote' | 'reveal' | 'win' | 'lose' | 'tick' | 'start';
