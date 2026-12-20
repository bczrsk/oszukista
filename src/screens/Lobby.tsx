import { AnimatePresence, motion } from 'framer-motion';
import { useState } from 'react';
import { CATEGORIES, DIFFICULTIES, LIMITS, type Avatar as AvatarT, type Settings } from '../../shared/types';
import { PlayerBadge } from '../components/GameChrome';
import { ProfileEditor } from '../components/ProfileEditor';
import { SettingsForm } from '../components/SettingsForm';
import { Button, Modal, Screen, Spinner, stagger, useCopy } from '../components/ui';
import { useGame } from '../lib/game';
import { sfx } from '../lib/sound';

export function inviteLink(code: string) {
  return `${window.location.origin}/r/${code}`;
}

export function Lobby() {
  const { view, isHost, act, me, setProfile } = useGame();
  const { copied, copy } = useCopy();
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [draft, setDraft] = useState<{ name: string; avatar: AvatarT } | null>(null);
  const [menuFor, setMenuFor] = useState<string | null>(null);
  const [starting, setStarting] = useState(false);
  if (!view || !me) return null;

  const link = inviteLink(view.code);
  const online = view.players.filter((p) => p.connected).length;
  const canStart = online >= LIMITS.minPlayers;
  const s = view.settings;
  const cats = s.categories.includes('losowe')
    ? 'Wszystkie kategorie'
    : s.categories.map((c) => CATEGORIES.find((x) => x.id === c)?.emoji + ' ' + CATEGORIES.find((x) => x.id === c)?.name).join(', ');

  const saveProfile = async () => {
    if (!draft) return;
    const ok = await act('player:update', draft);
    if (ok) {
      setProfile(draft);
      setProfileOpen(false);
    }
  };

  return (
    <Screen className="flex flex-col gap-5 py-5 pb-32">
      {/* Kod i zaproszenie */}
      <motion.section variants={stagger.container} initial="hidden" animate="show" className="grid gap-4 lg:grid-cols-[1.1fr_1fr]">
        <motion.div variants={stagger.item} className="glass relative overflow-hidden p-5 sm:p-7">
          <span className="label">Kod pokoju</span>
          <div className="mt-1 flex flex-wrap items-center gap-3">
            <motion.button
              whileTap={{ scale: 0.95 }}
              onClick={() => copy(view.code, 'code', 'Kod skopiowany!')}
              className="font-pixel text-5xl font-bold tracking-[0.15em] text-accent sm:text-6xl" style={{ textShadow: '4px 4px 0 #000' }}
              title="Kliknij, aby skopiować"
            >
              {view.code}
            </motion.button>
          </div>
          <div className="mt-4 flex flex-wrap gap-2">
            <Button size="sm" variant="secondary" onClick={() => copy(view.code, 'code', 'Kod skopiowany!')}>
              {copied === 'code' ? '✓ Skopiowano' : 'Kopiuj kod'}
            </Button>
            <Button size="sm" onClick={() => copy(link, 'link', 'Link zaproszenia skopiowany!')}>
              {copied === 'link' ? '✓ Skopiowano' : 'Kopiuj link'}
            </Button>
          </div>
          <p className="mt-3 truncate text-xs text-neutral-600">{link}</p>
        </motion.div>

        <motion.div variants={stagger.item} className="glass flex flex-col gap-3 p-5 sm:p-7">
          <div className="flex items-center justify-between">
            <span className="label">Zasady</span>
            <Button size="sm" variant="secondary" onClick={() => setSettingsOpen(true)}>
              {isHost ? 'Ustawienia' : 'Podgląd'}
            </Button>
          </div>
          <div className="grid grid-cols-3 gap-2 text-center">
            {[
              ['', s.rounds, 'rund'],
              ['', s.impostors, s.impostors === 1 ? 'Oszukista' : 'Oszukistów'],
              ['', `${s.clueTime}s`, 'na skojarzenie'],
            ].map(([e, v, l]) => (
              <div key={String(l)} className="rounded-md border-2 border-line bg-ink-950 p-3">
                <div className="font-pixel text-2xl text-accent">{v}</div>
                <div className="mt-1 text-sm text-neutral-500">{l}{e}</div>
              </div>
            ))}
          </div>
          <p className="text-sm text-neutral-500">
            {cats} · {DIFFICULTIES.find((d) => d.id === s.difficulty)?.name} · dyskusja {s.discussionTime}s · głosowanie {s.voteTime}s
          </p>
        </motion.div>
      </motion.section>

      {/* Gracze */}
      <section className="glass p-5 sm:p-7">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="font-display text-2xl font-bold">
            Gracze <span className="text-neutral-600">{view.players.length}/{LIMITS.maxPlayers}</span>
          </h2>
          <Button
            size="sm"
            variant="secondary"
            onClick={() => {
              setDraft({ name: me.name, avatar: me.avatar });
              setProfileOpen(true);
            }}
          >
            Mój profil
          </Button>
        </div>
        <motion.ul layout className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <AnimatePresence>
            {view.players.map((p) => (
              <motion.li
                layout
                key={p.id}
                initial={{ opacity: 0, scale: 0.6, y: 20 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.6, x: -40 }}
                transition={{ type: 'spring', stiffness: 380, damping: 24 }}
                className={`relative flex items-center justify-between rounded-md border-2 p-3 ${p.id === me.id ? 'border-brand shadow-px' : 'border-brand'}`}
              >
                <PlayerBadge player={p} meId={me.id} sub={p.isHost ? 'Gospodarz' : p.connected ? 'Gotowy do gry' : 'Rozłączony…'} />
                {isHost && p.id !== me.id && (
                  <div className="relative">
                    <button onClick={() => setMenuFor(menuFor === p.id ? null : p.id)} className="grid h-9 w-9 place-items-center rounded-md text-neutral-500 hover:bg-ink-700 hover:text-white" aria-label={`Opcje gracza ${p.name}`}>
                      ⋯
                    </button>
                    <AnimatePresence>
                      {menuFor === p.id && (
                        <motion.div
                          initial={{ opacity: 0, scale: 0.9, y: -6 }}
                          animate={{ opacity: 1, scale: 1, y: 0 }}
                          exit={{ opacity: 0, scale: 0.9 }}
                          className="glass-strong absolute right-0 top-10 z-20 flex w-52 flex-col gap-1 !rounded-md p-1.5"
                        >
                          <button
                            className="rounded-md px-3 py-2.5 text-left text-sm font-semibold hover:bg-ink-700"
                            onClick={async () => {
                              setMenuFor(null);
                              await act('host:transfer', { playerId: p.id });
                            }}
                          >
                            Przekaż koronę
                          </button>
                          <button
                            className="rounded-md px-3 py-2.5 text-left text-sm font-semibold text-danger hover:bg-danger hover:text-black"
                            onClick={async () => {
                              setMenuFor(null);
                              await act('host:kick', { playerId: p.id });
                            }}
                          >
                            Wyrzuć z pokoju
                          </button>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>
                )}
              </motion.li>
            ))}
            {Array.from({ length: Math.max(0, LIMITS.minPlayers - view.players.length) }).map((_, i) => (
              <motion.li
                key={`empty-${i}`}
                layout
                className="flex items-center gap-3 rounded-md border-2 border-dashed border-line p-3 text-neutral-600"
              >
                <div className="grid h-12 w-12 place-items-center rounded-md border-2 border-dashed border-line font-pixel text-lg">?</div>
                <span className="text-sm font-semibold">Czekamy na gracza…</span>
              </motion.li>
            ))}
          </AnimatePresence>
        </motion.ul>
      </section>

      {/* Pasek akcji */}
      <div className="safe-bottom fixed inset-x-0 bottom-0 z-30 border-t border-line bg-ink-950">
        <div className="mx-auto flex max-w-5xl items-center gap-3 px-4 pt-3 sm:px-6">
          {isHost ? (
            <>
              <p className="hidden flex-1 text-sm text-neutral-500 sm:block">
                {canStart ? 'Wszyscy na miejscach? Zaczynamy!' : `Potrzeba min. ${LIMITS.minPlayers} graczy online (${online}/${LIMITS.minPlayers}). Wyślij link znajomym!`}
              </p>
              <Button
                size="lg"
                className="flex-1 sm:flex-none sm:px-12"
                disabled={!canStart}
                loading={starting}
                onClick={async () => {
                  setStarting(true);
                  const ok = await act('host:start');
                  if (ok) sfx.start();
                  setStarting(false);
                }}
              >
                {canStart ? 'Rozpocznij grę' : `Czekamy (${online}/${LIMITS.minPlayers})`}
              </Button>
            </>
          ) : (
            <div className="flex flex-1 items-center justify-center gap-3 py-2 text-center text-neutral-300">
              <Spinner />
              <span className="font-semibold">
                Czekamy, aż <b className="text-white">{view.players.find((p) => p.isHost)?.name}</b> rozpocznie grę…
              </span>
            </div>
          )}
        </div>
      </div>

      <Modal open={settingsOpen} onClose={() => setSettingsOpen(false)} title={isHost ? 'Ustawienia gry' : 'Ustawienia (tylko gospodarz może zmieniać)'}>
        <SettingsForm value={view.settings} playerCount={view.players.length} readOnly={!isHost} onChange={(patch: Partial<Settings>) => act('host:settings', patch)} />
        <Button className="mt-5 w-full" onClick={() => setSettingsOpen(false)}>
          Gotowe
        </Button>
      </Modal>

      <Modal open={profileOpen} onClose={() => setProfileOpen(false)} title="Mój profil">
        {draft && (
          <>
            <ProfileEditor compact name={draft.name} avatar={draft.avatar} onName={(name) => setDraft({ ...draft, name })} onAvatar={(avatar) => setDraft({ ...draft, avatar })} />
            <Button className="mt-5 w-full" disabled={draft.name.trim().length < 2} onClick={saveProfile}>
              Zapisz
            </Button>
          </>
        )}
      </Modal>
    </Screen>
  );
}
