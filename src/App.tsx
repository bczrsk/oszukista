import { AnimatePresence, MotionConfig, motion } from 'framer-motion';
import { useEffect } from 'react';
import { GameHeader } from './components/GameChrome';
import { Background, Logo, OfflineBanner, Spinner, Toasts } from './components/ui';
import { GameProvider, useGame } from './lib/game';
import { HomeFlow } from './screens/Home';
import { Lobby } from './screens/Lobby';
import { LastChance, Summary, Verdict } from './screens/Outcome';
import { Clues, Discussion, Reveal, Voting } from './screens/Round';

function PhaseScreen() {
  const { view } = useGame();
  if (!view) return null;
  const key = `${view.phase}-${view.round}-${view.voting?.revote ? 'r' : ''}`;
  const screens = {
    lobby: Lobby,
    reveal: Reveal,
    clues: Clues,
    discussion: Discussion,
    voting: Voting,
    verdict: Verdict,
    lastChance: LastChance,
    summary: Summary,
  } as const;
  const Comp = screens[view.phase];
  return (
    <AnimatePresence mode="wait">
      <Comp key={key} />
    </AnimatePresence>
  );
}

function Shell() {
  const { view, resuming, prefs } = useGame();
  useEffect(() => {
    document.documentElement.classList.toggle('reduce-motion', !prefs.animations);
  }, [prefs.animations]);

  return (
    <MotionConfig reducedMotion={prefs.animations ? 'never' : 'always'}>
      <Background />
      <Toasts />
      <OfflineBanner />
      {view ? (
        <>
          <GameHeader />
          <PhaseScreen />
        </>
      ) : resuming ? (
        <div className="flex min-h-[100dvh] flex-col items-center justify-center gap-6">
          <Logo size="lg" />
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="flex items-center gap-3 text-neutral-300">
            <Spinner /> Wracamy do pokoju…
          </motion.div>
        </div>
      ) : (
        <HomeFlow />
      )}
    </MotionConfig>
  );
}

export default function App() {
  return (
    <GameProvider>
      <Shell />
    </GameProvider>
  );
}
