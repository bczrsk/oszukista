import { AnimatePresence, motion, type HTMLMotionProps } from 'framer-motion';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import confetti from 'canvas-confetti';
import { useGame, useCountdown } from '../lib/game';
import { sfx } from '../lib/sound';

// ===================== Przyciski =====================
// Płaskie, twarda ramka i przesunięty „pikselowy” cień, który znika przy wciśnięciu.
type Variant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'cyan';
const variants: Record<Variant, string> = {
  primary: 'bg-brand text-black border-black shadow-px enabled:hover:brightness-110',
  cyan: 'bg-info text-black border-black shadow-px enabled:hover:brightness-110',
  secondary: 'bg-ink-800 text-neutral-100 border-line shadow-px enabled:hover:border-neutral-500',
  ghost: 'border-transparent text-neutral-400 enabled:hover:text-white enabled:hover:bg-ink-800',
  danger: 'bg-ink-800 text-danger border-danger/60 shadow-px enabled:hover:bg-danger enabled:hover:text-black',
};

interface BtnProps extends Omit<HTMLMotionProps<'button'>, 'children'> {
  variant?: Variant;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  loading?: boolean;
  children: ReactNode;
}
export function Button({ variant = 'primary', size = 'md', loading, className = '', children, onClick, disabled, ...rest }: BtnProps) {
  const sizes = {
    sm: 'px-3 py-1.5 text-sm',
    md: 'px-4 py-2.5 text-base',
    lg: 'px-6 py-3 text-lg',
    xl: 'px-7 py-4 text-xl',
  };
  const pressable = variant !== 'ghost';
  return (
    <motion.button
      whileTap={disabled ? undefined : pressable ? { x: 3, y: 3, boxShadow: '0 0 0 0 #000' } : { scale: 0.97 }}
      transition={{ duration: 0.06 }}
      className={`relative inline-flex select-none items-center justify-center gap-2 rounded-md border-2 font-display font-semibold transition-[filter,background-color,border-color,color] disabled:cursor-not-allowed disabled:opacity-40 disabled:shadow-none ${sizes[size]} ${variants[variant]} ${className}`}
      disabled={disabled || loading}
      onClick={(e) => {
        sfx.click();
        onClick?.(e);
      }}
      {...rest}
    >
      {(variant === 'primary' || variant === 'cyan') && (
        // gradientowy połysk przesuwający się po przycisku
        <span className="pointer-events-none absolute inset-0 overflow-hidden rounded-[inherit]" aria-hidden>
          <span className="shine absolute inset-y-0 -left-1/2 w-1/2 bg-gradient-to-r from-transparent via-white/60 to-transparent" />
        </span>
      )}
      {loading ? <Spinner /> : null}
      <span className="relative inline-flex items-center gap-2">{children}</span>
    </motion.button>
  );
}

/** Pikselowy wskaźnik ładowania — trzy migające kwadraty. */
export function Spinner({ className = '' }: { className?: string }) {
  return (
    <span className={`inline-flex items-center gap-1 ${className}`} aria-label="Ładowanie">
      {[0, 1, 2].map((i) => (
        <motion.span
          key={i}
          className="h-1.5 w-1.5 bg-current"
          animate={{ opacity: [0.2, 1, 0.2] }}
          transition={{ duration: 0.9, repeat: Infinity, delay: i * 0.15, ease: 'linear' }}
        />
      ))}
    </span>
  );
}

// ===================== Logo =====================
export function Logo({ size = 'lg' }: { size?: 'sm' | 'lg' | 'xl' }) {
  const cls = { sm: 'text-xl', lg: 'text-4xl sm:text-5xl', xl: 'text-5xl sm:text-7xl' }[size];
  return (
    <motion.h1
      initial={{ opacity: 0, y: -8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3 }}
      className={`logo-shadow font-pixel font-bold leading-none tracking-tight ${cls}`}
    >
      <span className="logo-gradient">OSZUKISTA</span>
    </motion.h1>
  );
}

// ===================== Tło =====================
/** Spokojne, płaskie tło z delikatną siatką punktów. */
export function Background() {
  return (
    <div className="pointer-events-none fixed inset-0 -z-10 bg-ink-950">
      <div
        className="absolute inset-0 opacity-[0.35]"
        style={{
          backgroundImage: 'radial-gradient(#2a2a34 1px, transparent 1px)',
          backgroundSize: '16px 16px',
        }}
      />
    </div>
  );
}

// ===================== Ekran (przejścia) =====================
export function Screen({ children, className = '' }: { children: ReactNode; className?: string }) {
  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, []);
  return (
    <motion.main
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, transition: { duration: 0.12 } }}
      transition={{ duration: 0.22, ease: 'easeOut' }}
      className={`mx-auto w-full max-w-5xl px-4 sm:px-6 ${className}`}
    >
      {children}
    </motion.main>
  );
}

export const stagger = {
  container: { hidden: {}, show: { transition: { staggerChildren: 0.05 } } },
  item: {
    hidden: { opacity: 0, y: 10 },
    show: { opacity: 1, y: 0, transition: { duration: 0.25, ease: 'easeOut' } },
  },
};

// ===================== Licznik czasu =====================
/** Licznik w formie kwadratowego bloku z cyframi — bez okrągłych gradientów. */
export function TimerRing({ endsAt, total, size = 64 }: { endsAt: number | null; total: number; size?: number }) {
  const left = useCountdown(endsAt);
  const lastTick = useRef(-1);
  const secs = left === null ? 0 : Math.ceil(left);
  useEffect(() => {
    if (left !== null && secs <= 5 && secs > 0 && secs !== lastTick.current) {
      lastTick.current = secs;
      sfx.tick();
    }
  }, [secs, left]);
  if (left === null) return null;
  const frac = Math.max(0, Math.min(1, left / total));
  const urgent = secs <= 5;
  return (
    <div
      className={`relative flex shrink-0 flex-col items-center justify-center overflow-hidden rounded-md border-2 bg-ink-900 shadow-px ${urgent ? 'border-danger' : 'border-line'}`}
      style={{ width: size, height: size }}
    >
      <div className={`absolute inset-x-0 bottom-0 ${urgent ? 'bg-danger/25' : 'bg-accent/15'}`} style={{ height: `${frac * 100}%`, transition: 'height .25s linear' }} />
      <motion.span
        key={secs}
        initial={urgent ? { scale: 1.3 } : false}
        animate={{ scale: 1 }}
        className={`relative font-pixel text-xl font-bold tabular-nums ${urgent ? 'text-danger' : 'text-white'}`}
      >
        {secs}
      </motion.span>
    </div>
  );
}

/** Pasek czasu złożony z „pikseli” — segmenty gasną jeden po drugim. */
export function TimerBar({ endsAt, total }: { endsAt: number | null; total: number }) {
  const left = useCountdown(endsAt);
  if (left === null) return null;
  const frac = Math.max(0, Math.min(1, left / total));
  const segments = 24;
  const lit = Math.ceil(frac * segments);
  return (
    <div className="flex w-full gap-[3px]" aria-label="Pozostały czas">
      {Array.from({ length: segments }).map((_, i) => (
        <div key={i} className={`h-2.5 flex-1 ${i < lit ? (frac < 0.2 ? 'bg-danger' : 'bg-accent') : 'bg-ink-700'}`} />
      ))}
    </div>
  );
}

// ===================== Powiadomienia =====================
const toastMark = { info: 'i', success: '✓', warning: '!', error: '×', join: '+', leave: '−' };
export function Toasts() {
  const { toasts, dismissToast } = useGame();
  return (
    <div className="pointer-events-none fixed inset-x-0 top-3 z-[60] flex flex-col items-center gap-2 px-3 sm:top-5">
      <AnimatePresence initial={false}>
        {toasts.map((t) => {
          const tone =
            t.kind === 'error' ? 'border-danger text-danger' : t.kind === 'warning' ? 'border-accent text-accent' : t.kind === 'success' || t.kind === 'join' ? 'border-ok text-ok' : 'border-line text-neutral-300';
          return (
            <motion.button
              layout
              key={t.id}
              onClick={() => dismissToast(t.id)}
              initial={{ opacity: 0, y: -12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, transition: { duration: 0.12 } }}
              className="pointer-events-auto flex max-w-md items-center gap-3 rounded-md border-2 border-line bg-ink-900 py-2 pl-2 pr-4 text-left text-sm text-neutral-100 shadow-px"
            >
              <span className={`grid h-6 w-6 shrink-0 place-items-center rounded border-2 font-pixel text-xs ${tone}`}>{toastMark[t.kind]}</span>
              {t.text}
            </motion.button>
          );
        })}
      </AnimatePresence>
    </div>
  );
}

// ===================== Status połączenia =====================
export function ConnectionDot() {
  const { status } = useGame();
  const map = {
    online: { c: 'bg-ok', t: 'Online' },
    connecting: { c: 'bg-accent', t: 'Łączenie…' },
    offline: { c: 'bg-danger', t: 'Offline' },
  }[status];
  return (
    <span className="chip" title={map.t}>
      <motion.span
        className={`h-2 w-2 ${map.c}`}
        animate={status === 'online' ? { opacity: 1 } : { opacity: [1, 0.2, 1] }}
        transition={status === 'online' ? undefined : { duration: 0.8, repeat: Infinity }}
      />
      <span className="hidden font-pixel text-[10px] uppercase sm:inline">{map.t}</span>
    </span>
  );
}

export function OfflineBanner() {
  const { status } = useGame();
  return (
    <AnimatePresence>
      {status !== 'online' && (
        <motion.div
          initial={{ y: 40, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: 40, opacity: 0 }}
          className="fixed inset-x-0 bottom-4 z-[55] mx-auto flex w-fit items-center gap-3 rounded-md border-2 border-accent bg-ink-900 px-4 py-2 text-sm text-accent shadow-px"
        >
          <Spinner />
          {status === 'connecting' ? 'Łączenie z serwerem…' : 'Utracono połączenie — wznawiam…'}
        </motion.div>
      )}
    </AnimatePresence>
  );
}

// ===================== Przełączniki =====================
function SpeakerIcon({ on }: { on: boolean }) {
  return (
    <svg viewBox="0 0 16 16" width="18" height="18" shapeRendering="crispEdges" fill="currentColor" aria-hidden>
      <path d="M2 6h3l3-3h1v10H8l-3-3H2z" />
      {on ? <path d="M11 5h1v1h1v4h-1v1h-1v-1h1V6h-1z" /> : <path d="M11 6h1v1h1V6h1v1h-1v1h1v1h-1V8h-1v1h-1V8h1V7h-1z" />}
    </svg>
  );
}
function SparkIcon({ on }: { on: boolean }) {
  return (
    <svg viewBox="0 0 16 16" width="18" height="18" shapeRendering="crispEdges" fill="currentColor" aria-hidden opacity={on ? 1 : 0.35}>
      <path d="M7 1h2v4h4v2H9v4H7V7H3V5h4z" transform="translate(0 2)" />
    </svg>
  );
}

export function PrefToggles() {
  const { prefs, setPrefs } = useGame();
  return (
    <div className="flex items-center gap-1.5">
      <IconBtn label={prefs.sound ? 'Wycisz dźwięki' : 'Włącz dźwięki'} onClick={() => setPrefs({ ...prefs, sound: !prefs.sound })}>
        <SpeakerIcon on={prefs.sound} />
      </IconBtn>
      <IconBtn label={prefs.animations ? 'Wyłącz animacje' : 'Włącz animacje'} onClick={() => setPrefs({ ...prefs, animations: !prefs.animations })}>
        <SparkIcon on={prefs.animations} />
      </IconBtn>
    </div>
  );
}

export function IconBtn({ children, label, onClick, className = '' }: { children: ReactNode; label: string; onClick: () => void; className?: string }) {
  return (
    <motion.button
      whileTap={{ x: 2, y: 2, boxShadow: '0 0 0 0 #000' }}
      transition={{ duration: 0.06 }}
      onClick={onClick}
      title={label}
      aria-label={label}
      className={`grid h-9 w-9 place-items-center rounded-md border-2 border-line bg-ink-800 font-pixel text-sm text-neutral-200 shadow-px-sm transition-colors hover:border-neutral-500 hover:text-white ${className}`}
    >
      {children}
    </motion.button>
  );
}

// ===================== Modal =====================
export function Modal({ open, onClose, children, title }: { open: boolean; onClose: () => void; children: ReactNode; title: string }) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);
  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 sm:items-center sm:p-4"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
        >
          <motion.div
            role="dialog"
            aria-label={title}
            onClick={(e) => e.stopPropagation()}
            initial={{ y: 24, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 24, opacity: 0 }}
            transition={{ duration: 0.18, ease: 'easeOut' }}
            className="safe-bottom max-h-[92dvh] w-full max-w-2xl overflow-y-auto rounded-t-md border-2 border-line bg-ink-900 p-5 shadow-px sm:rounded-md sm:p-6"
          >
            <div className="mb-5 flex items-center justify-between border-b-2 border-line pb-3">
              <h2 className="font-pixel text-lg font-bold uppercase">{title}</h2>
              <IconBtn label="Zamknij" onClick={onClose}>
                ×
              </IconBtn>
            </div>
            {children}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

// ===================== Konfetti =====================
/** Kwadratowe „pikselowe” konfetti w kolorach palety. */
export function fireConfetti(enabled: boolean) {
  if (!enabled) return;
  const colors = ['#f472b6', '#ffffff', '#e879f9', '#67e8f9'];
  const base = { colors, shapes: ['square' as const], scalar: 1.1, disableForReducedMotion: true, ticks: 220 };
  confetti({ ...base, particleCount: 90, spread: 80, startVelocity: 40, origin: { y: 0.55 } });
  setTimeout(() => {
    confetti({ ...base, particleCount: 40, angle: 60, spread: 55, origin: { x: 0, y: 0.7 } });
    confetti({ ...base, particleCount: 40, angle: 120, spread: 55, origin: { x: 1, y: 0.7 } });
  }, 250);
}

// ===================== Kopiowanie =====================
export function useCopy() {
  const { pushToast } = useGame();
  const [copied, setCopied] = useState<string | null>(null);
  const copy = async (text: string, key: string, msg: string) => {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      // starsze przeglądarki / brak HTTPS
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      ta.remove();
    }
    setCopied(key);
    pushToast('success', msg);
    setTimeout(() => setCopied(null), 1800);
  };
  return { copied, copy };
}
