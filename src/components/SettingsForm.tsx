import { motion } from 'framer-motion';
import { useEffect, useRef, useState } from 'react';
import { CATEGORIES, DIFFICULTIES, LIMITS, maxImpostorsFor, type CategoryId, type Settings } from '../../shared/types';
import { sfx } from '../lib/sound';

interface Props {
  value: Settings;
  onChange: (patch: Partial<Settings>) => void;
  playerCount: number;
  readOnly?: boolean;
}

function Row({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-2.5 rounded-md border-2 border-line bg-ink-800 p-4">
      <div className="flex items-baseline justify-between gap-3">
        <span className="font-display text-base font-bold">{label}</span>
        {hint && <span className="text-xs text-neutral-600">{hint}</span>}
      </div>
      {children}
    </div>
  );
}

function Segmented<T extends string | number>({
  options,
  value,
  onChange,
  disabled,
}: {
  options: { v: T; label: string; off?: boolean }[];
  value: T;
  onChange: (v: T) => void;
  disabled?: boolean;
}) {
  return (
    <div className="flex flex-wrap gap-1.5 rounded-md bg-ink-950 p-1.5">
      {options.map((o) => {
        const active = o.v === value;
        return (
          <button
            key={String(o.v)}
            disabled={disabled || o.off}
            onClick={() => {
              sfx.click();
              onChange(o.v);
            }}
            className={`relative min-w-[2.75rem] flex-1 whitespace-nowrap rounded-md px-2 py-2.5 text-sm font-bold transition disabled:opacity-30 ${active ? 'text-black' : 'text-neutral-500 hover:text-white'}`}
          >
            {active && (
              <motion.span
                layoutId={`seg-${options.map((x) => x.v).join()}`}
                className="bg-brand absolute inset-0 rounded-sm"
                transition={{ duration: 0.12, ease: 'easeOut' }}
              />
            )}
            <span className="relative">{o.label}</span>
          </button>
        );
      })}
    </div>
  );
}

function Slider({ value, range, step = 5, onChange, disabled, unit = 's' }: { value: number; range: readonly [number, number]; step?: number; onChange: (v: number) => void; disabled?: boolean; unit?: string }) {
  // lokalna wartość podczas przeciągania — do serwera wysyłamy dopiero po puszczeniu
  const [local, setLocal] = useState(value);
  const dragging = useRef(false);
  useEffect(() => {
    if (!dragging.current) setLocal(value);
  }, [value]);
  const commit = () => {
    dragging.current = false;
    if (local !== value) onChange(local);
  };
  return (
    <div className="flex items-center gap-4">
      <input
        type="range"
        min={range[0]}
        max={range[1]}
        step={step}
        value={local}
        disabled={disabled}
        onChange={(e) => {
          dragging.current = true;
          setLocal(Number(e.target.value));
        }}
        onPointerUp={commit}
        onTouchEnd={commit}
        onKeyUp={commit}
        onBlur={commit}
        className="h-2 flex-1 cursor-pointer appearance-none bg-ink-700 disabled:cursor-default"
      />
      <span className="w-14 text-right font-display text-lg font-bold tabular-nums">
        {local}
        <span className="text-sm text-neutral-500">{unit}</span>
      </span>
    </div>
  );
}

export function SettingsForm({ value: s, onChange, playerCount, readOnly }: Props) {
  const maxImp = maxImpostorsFor(Math.max(playerCount, LIMITS.minPlayers));
  const toggleCat = (id: CategoryId) => {
    if (readOnly) return;
    sfx.pop();
    if (id === 'losowe') return onChange({ categories: ['losowe'] });
    const cur = s.categories.filter((c) => c !== 'losowe');
    const next = cur.includes(id) ? cur.filter((c) => c !== id) : [...cur, id];
    onChange({ categories: next.length ? next : ['losowe'] });
  };

  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <Row label="Liczba Oszukistów" hint={`max ${maxImp} przy ${playerCount} graczach`}>
        <Segmented
          disabled={readOnly}
          value={s.impostors}
          onChange={(v) => onChange({ impostors: v })}
          options={[1, 2, 3].map((n) => ({ v: n, label: String(n), off: n > maxImp }))}
        />
        {s.impostors > maxImp && <p className="text-sm text-accent">W tej rundzie zagra {maxImp} — za mało graczy na więcej.</p>}
      </Row>
      <Row label="Liczba rund">
        <Segmented disabled={readOnly} value={s.rounds} onChange={(v) => onChange({ rounds: v })} options={[1, 3, 5, 7, 10].map((n) => ({ v: n, label: String(n) }))} />
      </Row>
      <Row label="Czas na skojarzenie">
        <Slider disabled={readOnly} value={s.clueTime} range={LIMITS.clueTime} onChange={(v) => onChange({ clueTime: v })} />
      </Row>
      <Row label="Czas dyskusji">
        <Slider disabled={readOnly} value={s.discussionTime} range={LIMITS.discussionTime} step={15} onChange={(v) => onChange({ discussionTime: v })} />
      </Row>
      <Row label="Czas na głosowanie">
        <Slider disabled={readOnly} value={s.voteTime} range={LIMITS.voteTime} onChange={(v) => onChange({ voteTime: v })} />
      </Row>
      <Row label="Kolejki skojarzeń" hint="ile razy każdy mówi">
        <Segmented disabled={readOnly} value={s.clueCycles} onChange={(v) => onChange({ clueCycles: v })} options={[1, 2, 3].map((n) => ({ v: n, label: `${n}×` }))} />
      </Row>
      <Row label="Poziom trudności haseł">
        <Segmented disabled={readOnly} value={s.difficulty} onChange={(v) => onChange({ difficulty: v })} options={DIFFICULTIES.map((d) => ({ v: d.id, label: d.name }))} />
      </Row>
      <Row label="Podpowiedź dla Oszukisty" hint="widzi kategorię hasła">
        <Segmented
          disabled={readOnly}
          value={s.impostorHint ? 1 : 0}
          onChange={(v) => onChange({ impostorHint: v === 1 })}
          options={[
            { v: 1, label: 'Tak' },
            { v: 0, label: 'Nie' },
          ]}
        />
      </Row>
      <div className="sm:col-span-2">
        <Row label="Kategorie haseł" hint="wybierz jedną lub kilka">
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
            {CATEGORIES.map((c) => {
              const on = s.categories.includes(c.id);
              return (
                <motion.button
                  key={c.id}
                  whileTap={readOnly ? undefined : { scale: 0.92 }}
                  onClick={() => toggleCat(c.id)}
                  disabled={readOnly}
                  className={`flex items-center gap-2 rounded-md border-2 px-3 py-3 text-left text-sm font-bold transition ${
                    on
                      ? 'border-accent bg-accent/10 text-accent'
                      : 'border-line bg-ink-950 text-neutral-500 hover:border-neutral-600 hover:text-white'
                  }`}
                >
                  <span className="text-xl">{c.emoji}</span>
                  <span className="leading-tight">{c.name}</span>
                </motion.button>
              );
            })}
          </div>
        </Row>
      </div>
    </div>
  );
}
