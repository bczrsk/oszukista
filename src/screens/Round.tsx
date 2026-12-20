import { AnimatePresence, motion } from 'framer-motion';
import { useEffect, useRef, useState } from 'react';
import { CATEGORIES, LIMITS, SKIP_VOTE, type Clue, type PublicPlayer, type RoomView } from '../../shared/types';
import { Avatar, PALETTE } from '../components/Avatar';
import { PlayerBadge } from '../components/GameChrome';
import { Button, Modal, Screen, TimerBar, TimerRing } from '../components/ui';
import { call } from '../lib/socket';
import { useGame } from '../lib/game';
import { sfx } from '../lib/sound';

export const catLabel = (id: string | null) => {
  const c = CATEGORIES.find((x) => x.id === id);
  return c ? `${c.emoji} ${c.name}` : '';
};
export const findP = (v: RoomView, id: string | null | undefined) => v.players.find((p) => p.id === id);

/** Pigułka z własną rolą — dostępna przez całą rundę (dotknij, by podejrzeć). */
export function SecretPill() {
  const { view } = useGame();
  const [open, setOpen] = useState(false);
  if (!view?.me.role) return null;
  const imp = view.me.role === 'impostor';
  return (
    <motion.button
      whileTap={{ x: 2, y: 2 }}
      onClick={() => setOpen((o) => !o)}
      className={`flex items-center gap-2 rounded-md border-2 bg-ink-900 px-3 py-1.5 text-sm ${imp ? 'border-danger/70 text-danger' : 'border-line text-neutral-200'}`}
    >
      <span className="font-pixel text-[10px] text-neutral-500">{open ? '[-]' : '[+]'}</span>
      <AnimatePresence mode="wait" initial={false}>
        <motion.span key={String(open)} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }}>
          {open ? (imp ? `Oszukista${view.me.category ? ` · ${catLabel(view.me.category)}` : ''}` : `Hasło: ${view.me.word}`) : 'Pokaż moją rolę'}
        </motion.span>
      </AnimatePresence>
    </motion.button>
  );
}

function SpectatorNote() {
  const { view } = useGame();
  if (!view || view.me.role) return null;
  return (
    <div className="rounded-md border-2 border-dashed border-line p-3 text-center text-sm text-neutral-400">
      Obserwujesz tę rundę — dołączysz do gry w następnej.
    </div>
  );
}

function PhaseHeading({ eyebrow, title, right }: { eyebrow: string; title: React.ReactNode; right?: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-4">
      <div>
        <motion.div initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }} className="label">
          {eyebrow}
        </motion.div>
        <motion.h2 initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="font-display text-3xl font-bold tracking-tight sm:text-4xl">
          {title}
        </motion.h2>
      </div>
      {right}
    </div>
  );
}

// ===================== ETAP 1 — Odkrywanie roli =====================
export function Reveal() {
  const { view, act, me, prefs } = useGame();
  const [flipped, setFlipped] = useState(false);
  if (!view || !me) return null;
  const imp = view.me.role === 'impostor';
  const participants = view.players.filter((p) => !p.spectator);
  const readyCount = participants.filter((p) => p.ready).length;

  const flip = () => {
    if (!flipped) {
      sfx.reveal();
      if (navigator.vibrate) navigator.vibrate(imp ? [60, 40, 120] : 40);
    }
    setFlipped((f) => !f);
  };

  if (!view.me.role) {
    return (
      <Screen className="flex flex-col gap-5 py-8">
        <PhaseHeading eyebrow={`Runda ${view.round}`} title="Rozdawanie ról…" />
        <SpectatorNote />
      </Screen>
    );
  }

  return (
    <Screen className="flex min-h-[calc(100dvh-64px)] flex-col items-center gap-6 py-6">
      <div className="w-full max-w-md">
        <TimerBar endsAt={view.phaseEndsAt} total={20} />
      </div>
      <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="label">
        Runda {view.round} z {view.settings.rounds} · Tylko Ty widzisz tę kartę
      </motion.p>

      <div className="w-full max-w-sm flex-1 [perspective:1400px]" style={{ maxHeight: 460 }}>
        <motion.button
          onClick={flip}
          className="relative h-[400px] w-full [transform-style:preserve-3d] sm:h-[440px]"
          animate={{ rotateY: flipped ? 180 : 0 }}
          transition={prefs.animations ? { type: 'spring', stiffness: 120, damping: 16 } : { duration: 0 }}
          aria-label={flipped ? 'Ukryj kartę' : 'Odkryj kartę'}
        >
          {/* Rewers */}
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-6 rounded-md border-2 border-accent bg-ink-900 p-6 shadow-px-accent [backface-visibility:hidden]">
            <div
              className="absolute inset-3 rounded-sm border-2 border-dashed border-line"
              style={{ backgroundImage: 'radial-gradient(#2e2e39 1px, transparent 1px)', backgroundSize: '10px 10px' }}
            />
            <motion.div
              animate={{ y: [0, -4, 0] }}
              transition={{ duration: 1.2, repeat: Infinity, ease: 'linear' }}
              className="relative font-pixel text-8xl leading-none text-accent"
            >
              ?
            </motion.div>
            <div className="relative text-center">
              <div className="font-pixel text-lg uppercase">Tajna karta</div>
              <div className="mt-2 text-sm text-neutral-400">Dotknij, aby odkryć</div>
            </div>
          </div>
          {/* Awers */}
          <div
            className={`absolute inset-0 flex flex-col items-center justify-center gap-4 rounded-md border-2 bg-ink-900 p-6 text-center [backface-visibility:hidden] [transform:rotateY(180deg)] ${
              imp ? 'border-danger shadow-px-danger' : 'border-accent shadow-px-accent'
            }`}
          >
            {flipped && (
              <>
                {imp ? (
                  <>
                    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.2 }} className="label !text-danger">
                      Twoja rola
                    </motion.div>
                    <motion.h3
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: 0.3 }}
                      className="font-pixel text-3xl font-bold uppercase leading-tight text-danger"
                    >
                      Jesteś
                      <br />
                      Oszukistą!
                    </motion.h3>
                    <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.5 }} className="text-neutral-300">
                      Nie znasz tajnego hasła. Słuchaj uważnie i nie daj się zdemaskować!
                    </motion.p>
                    {view.me.category && (
                      <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.7 }} className="chip">
                        Podpowiedź: {catLabel(view.me.category)}
                      </motion.div>
                    )}
                    {view.me.impostorCount > 1 && <p className="text-sm text-neutral-500">W tej rundzie jest {view.me.impostorCount} Oszukistów.</p>}
                  </>
                ) : (
                  <>
                    <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.2 }} className="label">
                      Twoje hasło
                    </motion.p>
                    <motion.h3
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: 0.3 }}
                      className="break-words font-display text-5xl font-bold leading-none text-accent"
                    >
                      {view.me.word}
                    </motion.h3>
                    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.5 }} className="chip">
                      {catLabel(view.me.category)}
                    </motion.div>
                    <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.7 }} className="text-neutral-400">
                      Wśród was {view.me.impostorCount > 1 ? `ukrywa się ${view.me.impostorCount} Oszukistów` : 'ukrywa się Oszukista'}. Dawaj skojarzenia, które zrozumieją tylko swoi.
                    </motion.p>
                  </>
                )}
                <span className="mt-2 text-sm text-neutral-600">Dotknij, aby ukryć</span>
              </>
            )}
          </div>
        </motion.button>
      </div>

      <div className="flex w-full max-w-sm flex-col items-center gap-3">
        <Button size="lg" className="w-full" disabled={!flipped || me.ready} onClick={() => act('player:ready')}>
          {me.ready ? 'Gotowe — czekamy na innych' : flipped ? 'Zapamiętałem, dalej' : 'Najpierw odkryj kartę'}
        </Button>
        <div className="flex items-center gap-1.5">
          {participants.map((p) => (
            <motion.div key={p.id} animate={{ scale: p.ready ? [1, 1.3, 1] : 1, opacity: p.ready ? 1 : 0.35 }} title={p.name}>
              <Avatar avatar={p.avatar} size={28} animate={false} />
            </motion.div>
          ))}
          <span className="ml-2 text-sm text-neutral-500">
            {readyCount}/{participants.length}
          </span>
        </div>
      </div>
    </Screen>
  );
}

// ===================== ETAP 2 — Skojarzenia =====================
function ClueCard({ clue, player, index, big }: { clue: Clue; player?: PublicPlayer; index: number; big?: boolean }) {
  const color = player ? PALETTE[player.avatar.color][0] : '#fff';
  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.2, ease: 'easeOut' }}
      className="relative flex flex-col gap-2 rounded-md border-2 border-line bg-ink-800 p-3"
      style={{ borderLeftColor: color, borderLeftWidth: 6 }}
    >
      <div className="flex items-center gap-2">
        {player && <Avatar avatar={player.avatar} size={26} animate={false} />}
        <span className="truncate text-xs font-bold text-neutral-500">{player?.name ?? '???'}</span>
      </div>
      <div className={`break-words font-display font-bold leading-tight ${big ? 'text-2xl' : 'text-xl'} ${clue.timedOut ? 'italic text-neutral-600' : ''}`}>
        {clue.timedOut ? 'brak odpowiedzi' : clue.text}
      </div>
    </motion.div>
  );
}

export function ClueBoard({ big }: { big?: boolean }) {
  const { view } = useGame();
  if (!view) return null;
  if (view.clues.length === 0)
    return <div className="rounded-md border-2 border-dashed border-line p-8 text-center text-neutral-600">Tu pojawią się skojarzenia graczy…</div>;
  return (
    <div className={`grid gap-3 ${big ? 'grid-cols-2 sm:grid-cols-3 lg:grid-cols-4' : 'grid-cols-2 sm:grid-cols-3 lg:grid-cols-4'}`}>
      <AnimatePresence>
        {view.clues.map((c, i) => (
          <ClueCard key={`${c.playerId}-${c.cycle}`} clue={c} index={i} player={findP(view, c.playerId)} big={big} />
        ))}
      </AnimatePresence>
    </div>
  );
}

export function Clues() {
  const { view, act, me, isHost } = useGame();
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const turnId = view?.currentTurn ?? null;
  const myTurn = !!me && turnId === me.id;
  const lastTurn = useRef<string | null>(null);

  useEffect(() => {
    if (turnId && turnId !== lastTurn.current) {
      lastTurn.current = turnId;
      setText('');
      if (myTurn) {
        sfx.turn();
        if (navigator.vibrate) navigator.vibrate([30, 30, 30]);
        setTimeout(() => inputRef.current?.focus(), 250);
      }
    }
  }, [turnId, myTurn]);

  const prevClues = useRef(view?.clues.length ?? 0);
  useEffect(() => {
    const n = view?.clues.length ?? 0;
    if (n > prevClues.current) sfx.clue();
    prevClues.current = n;
  }, [view?.clues.length]);

  if (!view || !me) return null;
  const current = findP(view, turnId);
  const alreadySent = view.clues.some((c) => c.playerId === me.id && c.cycle === view.cycle);

  const send = async () => {
    const t = text.trim();
    if (!t || sending || alreadySent) return;
    setSending(true);
    const ok = await act('game:clue', { text: t });
    setSending(false);
    if (ok) setText('');
  };

  return (
    <Screen className="flex flex-col gap-5 py-5 pb-40">
      <PhaseHeading
        eyebrow={`Skojarzenia${view.cycle > view.settings.clueCycles ? ` · dodatkowa kolejka ${view.cycle} (to samo hasło)` : view.settings.clueCycles > 1 ? ` · kolejka ${view.cycle}/${view.settings.clueCycles}` : ''}`}
        title={myTurn ? <span className="text-gradient">Twoja kolej!</span> : <>Kolej: {current?.name ?? '…'}</>}
        right={<TimerRing endsAt={view.phaseEndsAt} total={view.settings.clueTime} />}
      />
      <div className="flex flex-wrap items-center gap-2">
        <SecretPill />
        <SecretGuessButton />
        {isHost && (
          <Button size="sm" variant="ghost" onClick={() => act('host:skip')}>
            Pomiń turę
          </Button>
        )}
      </div>
      <SpectatorNote />

      {/* kolejność */}
      <div className="glass no-scrollbar flex gap-2 overflow-x-auto p-3">
        {view.turnOrder.map((id, i) => {
          const p = findP(view, id);
          if (!p) return null;
          const done = view.clues.some((c) => c.playerId === id && c.cycle === view.cycle);
          const isCur = id === turnId;
          return (
            <div key={id} className="relative flex w-[72px] shrink-0 flex-col items-center gap-1 rounded-md px-1 py-2">
              {isCur && (
                <motion.div layoutId="turn-indicator" className="ring-brand absolute inset-0 rounded-md" transition={{ type: 'spring', stiffness: 400, damping: 30 }} />
              )}
              {isCur && (
                <motion.span className="absolute -top-1 text-sm" animate={{ y: [0, -4, 0] }} transition={{ duration: 0.8, repeat: Infinity }}>
                  ▼
                </motion.span>
              )}
              <div className="relative">
                <Avatar avatar={p.avatar} size={isCur ? 48 : 40} animate={isCur} dim={!p.connected || (!done && !isCur && i < view.turnOrder.indexOf(turnId ?? ''))} />
                {done && <span className="absolute -bottom-1 -right-1 grid h-5 w-5 place-items-center rounded-sm bg-ok font-pixel text-[10px] text-black">✓</span>}
              </div>
              <span className={`relative w-full truncate text-center text-[11px] font-bold ${isCur ? 'text-white' : 'text-neutral-500'}`}>{p.id === me.id ? 'Ty' : p.name}</span>
            </div>
          );
        })}
      </div>

      {/* Aktualny gracz — spotlight */}
      <AnimatePresence mode="wait">
        {current && !myTurn && (
          <motion.div key={current.id} initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.9 }} className="glass flex items-center gap-4 p-4">
            <PlayerBadge player={current} size={56} highlight meId={me.id} sub="myśli nad skojarzeniem…" />
            <div className="ml-auto flex gap-1">
              {[0, 1, 2].map((i) => (
                <motion.span key={i} className="h-2 w-2 bg-accent" animate={{ opacity: [0.2, 1, 0.2] }} transition={{ duration: 0.9, repeat: Infinity, delay: i * 0.15 }} />
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <ClueBoard />

      {/* Pole odpowiedzi */}
      <AnimatePresence>
        {myTurn && !alreadySent && (
          <motion.div
            initial={{ y: 120, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 120, opacity: 0 }}
            transition={{ type: 'spring', stiffness: 300, damping: 28 }}
            className="safe-bottom fixed inset-x-0 bottom-0 z-30 border-t-2 border-accent bg-ink-950"
          >
            <div className="mx-auto max-w-3xl px-4 pt-3">
              <p className="mb-2 text-center text-sm font-semibold text-neutral-300">
                {view.me.role === 'impostor' ? 'Udawaj, że znasz hasło. Bądź ogólnikowy, ale wiarygodny!' : 'Jedno skojarzenie — nie za oczywiste, Oszukista słucha!'}
              </p>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  send();
                }}
                className="flex gap-2"
              >
                <input
                  ref={inputRef}
                  className="input !rounded-md !py-4 !text-xl"
                  maxLength={LIMITS.clueMax}
                  value={text}
                  onChange={(e) => setText(e.target.value)}
                  placeholder="Twoje skojarzenie…"
                  enterKeyHint="send"
                  autoComplete="off"
                />
                <Button type="submit" size="lg" disabled={!text.trim()} loading={sending}>
                  Wyślij
                </Button>
              </form>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </Screen>
  );
}

// ===================== ETAP 3 — Dyskusja =====================
export function Discussion() {
  const { view, act, me } = useGame();
  if (!view || !me) return null;
  const participants = view.players.filter((p) => !p.spectator);
  const readyCount = participants.filter((p) => p.ready).length;
  const isParticipant = !!view.me.role;
  return (
    <Screen className="flex flex-col gap-5 py-5 pb-36">
      <PhaseHeading eyebrow="Etap 3 · Dyskusja" title={<>Kto tu <span className="text-gradient">kłamie?</span></>} right={<TimerRing endsAt={view.phaseEndsAt} total={view.settings.discussionTime} size={76} />} />
      <div className="flex flex-wrap items-center gap-2">
        <SecretPill />
        <SecretGuessButton />
        <span className="text-sm text-neutral-500">Porozmawiajcie na głos lub przez komunikator — przeanalizujcie każde skojarzenie!</span>
      </div>
      <SpectatorNote />

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {view.turnOrder.map((id, i) => {
          const p = findP(view, id);
          if (!p) return null;
          const clues = view.clues.filter((c) => c.playerId === id);
          return (
            <motion.div key={id} initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.06 }} className="glass border-brand fill-900 flex flex-col gap-3 p-4">
              <PlayerBadge player={p} size={44} meId={me.id} sub={p.ready ? '✓ gotów do głosowania' : 'dyskutuje…'} />
              <div className="flex flex-wrap gap-2">
                {clues.map((c) => (
                  <span
                    key={c.cycle}
                    className={`rounded-md px-3 py-1.5 font-display text-lg font-bold ${c.timedOut ? 'border-2 border-line italic text-neutral-600' : 'border-2 border-line bg-ink-800 text-white'}`}
                  >
                    {c.timedOut ? 'brak' : c.text}
                  </span>
                ))}
              </div>
            </motion.div>
          );
        })}
      </div>

      <div className="safe-bottom fixed inset-x-0 bottom-0 z-30 border-t border-line bg-ink-950">
        <div className="mx-auto flex max-w-5xl items-center gap-3 px-4 pt-3 sm:px-6">
          <div className="hidden flex-1 sm:block">
            <TimerBar endsAt={view.phaseEndsAt} total={view.settings.discussionTime} />
          </div>
          <span className="whitespace-nowrap text-sm text-neutral-500">
            Gotowi: {readyCount}/{participants.length}
          </span>
          {isParticipant && (
            <Button className="flex-1 sm:flex-none" disabled={me.ready} onClick={() => act('player:ready')}>
              {me.ready ? '✓ Czekam' : <>Gotów<span className="hidden sm:inline"> do głosowania</span></>}
            </Button>
          )}
        </div>
      </div>
    </Screen>
  );
}

// ===================== Tajny strzał Oszukisty =====================
/**
 * Oszukista może raz na rundę spróbować odgadnąć hasło — w swojej turze skojarzeń
 * albo w trakcie dyskusji. Inni gracze nic nie widzą; trafienie od razu kończy rundę.
 */
export function SecretGuessButton({ className = '' }: { className?: string }) {
  const { view, pushToast } = useGame();
  const [open, setOpen] = useState(false);
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const [usedLocal, setUsedLocal] = useState(false);
  const round = view?.round;
  useEffect(() => setUsedLocal(false), [round]);
  if (!view || view.me.role !== 'impostor') return null;
  const used = usedLocal || view.me.secretGuessUsed;
  if (used)
    return <span className={`chip !border-rose-400/30 !text-rose-200/70 ${className}`}>Szansa na strzał wykorzystana</span>;
  if (!view.me.canSecretGuess) return null;

  const submit = async () => {
    if (!text.trim()) return;
    setSending(true);
    const r = await call<{ correct: boolean }>('game:secretGuess', { text });
    setSending(false);
    if (!r.ok) return pushToast('error', r.error);
    setOpen(false);
    if (!r.correct) {
      setUsedLocal(true);
      sfx.lose();
      pushToast('warning', 'Pudło! Spokojnie — nikt się o tym nie dowiedział. Graj dalej.');
    }
  };

  return (
    <>
      <motion.button
        whileTap={{ scale: 0.94 }}
        whileHover={{ scale: 1.04 }}
        onClick={() => {
          sfx.pop();
          setOpen(true);
        }}
        className={`flex items-center gap-2 rounded-md border-2 border-danger bg-ink-900 px-3 py-1.5 text-sm text-danger shadow-px-sm hover:bg-danger hover:text-black ${className}`}
      >
        Zgadnij hasło
        <span className="font-pixel text-[9px] uppercase opacity-70">1x</span>
      </motion.button>
      <Modal open={open} onClose={() => setOpen(false)} title="Tajny strzał">
        <div className="flex flex-col gap-4">
          <p className="text-neutral-300">
            Masz <b>jedną</b> próbę w tej rundzie. Jeśli trafisz — od razu wygrywasz. Jeśli spudłujesz, <b>nikt się nie dowie</b>, a gra toczy się dalej.
          </p>
          {view.me.category && <span className="chip w-fit !text-sm">Podpowiedź: {catLabel(view.me.category)}</span>}
          <div className="flex flex-wrap gap-2">
            {view.clues
              .filter((c) => !c.timedOut)
              .map((c) => (
                <span key={c.playerId + c.cycle} className="chip !text-sm">
                  {c.text}
                </span>
              ))}
          </div>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              submit();
            }}
            className="flex flex-col gap-3"
          >
            <input autoFocus className="input !py-4 text-center !text-2xl" maxLength={LIMITS.guessMax} value={text} onChange={(e) => setText(e.target.value)} placeholder="Tajne hasło to…" autoComplete="off" enterKeyHint="send" />
            <Button type="submit" size="lg" disabled={!text.trim()} loading={sending}>
              Zgaduję!
            </Button>
          </form>
        </div>
      </Modal>
    </>
  );
}

// ===================== ETAP 4 — Głosowanie =====================
export function Voting() {
  const { view, act, me } = useGame();
  const [selected, setSelected] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const revote = view?.voting?.revote;
  useEffect(() => setSelected(null), [revote]);
  if (!view || !me || !view.voting) return null;
  const v = view.voting;
  const participants = view.players.filter((p) => !p.spectator);
  const voted = participants.filter((p) => p.hasVoted).length;
  const canVote = !!view.me.role && !v.myVote;

  const submit = async () => {
    if (!selected) return;
    setSending(true);
    const ok = await act('game:vote', { targetId: selected });
    setSending(false);
    if (ok) {
      sfx.vote();
      if (navigator.vibrate) navigator.vibrate(50);
    }
  };

  return (
    <Screen className="flex flex-col gap-5 py-5 pb-36">
      <PhaseHeading
        eyebrow={v.revote ? 'Dogrywka po remisie' : 'Etap 4 · Tajne głosowanie'}
        title={<>Kto jest <span className="text-gradient">Oszukistą?</span></>}
        right={<TimerRing endsAt={view.phaseEndsAt} total={view.settings.voteTime} />}
      />
      {v.revote && (
        <motion.div initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className="rounded-md border-2 border-amber-300/40 bg-amber-400/10 p-3 text-center font-semibold text-amber-100">
          Remis! Głosujecie ponownie — tylko na remisujących graczy. Kolejny remis oznacza wygraną Oszukisty.
        </motion.div>
      )}
      <SpectatorNote />

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
        {[...v.candidates].sort((a, b) => Number(a === me.id) - Number(b === me.id)).map((id, i) => {
          const p = findP(view, id);
          if (!p) return null;
          const isMe = id === me.id;
          const isSel = selected === id || v.myVote === id;
          const clues = view.clues.filter((c) => c.playerId === id && !c.timedOut).map((c) => c.text);
          return (
            <motion.button
              key={id}
              initial={{ opacity: 0, y: 20, scale: 0.9 }}
              animate={{ opacity: 1, y: 0, scale: isSel ? 1.03 : 1 }}
              transition={{ delay: i * 0.04, type: 'spring', stiffness: 300, damping: 22 }}
              whileTap={canVote && !isMe ? { scale: 0.94 } : undefined}
              disabled={!canVote || isMe}
              onClick={() => {
                sfx.pop();
                setSelected(id);
              }}
              className={`relative flex flex-col items-center gap-2 overflow-hidden rounded-md border-2 p-4 text-center transition ${
                isSel
                  ? 'border-brand -translate-y-1 shadow-px'
                  : 'border-brand'
              } ${isMe ? 'opacity-40' : ''}`}
            >
              {isSel && (
                <motion.span initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="bg-brand absolute right-2 top-2 rounded-sm px-1.5 py-0.5 font-pixel text-[9px] uppercase text-black">
                  {v.myVote ? 'Twój głos' : 'Wybrany'}
                </motion.span>
              )}
              <Avatar avatar={p.avatar} size={64} dim={!p.connected} />
              <span className="w-full truncate font-display text-lg font-bold">{p.name}</span>
              {isMe && <span className="text-xs text-neutral-500">(nie możesz na siebie)</span>}
              <span className="line-clamp-2 text-xs text-neutral-500">{clues.length ? `„${clues.join('”, „')}”` : '—'}</span>
              <span className={`absolute bottom-2 left-2 h-2.5 w-2.5 ${p.hasVoted ? 'bg-ok' : 'bg-ink-700'}`} title={p.hasVoted ? 'Zagłosował' : 'Jeszcze nie głosował'} />
            </motion.button>
          );
        })}
        {/* Pominięcie głosowania */}
        {(() => {
          const isSel = selected === SKIP_VOTE || v.myVote === SKIP_VOTE;
          return (
            <motion.button
              initial={{ opacity: 0, y: 20, scale: 0.9 }}
              animate={{ opacity: 1, y: 0, scale: isSel ? 1.03 : 1 }}
              transition={{ delay: v.candidates.length * 0.04, type: 'spring', stiffness: 300, damping: 22 }}
              whileTap={canVote ? { scale: 0.94 } : undefined}
              disabled={!canVote}
              onClick={() => {
                sfx.pop();
                setSelected(SKIP_VOTE);
              }}
              className={`relative flex flex-col items-center justify-center gap-2 rounded-md border-2 border-dashed p-4 text-center transition ${
                isSel ? 'border-brand -translate-y-1 shadow-px' : 'border-line bg-ink-800 enabled:hover:border-neutral-600'
              }`}
            >
              {isSel && (
                <motion.span initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="bg-brand absolute right-2 top-2 rounded-sm px-1.5 py-0.5 font-pixel text-[9px] uppercase text-black">
                  {v.myVote ? 'Twój wybór' : 'Wybrane'}
                </motion.span>
              )}
              <span className="grid h-16 w-16 place-items-center font-pixel text-4xl text-neutral-500">–</span>
              <span className="font-display text-lg font-bold">Pomiń głos</span>
              <span className="text-xs text-neutral-500">Nie wskazuję nikogo</span>
            </motion.button>
          );
        })()}
      </div>
      <p className="text-center text-xs text-neutral-600">
        Jeśli „Pomiń” zbierze tyle samo głosów co najczęściej wskazany gracz (lub więcej), nikt nie odpada — gra toczy się dalej z tym samym hasłem: kolejna kolejka skojarzeń, dyskusja i nowe głosowanie.
      </p>

      <div className="safe-bottom fixed inset-x-0 bottom-0 z-30 border-t border-line bg-ink-950">
        <div className="mx-auto flex max-w-5xl flex-col gap-2 px-4 pt-3 sm:flex-row sm:items-center sm:px-6">
          <div className="flex flex-1 items-center gap-3">
            <div className="flex -space-x-2">
              {participants.map((p) => (
                <motion.div key={p.id} animate={{ opacity: p.hasVoted ? 1 : 0.3, y: p.hasVoted ? [0, -6, 0] : 0 }} title={p.name}>
                  <Avatar avatar={p.avatar} size={26} animate={false} />
                </motion.div>
              ))}
            </div>
            <span className="text-sm text-neutral-500">
              Głosy: {voted}/{participants.length}
            </span>
          </div>
          {view.me.role &&
            (v.myVote ? (
              <div className="flex items-center justify-center gap-2 rounded-md bg-emerald-400/10 px-5 py-3 font-semibold text-emerald-200">
                {v.myVote === SKIP_VOTE ? '✓ Pominąłeś głos' : `✓ Głos oddany na ${findP(view, v.myVote)?.name}`} — wyniki po zakończeniu głosowania
              </div>
            ) : (
              <Button size="lg" disabled={!selected} loading={sending} onClick={submit}>
                {selected === SKIP_VOTE ? 'Pomijam głos' : selected ? `Głosuję na ${findP(view, selected)?.name}` : 'Wybierz podejrzanego'}
              </Button>
            ))}
        </div>
      </div>
    </Screen>
  );
}
