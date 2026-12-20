import { AnimatePresence, motion } from 'framer-motion';
import { useEffect, useRef, useState } from 'react';
import { DEFAULT_SETTINGS, type Settings } from '../../shared/types';
import { Avatar } from '../components/Avatar';
import { ProfileEditor } from '../components/ProfileEditor';
import { SettingsForm } from '../components/SettingsForm';
import { Button, ConnectionDot, Logo, Modal, PrefToggles, Screen, stagger } from '../components/ui';
import { useGame } from '../lib/game';
import { call } from '../lib/socket';

type Stage = 'home' | 'create' | 'join';

const DEMO_AVATARS = [
  { color: 0, eyes: 0, mouth: 0, acc: 1 },
  { color: 1, eyes: 4, mouth: 3, acc: 4 },
  { color: 2, eyes: 5, mouth: 2, acc: 0 },
  { color: 3, eyes: 1, mouth: 5, acc: 2 },
  { color: 4, eyes: 2, mouth: 4, acc: 6 },
];

export function HomeFlow() {
  const { inviteCode } = useGame();
  const [stage, setStage] = useState<Stage>(inviteCode ? 'join' : 'home');
  useEffect(() => {
    if (inviteCode) setStage('join');
  }, [inviteCode]);
  return (
    <AnimatePresence mode="wait">
      {stage === 'home' && <Home key="home" go={setStage} />}
      {stage === 'create' && <CreateRoom key="create" back={() => setStage('home')} />}
      {stage === 'join' && <JoinRoom key="join" back={() => setStage('home')} />}
    </AnimatePresence>
  );
}

function TopRight() {
  return (
    <div className="flex items-center gap-2">
      <ConnectionDot />
      <PrefToggles />
    </div>
  );
}

// ===================== Ekran główny =====================
function Home({ go }: { go: (s: Stage) => void }) {
  const [how, setHow] = useState(false);
  return (
    <Screen className="flex min-h-[100dvh] flex-col py-5">
      <header className="flex items-center justify-between">
        <span className="chip">Gra imprezowa · 3–12 graczy</span>
        <TopRight />
      </header>

      <motion.section
        variants={stagger.container}
        initial="hidden"
        animate="show"
        className="flex flex-1 flex-col items-center justify-center gap-7 py-10 text-center"
      >
        <motion.div variants={stagger.item} className="flex items-end gap-2">
          {DEMO_AVATARS.map((a, i) => (
            <Avatar key={i} avatar={a} size={56} dim={i === 2} />
          ))}
        </motion.div>
        <motion.div variants={stagger.item}>
          <Logo size="xl" />
        </motion.div>
        <motion.p variants={stagger.item} className="max-w-md text-lg text-neutral-400">
          Wszyscy znają tajne hasło… <span className="text-accent">prawie wszyscy.</span> Podawaj sprytne skojarzenia, zdemaskuj
          Oszukistę i nie zdradź hasła!
        </motion.p>
        <motion.div variants={stagger.item} className="flex w-full max-w-md flex-col gap-3 sm:flex-row">
          <Button size="xl" className="flex-1" onClick={() => go('create')}>
            Stwórz pokój
          </Button>
          <Button size="xl" variant="secondary" className="flex-1" onClick={() => go('join')}>
            Dołącz
          </Button>
        </motion.div>
        <motion.button variants={stagger.item} onClick={() => setHow(true)} className="font-pixel text-xs uppercase text-neutral-500 underline-offset-4 hover:text-accent hover:underline">
          Jak grać?
        </motion.button>
      </motion.section>

      <footer className="pb-2 text-center text-sm text-neutral-600">Zaproś znajomych linkiem — gracie na telefonach, tabletach i komputerach.</footer>
      <HowToPlay open={how} onClose={() => setHow(false)} />
    </Screen>
  );
}

function HowToPlay({ open, onClose }: { open: boolean; onClose: () => void }) {
  const steps = [
    ['Rozdanie ról', 'Każdy dostaje tajne hasło — oprócz Oszukisty, który nic nie wie.'],
    ['Skojarzenia', 'Po kolei podajecie jedno skojarzenie. Nie za proste (Oszukista słucha!), nie za trudne (żeby nie paść ofiarą podejrzeń).'],
    ['Tajny strzał', 'Oszukista może raz na rundę — w swojej turze lub w trakcie dyskusji — po cichu spróbować odgadnąć hasło. Trafi? Wygrywa od razu. Pudło? Nikt się nie dowie.'],
    ['Dyskusja', 'Analizujcie skojarzenia. Kto brzmiał podejrzanie ogólnikowo? Głosowanie zaczyna się, gdy wszyscy są gotowi albo skończy się czas.'],
    ['Głosowanie', 'Tajnie wskażcie Oszukistę albo pomińcie głos. Remis? Dogrywka. Jeśli pominięcie wygra, nikt nie odpada i gracie dalej z tym samym hasłem — kolejna kolejka skojarzeń.'],
    ['Ostatnia szansa', 'Zdemaskowany Oszukista może jeszcze wygrać, odgadując hasło!'],
  ];
  return (
    <Modal open={open} onClose={onClose} title="Jak grać w OSZUKISTĘ?">
      <div className="flex flex-col gap-3">
        {steps.map(([t, d], i) => (
          <motion.div key={t} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: i * 0.04 }} className="flex gap-4 rounded-md border-2 border-line bg-ink-800 p-4">
            <span className="grid h-8 w-8 shrink-0 place-items-center rounded-sm bg-accent font-pixel text-sm text-black">{i + 1}</span>
            <div>
              <div className="font-display text-lg font-bold">{t}</div>
              <p className="text-neutral-400">{d}</p>
            </div>
          </motion.div>
        ))}
        <div className="rounded-md border-2 border-dashed border-line p-4 text-sm text-neutral-400">
          <b>Punkty:</b> wygrana graczy +1 i +1 za trafny głos · wygrana Oszukisty +2 · odgadnięcie hasła (także tajnym strzałem) +1.
        </div>
      </div>
    </Modal>
  );
}

function BackHeader({ back, title }: { back: () => void; title: string }) {
  return (
    <header className="flex items-center justify-between gap-3">
      <Button variant="ghost" size="sm" onClick={back}>
        ← <span className="hidden sm:inline">Wróć</span>
      </Button>
      <h2 className="min-w-0 truncate font-display text-lg font-bold sm:text-2xl">{title}</h2>
      <TopRight />
    </header>
  );
}

function useProfileDraft() {
  const { profile, setProfile } = useGame();
  return {
    name: profile.name,
    avatar: profile.avatar,
    setName: (name: string) => setProfile({ ...profile, name }),
    setAvatar: (avatar: typeof profile.avatar) => setProfile({ ...profile, avatar }),
    valid: profile.name.trim().length >= 2,
  };
}

// ===================== Tworzenie pokoju =====================
function CreateRoom({ back }: { back: () => void }) {
  const { create, status } = useGame();
  const p = useProfileDraft();
  const [settings, setSettings] = useState<Settings>(DEFAULT_SETTINGS);
  const [busy, setBusy] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const submit = async () => {
    if (!p.valid) return;
    setBusy(true);
    await create(settings);
    setBusy(false);
  };
  return (
    <Screen className="flex min-h-[100dvh] flex-col gap-5 py-5">
      <BackHeader back={back} title="Nowy pokój" />
      <motion.div variants={stagger.container} initial="hidden" animate="show" className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-4">
        <motion.div variants={stagger.item} className="glass p-5 sm:p-7">
          <h3 className="mb-4 font-display text-lg font-bold text-neutral-300">1. Kim jesteś?</h3>
          <ProfileEditor name={p.name} avatar={p.avatar} onName={p.setName} onAvatar={p.setAvatar} />
        </motion.div>
        <motion.div variants={stagger.item} className="glass p-5 sm:p-7">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h3 className="font-display text-lg font-bold text-neutral-300">2. Zasady gry</h3>
              <p className="text-sm text-neutral-500">
                {settings.rounds} rund · {settings.impostors} Oszukista · {settings.clueTime}s na skojarzenie · {settings.discussionTime}s dyskusji
              </p>
            </div>
            <Button variant="secondary" size="sm" onClick={() => setShowSettings((v) => !v)}>
              {showSettings ? 'Zwiń' : 'Dostosuj'}
            </Button>
          </div>
          <AnimatePresence initial={false}>
            {showSettings && (
              <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden">
                <div className="pt-5">
                  <SettingsForm value={settings} playerCount={12} onChange={(patch) => setSettings((s) => ({ ...s, ...patch }))} />
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </motion.div>
        <motion.div variants={stagger.item} className="safe-bottom sticky bottom-0 mt-auto pt-2">
          <Button size="xl" className="w-full" disabled={!p.valid || status !== 'online'} loading={busy} onClick={submit}>
            {p.valid ? 'Utwórz pokój' : 'Wpisz nick (min. 2 znaki)'}
          </Button>
        </motion.div>
      </motion.div>
    </Screen>
  );
}

// ===================== Dołączanie =====================
const CODE_LEN = 5;
function JoinRoom({ back }: { back: () => void }) {
  const { join, inviteCode, status } = useGame();
  const p = useProfileDraft();
  const [code, setCode] = useState(inviteCode ?? '');
  const [busy, setBusy] = useState(false);
  const [info, setInfo] = useState<{ ok: boolean; text: string } | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (code.length !== CODE_LEN || status !== 'online') {
      setInfo(null);
      return;
    }
    let alive = true;
    call<{ players: number; phase: string }>('room:check', { code }).then((r) => {
      if (!alive) return;
      if (r.ok)
        setInfo({
          ok: r.players < 12,
          text:
            r.players >= 12
              ? 'Pokój jest pełny'
              : `Pokój znaleziony · ${r.players} ${r.players === 1 ? 'gracz' : r.players < 5 ? 'gracze' : 'graczy'}${r.phase !== 'lobby' ? ' · gra trwa (dołączysz od następnej rundy)' : ''}`,
        });
      else setInfo({ ok: false, text: r.error });
    });
    return () => {
      alive = false;
    };
  }, [code, status]);

  const submit = async () => {
    if (!p.valid || code.length !== CODE_LEN) return;
    setBusy(true);
    await join(code);
    setBusy(false);
  };

  return (
    <Screen className="flex min-h-[100dvh] flex-col gap-5 py-5">
      <BackHeader back={back} title={inviteCode ? 'Zaproszenie' : 'Dołącz do pokoju'} />
      <motion.div variants={stagger.container} initial="hidden" animate="show" className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-4">
        <motion.div variants={stagger.item} className="glass p-5 sm:p-7">
          <h3 className="mb-4 font-display text-lg font-bold text-neutral-300">Kod pokoju</h3>
          <div className="relative" onClick={() => inputRef.current?.focus()}>
            <input
              ref={inputRef}
              value={code}
              onChange={(e) => setCode(e.target.value.toUpperCase().replace(/[^A-Z]/g, '').slice(0, CODE_LEN))}
              className="absolute inset-0 opacity-0"
              autoCapitalize="characters"
              autoComplete="off"
              inputMode="text"
              aria-label="Kod pokoju"
              autoFocus={!inviteCode}
              onKeyDown={(e) => e.key === 'Enter' && submit()}
            />
            <div className="flex justify-center gap-2 sm:gap-3">
              {Array.from({ length: CODE_LEN }).map((_, i) => {
                const ch = code[i];
                const active = i === code.length;
                return (
                  <motion.div
                    key={i}
                    animate={ch ? { scale: [1.15, 1] } : {}}
                    className={`grid h-16 w-14 place-items-center rounded-md border-2 font-display text-3xl font-bold sm:h-20 sm:w-16 sm:text-4xl ${
                      ch ? 'border-accent bg-ink-900 text-accent' : active ? 'border-neutral-500 bg-ink-900' : 'border-line bg-ink-950'
                    }`}
                  >
                    {ch ?? (active ? <span className="h-1 w-6 animate-pulse bg-accent" /> : '')}
                  </motion.div>
                );
              })}
            </div>
          </div>
          <AnimatePresence>
            {info && (
              <motion.p initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className={`mt-4 text-center text-sm font-semibold ${info.ok ? 'text-ok' : 'text-rose-300'}`}>
                {info.ok ? '✓ ' : '✕ '}
                {info.text}
              </motion.p>
            )}
          </AnimatePresence>
        </motion.div>
        <motion.div variants={stagger.item} className="glass p-5 sm:p-7">
          <h3 className="mb-4 font-display text-lg font-bold text-neutral-300">Kim jesteś?</h3>
          <ProfileEditor name={p.name} avatar={p.avatar} onName={p.setName} onAvatar={p.setAvatar} />
        </motion.div>
        <motion.div variants={stagger.item} className="safe-bottom sticky bottom-0 mt-auto pt-2">
          <Button size="xl" className="w-full" disabled={!p.valid || code.length !== CODE_LEN || status !== 'online' || info?.ok === false} loading={busy} onClick={submit}>
            {!p.valid ? 'Wpisz nick (min. 2 znaki)' : code.length !== CODE_LEN ? 'Wpisz 5-literowy kod' : 'Dołącz do gry'}
          </Button>
        </motion.div>
      </motion.div>
    </Screen>
  );
}
