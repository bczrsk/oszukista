import { motion } from 'framer-motion';
import { useId, useMemo } from 'react';
import type { Avatar as AvatarT } from '../../shared/types';

export const PALETTE: [string, string][] = [
  ['#a855f7', '#6d28d9'], // fiolet
  ['#ec4899', '#be185d'], // róż
  ['#22d3ee', '#0e7490'], // błękit
  ['#facc15', '#ca8a04'], // żółty
  ['#4ade80', '#15803d'], // zielony
  ['#fb923c', '#c2410c'], // pomarańcz
  ['#f87171', '#b91c1c'], // czerwony
  ['#60a5fa', '#1d4ed8'], // niebieski
  ['#2dd4bf', '#0f766e'], // morski
  ['#c084fc', '#db2777'], // fiolet-róż
  ['#a3e635', '#4d7c0f'], // limonka
  ['#e2e8f0', '#64748b'], // srebro
];
export const EYES = 6;
export const MOUTHS = 6;
export const ACCS = 8;
export const ACC_NAMES = ['Brak', 'Czapeczka', 'Korona', 'Różki', 'Kokarda', 'Okulary', 'Antenka', 'Kiełek'];

const INK = '#140b33';

function Eyes({ v, blink }: { v: number; blink: boolean }) {
  const pupils = (r: number, dx = 1, dy = 1) => (
    <>
      <circle cx={37 + dx} cy={50 + dy} r={r} fill={INK} />
      <circle cx={63 + dx} cy={50 + dy} r={r} fill={INK} />
      <circle cx={38.5 + dx} cy={48 + dy} r={r / 3} fill="#fff" />
      <circle cx={64.5 + dx} cy={48 + dy} r={r / 3} fill="#fff" />
    </>
  );
  const blinkAnim = blink
    ? {
        animate: { scaleY: [1, 1, 0.1, 1, 1] },
        transition: { duration: 4.5, repeat: Infinity, times: [0, 0.9, 0.93, 0.96, 1], delay: Math.random() * 3 },
      }
    : {};
  switch (v) {
    case 1: // szczęśliwe łuki
      return (
        <g stroke={INK} strokeWidth={4.5} strokeLinecap="round" fill="none">
          <path d="M30 52 Q37 43 44 52" />
          <path d="M56 52 Q63 43 70 52" />
        </g>
      );
    case 2: // wielkie, zdziwione
      return (
        <motion.g style={{ originY: '50px' }} {...blinkAnim}>
          <ellipse cx={37} cy={49} rx={10} ry={11} fill="#fff" />
          <ellipse cx={63} cy={49} rx={10} ry={11} fill="#fff" />
          {pupils(5, 2, 1)}
        </motion.g>
      );
    case 3: // zaspane
      return (
        <g>
          <ellipse cx={37} cy={51} rx={7} ry={6} fill="#fff" />
          <ellipse cx={63} cy={51} rx={7} ry={6} fill="#fff" />
          <circle cx={38} cy={53} r={3.2} fill={INK} />
          <circle cx={64} cy={53} r={3.2} fill={INK} />
          <path d="M29 49 H45 M55 49 H71" stroke={INK} strokeWidth={4} strokeLinecap="round" />
        </g>
      );
    case 4: // anime
      return (
        <motion.g style={{ originY: '50px' }} {...blinkAnim}>
          <ellipse cx={37} cy={50} rx={6.5} ry={8.5} fill={INK} />
          <ellipse cx={63} cy={50} rx={6.5} ry={8.5} fill={INK} />
          <circle cx={39} cy={46.5} r={2.6} fill="#fff" />
          <circle cx={65} cy={46.5} r={2.6} fill="#fff" />
          <circle cx={35.5} cy={53} r={1.3} fill="#fff" />
          <circle cx={61.5} cy={53} r={1.3} fill="#fff" />
        </motion.g>
      );
    case 5: // podejrzliwe
      return (
        <g>
          <ellipse cx={37} cy={51} rx={7.5} ry={6.5} fill="#fff" />
          <ellipse cx={63} cy={51} rx={7.5} ry={6.5} fill="#fff" />
          <circle cx={35} cy={52} r={3.5} fill={INK} />
          <circle cx={61} cy={52} r={3.5} fill={INK} />
          <path d="M28 42 L45 46 M72 42 L55 46" stroke={INK} strokeWidth={4.5} strokeLinecap="round" />
        </g>
      );
    default:
      return (
        <motion.g style={{ originY: '50px' }} {...blinkAnim}>
          <ellipse cx={37} cy={50} rx={7.5} ry={8.5} fill="#fff" />
          <ellipse cx={63} cy={50} rx={7.5} ry={8.5} fill="#fff" />
          {pupils(3.8)}
        </motion.g>
      );
  }
}

function Mouth({ v }: { v: number }) {
  switch (v) {
    case 1:
      return (
        <g>
          <path d="M40 65 Q50 82 60 65 Z" fill={INK} />
          <path d="M44 71 Q50 76 56 71 Q50 80 44 71Z" fill="#fb7185" />
        </g>
      );
    case 2:
      return <path d="M42 69 H58" stroke={INK} strokeWidth={4} strokeLinecap="round" />;
    case 3:
      return (
        <g>
          <path d="M40 66 Q50 74 60 66" stroke={INK} strokeWidth={4} fill="none" strokeLinecap="round" />
          <path d="M47 70 Q47 79 52 79 Q57 79 56 69" fill="#fb7185" stroke={INK} strokeWidth={2} />
        </g>
      );
    case 4:
      return <ellipse cx={50} cy={70} rx={4.5} ry={5.5} fill={INK} />;
    case 5:
      return (
        <g>
          <rect x={38} y={64} width={24} height={11} rx={5.5} fill="#fff" stroke={INK} strokeWidth={3} />
          <path d="M44 64 V75 M50 64 V75 M56 64 V75" stroke={INK} strokeWidth={1.5} />
        </g>
      );
    default:
      return <path d="M40 66 Q50 76 60 66" stroke={INK} strokeWidth={4.5} fill="none" strokeLinecap="round" />;
  }
}

function Accessory({ v, uid }: { v: number; uid: string }) {
  switch (v) {
    case 1:
      return (
        <g transform="rotate(-14 50 14)">
          <path d="M36 20 L50 -8 L64 20 Z" fill={`url(#hat-${uid})`} stroke={INK} strokeWidth={2.5} strokeLinejoin="round" />
          <path d="M41 10 L59 10 M45 1 L55 1" stroke="#fff" strokeWidth={3} opacity={0.8} />
          <circle cx={50} cy={-9} r={5} fill="#fde047" stroke={INK} strokeWidth={2} />
        </g>
      );
    case 2:
      return (
        <path
          d="M32 18 L34 2 L42 10 L50 -2 L58 10 L66 2 L68 18 Z"
          fill="#fbbf24"
          stroke={INK}
          strokeWidth={2.5}
          strokeLinejoin="round"
        />
      );
    case 3:
      return (
        <g fill="#ef4444" stroke={INK} strokeWidth={2.5} strokeLinejoin="round">
          <path d="M26 24 Q20 6 30 0 Q30 12 37 17 Z" />
          <path d="M74 24 Q80 6 70 0 Q70 12 63 17 Z" />
        </g>
      );
    case 4:
      return (
        <g transform="translate(70 18) rotate(20)" stroke={INK} strokeWidth={2.5} strokeLinejoin="round">
          <path d="M0 0 L-14 -9 L-14 9 Z" fill="#f472b6" />
          <path d="M0 0 L14 -9 L14 9 Z" fill="#f472b6" />
          <circle r={4.5} fill="#ec4899" />
        </g>
      );
    case 5:
      return (
        <g fill="rgba(186,230,253,.25)" stroke={INK} strokeWidth={3}>
          <circle cx={37} cy={50} r={11} />
          <circle cx={63} cy={50} r={11} />
          <path d="M48 49 Q50 46 52 49" fill="none" />
        </g>
      );
    case 6:
      return (
        <g>
          <path d="M50 14 Q46 2 54 -4" stroke={INK} strokeWidth={3} fill="none" strokeLinecap="round" />
          <circle cx={55} cy={-6} r={6} fill="#22d3ee" stroke={INK} strokeWidth={2.5} />
        </g>
      );
    case 7:
      return (
        <g stroke={INK} strokeWidth={2.5} strokeLinejoin="round">
          <path d="M50 14 V2" fill="none" />
          <path d="M50 4 Q38 -6 34 4 Q42 10 50 4Z" fill="#4ade80" />
          <path d="M50 2 Q60 -10 67 -1 Q58 6 50 2Z" fill="#86efac" />
        </g>
      );
    default:
      return null;
  }
}

interface Props {
  avatar: AvatarT;
  size?: number;
  animate?: boolean;
  dim?: boolean;
  className?: string;
}

export function Avatar({ avatar, size = 56, animate = true, dim = false, className = '' }: Props) {
  const uid = useId().replace(/:/g, '');
  const [c1, c2] = PALETTE[avatar.color % PALETTE.length];
  const delay = useMemo(() => Math.random() * 2, []);
  return (
    <motion.div
      className={`relative shrink-0 ${className}`}
      style={{ width: size, height: size, filter: dim ? 'grayscale(0.85) brightness(0.6)' : undefined }}
      animate={animate ? { y: [0, -2, 0] } : undefined}
      transition={animate ? { duration: 1.6, repeat: Infinity, ease: 'linear', delay } : undefined}
    >
      <svg viewBox="-4 -16 108 112" width={size} height={size} aria-hidden>
        <defs>
          <linearGradient id={`hat-${uid}`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#22d3ee" />
            <stop offset="1" stopColor="#a855f7" />
          </linearGradient>
        </defs>
        <ellipse cx={50} cy={94} rx={30} ry={4} fill="rgba(0,0,0,.35)" />
        <path
          d="M50 12 C76 12 91 30 91 56 C91 80 73 92 50 92 C27 92 9 80 9 56 C9 30 24 12 50 12Z"
          fill={c1}
          stroke={INK}
          strokeWidth={3}
        />
        <path d="M20 66 C22 82 36 90 50 90 C64 90 78 82 80 66 C74 80 62 86 50 86 C38 86 26 80 20 66Z" fill={c2} opacity={0.55} />
        <circle cx={26} cy={64} r={5} fill="#fb7185" opacity={0.45} />
        <circle cx={74} cy={64} r={5} fill="#fb7185" opacity={0.45} />
        <Eyes v={avatar.eyes} blink={animate} />
        <Mouth v={avatar.mouth} />
        <Accessory v={avatar.acc} uid={uid} />
      </svg>
    </motion.div>
  );
}
