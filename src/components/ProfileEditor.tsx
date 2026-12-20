import { motion } from 'framer-motion';
import type { Avatar as AvatarT } from '../../shared/types';
import { LIMITS } from '../../shared/types';
import { ACC_NAMES, ACCS, Avatar, EYES, MOUTHS, PALETTE } from './Avatar';
import { sfx } from '../lib/sound';
import { storage } from '../lib/storage';

interface Props {
  name: string;
  avatar: AvatarT;
  onName: (n: string) => void;
  onAvatar: (a: AvatarT) => void;
  compact?: boolean;
}

function Stepper({ label, value, max, onChange }: { label: string; value: number; max: number; onChange: (v: number) => void }) {
  const go = (d: number) => {
    sfx.pop();
    onChange((value + d + max) % max);
  };
  return (
    <div className="flex items-center justify-between gap-2 rounded-md border-2 border-line bg-ink-950 p-1.5">
      <motion.button whileTap={{ scale: 0.8 }} onClick={() => go(-1)} className="grid h-10 w-10 place-items-center rounded-md bg-ink-800 text-lg hover:bg-ink-700" aria-label={`${label} — poprzedni`}>
        ‹
      </motion.button>
      <div className="text-center">
        <div className="label !text-[10px]">{label}</div>
        <div className="text-sm font-bold">{value + 1}/{max}</div>
      </div>
      <motion.button whileTap={{ scale: 0.8 }} onClick={() => go(1)} className="grid h-10 w-10 place-items-center rounded-md bg-ink-800 text-lg hover:bg-ink-700" aria-label={`${label} — następny`}>
        ›
      </motion.button>
    </div>
  );
}

export function ProfileEditor({ name, avatar, onName, onAvatar, compact }: Props) {
  return (
    <div className={`flex flex-col gap-5 ${compact ? '' : 'sm:flex-row sm:items-stretch'}`}>
      <div className="flex flex-col items-center justify-center gap-3">
        <motion.div
          key={JSON.stringify(avatar)}
          initial={{ scale: 0.7, rotate: -10 }}
          animate={{ scale: 1, rotate: 0 }}
          transition={{ type: 'spring', stiffness: 400, damping: 14 }}
          className="relative"
        >
          <Avatar avatar={avatar} size={compact ? 110 : 140} />
        </motion.div>
        <button
          onClick={() => {
            sfx.pop();
            onAvatar(storage.randomAvatar());
          }}
          className="chip hover:bg-ink-700"
        >
          Losuj wygląd
        </button>
      </div>
      <div className="flex min-w-0 flex-1 flex-col gap-4">
        <label className="flex flex-col gap-2">
          <span className="label">Twój nick</span>
          <input
            className="input"
            value={name}
            maxLength={LIMITS.nameMax}
            placeholder="np. Detektyw Pikachu"
            onChange={(e) => onName(e.target.value)}
            autoComplete="nickname"
            enterKeyHint="done"
          />
        </label>
        <div>
          <span className="label">Kolor</span>
          <div className="mt-2 flex flex-wrap gap-2 pb-1">
            {PALETTE.map(([c1, c2], i) => (
              <motion.button
                key={i}
                whileTap={{ scale: 0.8 }}
                
                onClick={() => {
                  sfx.pop();
                  onAvatar({ ...avatar, color: i });
                }}
                aria-label={`Kolor ${i + 1}`}
                className={`h-9 w-9 shrink-0 rounded-sm border-2 transition ${avatar.color === i ? 'border-white shadow-px-sm' : 'border-black/40'}`}
                style={{ background: `linear-gradient(135deg, ${c1}, ${c2})` }}
              />
            ))}
          </div>
        </div>
        <div className="grid grid-cols-3 gap-2">
          <Stepper label="Oczy" value={avatar.eyes} max={EYES} onChange={(v) => onAvatar({ ...avatar, eyes: v })} />
          <Stepper label="Buzia" value={avatar.mouth} max={MOUTHS} onChange={(v) => onAvatar({ ...avatar, mouth: v })} />
          <Stepper label={ACC_NAMES[avatar.acc]} value={avatar.acc} max={ACCS} onChange={(v) => onAvatar({ ...avatar, acc: v })} />
        </div>
      </div>
    </div>
  );
}
