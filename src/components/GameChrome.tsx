import { motion } from 'framer-motion';
import { useState, type ReactNode } from 'react';
import type { PublicPlayer } from '../../shared/types';
import { useGame } from '../lib/game';
import { Avatar } from './Avatar';
import { Button, ConnectionDot, IconBtn, Modal, PrefToggles } from './ui';

const PHASE_LABEL: Record<string, string> = {
  lobby: 'Lobby',
  reveal: 'Rozdanie ról',
  clues: 'Skojarzenia',
  discussion: 'Dyskusja',
  voting: 'Głosowanie',
  verdict: 'Werdykt',
  lastChance: 'Ostatnia szansa',
  summary: 'Podsumowanie',
};

export function GameHeader() {
  const { view, leave, isHost, act } = useGame();
  const [menu, setMenu] = useState(false);
  const [confirm, setConfirm] = useState<null | 'leave' | 'lobby'>(null);
  if (!view) return null;
  const inGame = view.phase !== 'lobby';
  return (
    <>
      <header className="sticky top-0 z-40 border-b border-line bg-ink-950">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-2 px-4 py-2.5 sm:px-6">
          <div className="flex min-w-0 items-center gap-2">
            <span className="logo-gradient font-pixel text-base font-bold sm:text-lg">OSZUKISTA</span>
            <span className="chip font-mono tracking-widest">{view.code}</span>
            {inGame && (
              <span className="chip hidden sm:inline-flex">
                Runda {view.round}/{view.settings.rounds} · {PHASE_LABEL[view.phase]}
              </span>
            )}
          </div>
          <div className="flex items-center gap-1.5">
            <ConnectionDot />
            <div className="hidden sm:block">
              <PrefToggles />
            </div>
            <IconBtn label="Menu" onClick={() => setMenu(true)}>
              ☰
            </IconBtn>
          </div>
        </div>
        {inGame && (
          <div className="mx-auto -mt-1 max-w-5xl px-4 pb-2 font-pixel text-[10px] uppercase text-neutral-500 sm:hidden">
            Runda {view.round}/{view.settings.rounds} · {PHASE_LABEL[view.phase]}
          </div>
        )}
      </header>
      <Modal open={menu} onClose={() => { setMenu(false); setConfirm(null); }} title="Menu">
        <div className="flex flex-col gap-3">
          <div className="flex items-center justify-between rounded-md border-2 border-line bg-ink-800 p-4">
            <span className="font-semibold">Dźwięki i animacje</span>
            <PrefToggles />
          </div>
          {isHost && inGame && view.phase !== 'summary' && (
            <Button
              variant="secondary"
              onClick={() => setConfirm('lobby')}
            >
              Przerwij grę i wróć do lobby
            </Button>
          )}
          <Button
            variant="danger"
            onClick={() => setConfirm('leave')}
          >
            Opuść pokój
          </Button>
          {confirm && (
            <div className="rounded-md border-2 border-danger p-4">
              <p className="mb-3 font-semibold">
                {confirm === 'leave' ? 'Na pewno chcesz opuścić pokój?' : 'Przerwać rundę i wrócić wszystkich do lobby?'}
              </p>
              <div className="flex gap-2">
                <Button variant="secondary" className="flex-1" onClick={() => setConfirm(null)}>
                  Anuluj
                </Button>
                <Button
                  variant="danger"
                  className="flex-1"
                  onClick={async () => {
                    const what = confirm;
                    setConfirm(null);
                    setMenu(false);
                    if (what === 'leave') await leave();
                    else await act('host:lobby');
                  }}
                >
                  Tak
                </Button>
              </div>
            </div>
          )}
        </div>
      </Modal>
    </>
  );
}

export function PlayerBadge({
  player,
  size = 48,
  highlight = false,
  children,
  sub,
  meId,
}: {
  player: PublicPlayer;
  size?: number;
  highlight?: boolean;
  children?: ReactNode;
  sub?: ReactNode;
  meId?: string;
}) {
  return (
    <div className="flex min-w-0 items-center gap-3">
      <div className="relative">
        {highlight && (
          <motion.div
            className="ring-brand absolute -inset-1.5 rounded-md"
            animate={{ opacity: [1, 0.25, 1] }}
            transition={{ duration: 1, repeat: Infinity, ease: 'linear' }}
          />
        )}
        <Avatar avatar={player.avatar} size={size} dim={!player.connected} />
        {player.isHost && (
          <span className="absolute -right-1.5 -top-1.5" title="Gospodarz">
            <PixelCrown />
          </span>
        )}
        {!player.connected && (
          <span className="absolute -bottom-1 -right-1 rounded-sm bg-danger px-1 font-pixel text-[8px] uppercase text-black" title="Offline">
            off
          </span>
        )}
      </div>
      <div className="min-w-0">
        <div className="flex items-center gap-1.5">
          <span className="truncate font-display font-bold">{player.name}</span>
          {meId === player.id && <span className="rounded-sm border border-[#ffd23f] px-1 font-pixel text-[9px] uppercase text-[#ffd23f]">Ty</span>}
        </div>
        {sub && <div className="truncate text-sm text-neutral-500">{sub}</div>}
      </div>
      {children}
    </div>
  );
}

/** Pikselowa korona gospodarza. */
export function PixelCrown({ size = 16 }: { size?: number }) {
  return (
    <svg viewBox="0 0 8 7" width={size} height={(size * 7) / 8} shapeRendering="crispEdges" aria-hidden>
      <path d="M0 1h1v1h1v1h1V0h2v3h1V2h1V1h1v6H0z" fill="#000" />
      <path d="M1 3h1v1h1V1h2v3h1V3h1v3H1z" fill="#f472b6" />
    </svg>
  );
}
