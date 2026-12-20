import { AnimatePresence, motion } from 'framer-motion';
import { useEffect, useRef, useState } from 'react';
import { LIMITS } from '../../shared/types';
import { Avatar } from '../components/Avatar';
import { PixelCrown, PlayerBadge } from '../components/GameChrome';
import { Button, Screen, TimerRing, fireConfetti } from '../components/ui';
import { useGame } from '../lib/game';
import { sfx } from '../lib/sound';
import { catLabel, findP } from './Round';

// ===================== Werdykt — napięcie przed ujawnieniem =====================
export function Verdict() {
  const { view, prefs } = useGame();
  const [step, setStep] = useState(prefs.animations ? 0 : 3);
  useEffect(() => {
    if (!prefs.animations) return;
    sfx.drum();
    const t = [setTimeout(() => setStep(1), 2600), setTimeout(() => setStep(2), 4000), setTimeout(() => setStep(3), 5200)];
    return () => t.forEach(clearTimeout);
  }, [prefs.animations]);
  const v = view?.verdict;
  useEffect(() => {
    if (step === 3 && v) {
      if (v.accusedId && v.accusedWasImpostor) sfx.reveal();
      else sfx.lose();
    }
  }, [step, v]);
  if (!view || !v) return null;
  const accused = findP(view, v.accusedId);
  const max = Math.max(1, ...v.tally.map((t) => t.votes));

  return (
    <Screen className="flex min-h-[calc(100dvh-64px)] flex-col items-center justify-center gap-8 py-8 text-center">
      <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="label">
        {v.revote ? 'Wyniki dogrywki' : 'Wyniki głosowania'}
      </motion.p>

      <AnimatePresence mode="wait">
        {step < 1 ? (
          <motion.div key="bars" exit={{ opacity: 0, scale: 0.95 }} className="flex w-full max-w-lg flex-col gap-2.5">
            <motion.h2 animate={{ opacity: [0.5, 1, 0.5] }} transition={{ duration: 1, repeat: Infinity }} className="mb-3 font-display text-3xl font-bold">
              Liczymy głosy…
            </motion.h2>
            {v.tally.map((t, i) => {
              const p = findP(view, t.playerId);
              if (!p) return null;
              return (
                <motion.div key={t.playerId} initial={{ opacity: 0, x: -30 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: i * 0.12 }} className="flex items-center gap-3">
                  <Avatar avatar={p.avatar} size={36} animate={false} />
                  <span className="w-24 truncate text-left text-sm font-bold">{p.name}</span>
                  <div className="h-7 flex-1 overflow-hidden rounded-sm border-2 border-line bg-ink-950">
                    <motion.div
                      className="flex h-full items-center justify-end bg-accent pr-2 font-pixel text-xs text-black"
                      initial={{ width: 0 }}
                      animate={{ width: `${Math.max(8, (t.votes / max) * 100)}%` }}
                      transition={{ delay: 0.6 + i * 0.12, duration: 1.2, ease: 'easeOut' }}
                    >
                      {t.votes}
                    </motion.div>
                  </div>
                </motion.div>
              );
            })}
            {v.skips > 0 && (
              <motion.div initial={{ opacity: 0, x: -30 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: v.tally.length * 0.12 }} className="flex items-center gap-3">
                <span className="grid h-9 w-9 place-items-center font-pixel text-xl text-neutral-500">–</span>
                <span className="w-24 truncate text-left text-sm font-bold">Pominięte</span>
                <div className="h-7 flex-1 overflow-hidden rounded-sm border-2 border-line bg-ink-950">
                  <motion.div
                    className="flex h-full items-center justify-end bg-neutral-500 pr-2 font-pixel text-xs text-black"
                    initial={{ width: 0 }}
                    animate={{ width: `${Math.max(8, (v.skips / Math.max(max, v.skips)) * 100)}%` }}
                    transition={{ delay: 0.6 + v.tally.length * 0.12, duration: 1.2, ease: 'easeOut' }}
                  >
                    {v.skips}
                  </motion.div>
                </div>
              </motion.div>
            )}
          </motion.div>
        ) : v.tie || !accused ? (
          <motion.div key="tie" initial={{ scale: 2.5, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: 'spring', stiffness: 200, damping: 12 }} className="flex flex-col items-center gap-4">
            <div className="font-pixel text-6xl text-neutral-500">{v.skipWon ? '–' : v.tie ? '=' : '?'}</div>
            <h2 className="font-pixel text-5xl font-bold uppercase text-accent" style={{ textShadow: '4px 4px 0 #000' }}>{v.skipWon ? 'POMINIĘTO!' : v.tie ? 'REMIS!' : 'BRAK GŁOSÓW'}</h2>
            <p className="max-w-md text-lg text-neutral-300">
              {v.skipWon
                ? 'Nikt nie odpada — gramy dalej z tym samym hasłem. Kolejna kolejka skojarzeń!'
                : v.tie && !v.revote
                ? 'Za chwilę dogrywka między remisującymi graczami…'
                : v.tie
                  ? 'Znowu remis! Nikt nie zostaje wskazany…'
                  : 'Nikt nie oddał głosu…'}
            </p>
            {v.tie && !v.skipWon && (
              <div className="flex gap-3">
                {v.tally
                  .filter((t) => t.votes === v.tally[0].votes)
                  .map((t) => {
                    const p = findP(view, t.playerId);
                    return p ? <Avatar key={p.id} avatar={p.avatar} size={64} /> : null;
                  })}
              </div>
            )}
          </motion.div>
        ) : (
          <motion.div key="accused" initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="relative flex flex-col items-center gap-4">
            <p className="relative text-xl font-semibold text-neutral-300">Gracze wskazali…</p>
            <motion.div initial={{ scale: 0.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ duration: 0.3, ease: 'easeOut' }} className="relative">
              <Avatar avatar={accused.avatar} size={150} />
            </motion.div>
            <motion.h2 initial={{ y: 20, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ delay: 0.3 }} className="relative font-display text-5xl font-bold">
              {accused.name}
            </motion.h2>
            <AnimatePresence>
              {step >= 3 && (
                <motion.div
                  initial={{ scale: 1.6, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1, x: [0, -6, 6, -3, 0] }}
                  transition={{ duration: 0.35, ease: 'easeOut' }}
                  className={`relative rounded-md border-4 bg-ink-900 px-6 py-3 font-pixel text-2xl font-bold uppercase shadow-px sm:text-3xl ${
                    v.accusedWasImpostor ? 'border-danger text-danger' : 'border-info text-info'
                  }`}
                >
                  {v.accusedWasImpostor ? 'To Oszukista!' : 'Niewinny!'}
                </motion.div>
              )}
            </AnimatePresence>
            {step >= 3 && (
              <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.6 }} className="relative text-neutral-300">
                {v.accusedWasImpostor ? 'Ale to jeszcze nie koniec — ostatnia szansa na odgadnięcie hasła!' : 'Prawdziwy Oszukista śmieje się w ukryciu…'}
              </motion.p>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </Screen>
  );
}

// ===================== ETAP 5 — Ostatnia szansa =====================
export function LastChance() {
  const { view, act, me } = useGame();
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  if (!view || !me || !view.lastChance) return null;
  const imp = findP(view, view.lastChance.impostorId);
  const isMe = view.lastChance.impostorId === me.id;

  return (
    <Screen className="flex min-h-[calc(100dvh-64px)] flex-col items-center justify-center gap-6 py-8 text-center">
      <TimerRing endsAt={view.phaseEndsAt} total={35} size={84} />
      <motion.h2 initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="font-pixel text-3xl font-bold uppercase sm:text-4xl">
        Ostatnia <span className="text-gradient">szansa!</span>
      </motion.h2>
      {imp && (
        <div className="relative">
          <Avatar avatar={imp.avatar} size={120} />
        </div>
      )}
      {isMe ? (
        <div className="flex w-full max-w-md flex-col gap-3">
          <p className="text-lg text-neutral-300">Zostałeś zdemaskowany! Odgadnij tajne hasło, a i tak wygrasz.</p>
          {view.me.category && <span className="chip mx-auto !text-sm">Kategoria: {catLabel(view.me.category)}</span>}
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (!text.trim()) return;
              setSending(true);
              await act('game:guess', { text });
              setSending(false);
            }}
            className="flex flex-col gap-3"
          >
            <input autoFocus className="input !py-4 text-center !text-2xl" maxLength={LIMITS.guessMax} value={text} onChange={(e) => setText(e.target.value)} placeholder="Tajne hasło to…" enterKeyHint="send" autoComplete="off" />
            <Button type="submit" size="xl" disabled={!text.trim()} loading={sending}>
              Zgaduję!
            </Button>
          </form>
          <div className="mt-2 flex flex-wrap justify-center gap-2">
            {view.clues
              .filter((c) => !c.timedOut)
              .map((c) => (
                <span key={c.playerId + c.cycle} className="chip !text-sm">
                  {c.text}
                </span>
              ))}
          </div>
        </div>
      ) : (
        <div className="flex flex-col items-center gap-3">
          <p className="text-xl text-neutral-300">
            <b>{imp?.name}</b> próbuje odgadnąć hasło
            <motion.span animate={{ opacity: [0, 1, 0] }} transition={{ duration: 1.2, repeat: Infinity }}>
              …
            </motion.span>
          </p>
          {view.me.word && (
            <p className="text-neutral-500">
              Trzymajcie kciuki, żeby nie trafił w „<b className="text-white">{view.me.word}</b>”!
            </p>
          )}
        </div>
      )}
    </Screen>
  );
}

// ===================== ETAP 6 — Podsumowanie =====================
export function Summary() {
  const { view, act, me, isHost, prefs } = useGame();
  const [busy, setBusy] = useState(false);
  const fired = useRef(false);
  const r = view?.result;
  const myRole = r && me ? (r.impostorIds.includes(me.id) ? 'impostor' : 'crew') : null;
  const participated = !!r && !!me && r.votes.some((v) => v.voterId === me.id);
  const iWon = participated && r && ((r.winner === 'crew' && myRole === 'crew') || (r.winner === 'impostor' && myRole === 'impostor'));

  useEffect(() => {
    if (!r || fired.current) return;
    fired.current = true;
    if (iWon) {
      sfx.win();
      setTimeout(() => fireConfetti(prefs.animations), 400);
    } else if (participated) sfx.lose();
    else sfx.win();
  }, [r, iWon, participated, prefs.animations]);

  if (!view || !me || !r) return null;
  const imps = r.impostorIds.map((id) => findP(view, id)).filter(Boolean);
  const crewWin = r.winner === 'crew';
  const headline = crewWin ? (myRole === 'impostor' && participated ? 'ZDEMASKOWANY!' : 'WYGRALIŚCIE!') : 'OSZUKISTA WYGRYWA!';
  const ranking = [...view.players].sort((a, b) => b.score - a.score);
  const hostName = view.players.find((p) => p.isHost)?.name;

  return (
    <Screen className="flex flex-col gap-5 py-6 pb-36">
      {/* Wielki napis */}
      <section className="relative flex flex-col items-center gap-3 overflow-hidden py-6 text-center">
        <motion.span initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="label">
          Runda {r.round} · koniec
        </motion.span>
        <motion.h1
          initial={{ scale: 0.6, opacity: 0 }}
          animate={{ scale: [0.6, 1.08, 1], opacity: 1 }}
          transition={{ duration: 0.45, ease: 'easeOut', delay: 0.1 }}
          className={`relative font-pixel text-4xl font-bold uppercase leading-tight sm:text-6xl ${crewWin ? 'text-accent' : 'text-danger'}`}
          style={{ textShadow: '4px 4px 0 #000' }}
        >
          {headline}
        </motion.h1>
        <motion.p initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.5 }} className="relative max-w-xl text-lg text-neutral-300">
          {r.reason}
        </motion.p>
        {participated && (
          <motion.span initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.7 }} className={`relative chip ${iWon ? '!border-ok !text-ok' : '!border-danger !text-danger'}`}>
            {iWon ? `Wygrywasz! +${r.scoreDelta[me.id] ?? 0} pkt` : `Tym razem przegrana${r.scoreDelta[me.id] ? ` (+${r.scoreDelta[me.id]} pkt za trafny głos)` : ''}`}
          </motion.span>
        )}
      </section>

      {/* Hasło + Oszukista */}
      <div className="grid gap-4 md:grid-cols-2">
        <motion.div initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.3 }} className="glass flex flex-col items-center gap-2 p-6 text-center">
          <span className="label">Tajne hasło</span>
          <span className="break-words font-display text-4xl font-bold text-accent">{r.word}</span>
          <span className="chip">{catLabel(r.category)}</span>
          {r.guess !== null && (
            <span className={`mt-1 text-sm ${r.guessCorrect ? 'text-ok' : 'text-danger'}`}>
              Strzał Oszukisty: „{r.guess || '—'}” {r.guessCorrect ? '✓ trafiony!' : '✕ pudło'}
            </span>
          )}
          {(r.secretGuesses ?? []).map((g) => (
            <span key={g.playerId} className={`text-sm ${g.correct ? 'text-ok' : 'text-danger'}`}>
              Tajny strzał {findP(view, g.playerId)?.name}: „{g.text}” {g.correct ? '✓ trafiony!' : '✕ pudło (nikt nie wiedział)'}
            </span>
          ))}
        </motion.div>
        <motion.div initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.4 }} className="glass flex flex-col items-center gap-3 p-6 text-center">
          <span className="label">{imps.length > 1 ? 'Oszukiści' : 'Oszukistą był(a)'}</span>
          <div className="flex flex-wrap justify-center gap-4">
            {imps.map((p) => (
              <div key={p!.id} className="flex flex-col items-center gap-1">
                <div className="relative">
                  <Avatar avatar={p!.avatar} size={84} />
                  <span className="absolute -bottom-1 -right-2 text-2xl">🕵️</span>
                </div>
                <span className="font-display text-xl font-bold">{p!.name}</span>
              </div>
            ))}
            {imps.length === 0 && <span className="text-neutral-500">Oszukista opuścił grę</span>}
          </div>
        </motion.div>
      </div>

      {/* Głosy + skojarzenia */}
      <div className="grid gap-4 md:grid-cols-2">
        <div className="glass p-5">
          <h3 className="mb-3 font-display text-lg font-bold">Jak głosowano</h3>
          <ul className="flex flex-col gap-2">
            {r.votes.map((v, i) => {
              const voter = findP(view, v.voterId);
              const target = findP(view, v.targetId);
              const good = v.targetId && r.impostorIds.includes(v.targetId);
              return (
                <motion.li key={v.voterId} initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.5 + i * 0.05 }} className="flex items-center gap-2 rounded-md bg-ink-800 p-2 text-sm">
                  {voter && <Avatar avatar={voter.avatar} size={28} animate={false} />}
                  <span className="truncate font-semibold">{voter?.name ?? '—'}</span>
                  <span className="text-neutral-600">→</span>
                  {target ? (
                    <>
                      <Avatar avatar={target.avatar} size={28} animate={false} />
                      <span className="truncate font-semibold">{target.name}</span>
                    </>
                  ) : v.skipped ? (
                    <span className="text-neutral-400">pominął głos</span>
                  ) : (
                    <span className="italic text-neutral-600">nie zagłosował</span>
                  )}
                  <span className={`ml-auto font-pixel ${good ? 'text-ok' : 'text-danger'}`}>{good ? '✓' : v.targetId ? '×' : ''}</span>
                </motion.li>
              );
            })}
          </ul>
        </div>
        <div className="glass p-5">
          <h3 className="mb-3 font-display text-lg font-bold">Wszystkie skojarzenia</h3>
          <div className="flex flex-wrap gap-2">
            {r.clues.map((c) => {
              const p = findP(view, c.playerId);
              const imp = r.impostorIds.includes(c.playerId);
              return (
                <span key={c.playerId + c.cycle} className={`flex items-center gap-1.5 rounded-md border-2 px-2.5 py-1.5 text-sm ${imp ? 'border-danger/70 bg-ink-800' : 'border-line bg-ink-800'}`}>
                  {p && <Avatar avatar={p.avatar} size={20} animate={false} />}
                  <b className={c.timedOut ? 'italic text-neutral-600' : ''}>{c.timedOut ? 'brak' : c.text}</b>
                  {imp && <span className="font-pixel text-[9px] uppercase text-danger" title="Oszukista">osz</span>}
                </span>
              );
            })}
          </div>
        </div>
      </div>

      {/* Ranking + statystyki */}
      <div className="glass p-5">
        <h3 className="mb-3 font-display text-lg font-bold">{view.isFinal ? 'Klasyfikacja końcowa' : `Ranking po rundzie ${view.round}/${view.settings.rounds}`}</h3>
        {view.isFinal && ranking.length >= 3 && (
          <div className="mb-5 flex items-end justify-center gap-3">
            {[ranking[1], ranking[0], ranking[2]].map((p, i) => {
              const place = [2, 1, 3][i];
              const h = { 1: 'h-28', 2: 'h-20', 3: 'h-14' }[place];
              return (
                <motion.div key={p.id} initial={{ y: 60, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ delay: 0.6 + (3 - place) * 0.2, type: 'spring' }} className="flex w-24 flex-col items-center gap-1">
                  {place === 1 && <PixelCrown size={24} />}
                  <Avatar avatar={p.avatar} size={place === 1 ? 72 : 56} />
                  <span className="w-full truncate text-center text-sm font-bold">{p.name}</span>
                  <div className={`flex w-full items-start justify-center rounded-t-sm border-2 border-b-0 pt-2 font-pixel text-2xl ${h} ${place === 1 ? 'border-accent bg-accent text-black' : 'border-line bg-ink-800 text-neutral-300'}`}>
                    {place}
                  </div>
                </motion.div>
              );
            })}
          </div>
        )}
        <div className="-mx-2 overflow-x-auto">
          <table className="w-full min-w-[560px] text-sm">
            <thead>
              <tr className="text-left text-[11px] uppercase tracking-wider text-neutral-600">
                <th className="px-2 py-2">#</th>
                <th className="px-2 py-2">Gracz</th>
                <th className="px-2 py-2 text-right">Punkty</th>
                <th className="px-2 py-2 text-right" title="Wygrane rundy">Wygrane</th>
                <th className="px-2 py-2 text-right" title="Ile razy był Oszukistą">Oszukista</th>
                <th className="px-2 py-2 text-right" title="Trafne głosy">Trafne</th>
                <th className="px-2 py-2 text-right" title="Otrzymane głosy">Podejrzenia</th>
              </tr>
            </thead>
            <tbody>
              {ranking.map((p, i) => {
                const st = view.stats[p.id];
                const d = r.scoreDelta[p.id] ?? 0;
                return (
                  <motion.tr key={p.id} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.6 + i * 0.05 }} className={`border-t border-line ${p.id === me.id ? 'bg-accent/[0.06]' : ''}`}>
                    <td className="px-2 py-2.5 font-display font-bold text-neutral-500">{i + 1}</td>
                    <td className="px-2 py-2.5">
                      <PlayerBadge player={p} size={32} meId={me.id} />
                    </td>
                    <td className="px-2 py-2.5 text-right font-display text-lg font-bold">
                      {p.score}
                      {d > 0 && <span className="ml-1 font-pixel text-[10px] text-ok">+{d}</span>}
                    </td>
                    <td className="px-2 py-2.5 text-right">{st?.wins ?? 0}</td>
                    <td className="px-2 py-2.5 text-right">{st?.timesImpostor ?? 0}</td>
                    <td className="px-2 py-2.5 text-right">{st?.correctVotes ?? 0}</td>
                    <td className="px-2 py-2.5 text-right">{st?.votesReceived ?? 0}</td>
                  </motion.tr>
                );
              })}
            </tbody>
          </table>
        </div>
        {view.history.length > 1 && (
          <div className="mt-4 flex flex-wrap gap-2">
            {view.history.map((h) => (
              <span key={h.round} className={`chip ${h.winner === 'crew' ? '' : '!border-danger/60'}`}>
                R{h.round}: {h.word} · {h.winner === 'crew' ? 'gracze' : 'Oszukista'}
              </span>
            ))}
          </div>
        )}
      </div>

      {/* Akcje */}
      <div className="safe-bottom fixed inset-x-0 bottom-0 z-30 border-t border-line bg-ink-950">
        <div className="mx-auto flex max-w-5xl items-center justify-end gap-2 px-4 pt-3 sm:px-6">
          {isHost ? (
            view.isFinal ? (
              // Po ostatniej rundzie: powrót całego pokoju do lobby (tam można zmienić ustawienia i zacząć od nowa)
              <Button
                size="xl"
                className="flex-1 !px-4 sm:flex-none sm:!px-10"
                loading={busy}
                onClick={async () => {
                  setBusy(true);
                  await act('host:lobby');
                  setBusy(false);
                }}
              >
                Graj od nowa
              </Button>
            ) : (
              <>
                <Button variant="secondary" className="shrink-0" onClick={() => act('host:lobby')}>
                  Zakończ<span className="hidden sm:inline">&nbsp;grę</span>
                </Button>
                <Button
                  size="xl"
                  className="flex-1 !px-4 sm:flex-none sm:!px-8"
                  loading={busy}
                  onClick={async () => {
                    setBusy(true);
                    await act('host:next');
                    setBusy(false);
                  }}
                >
                  Runda {view.round + 1}/{view.settings.rounds}
                </Button>
              </>
            )
          ) : (
            <p className="py-3 text-center font-semibold text-neutral-300 sm:flex-1">
              Czekamy na gospodarza ({hostName}) — {view.isFinal ? 'za chwilę wracamy do lobby i gramy od nowa!' : 'zaraz kolejna runda!'}
            </p>
          )}
        </div>
      </div>
    </Screen>
  );
}
