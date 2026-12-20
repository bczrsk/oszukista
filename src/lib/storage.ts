import type { Avatar, SessionInfo } from '../../shared/types';

function read<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}
function write(key: string, value: unknown) {
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* tryb prywatny itp. */
  }
}

export interface Profile {
  name: string;
  avatar: Avatar;
}
export interface Prefs {
  sound: boolean;
  animations: boolean;
}

const randomAvatar = (): Avatar => ({
  color: Math.floor(Math.random() * 12),
  eyes: Math.floor(Math.random() * 6),
  mouth: Math.floor(Math.random() * 6),
  acc: Math.floor(Math.random() * 8),
});

export const storage = {
  profile: () => read<Profile>('osz.profile', { name: '', avatar: randomAvatar() }),
  setProfile: (p: Profile) => write('osz.profile', p),
  // Sesja w sessionStorage: przetrwa odświeżenie karty, a każda karta to osobny gracz
  // (można testować kilku graczy w jednej przeglądarce).
  session: (): SessionInfo | null => {
    try {
      const raw = sessionStorage.getItem('osz.session');
      return raw ? (JSON.parse(raw) as SessionInfo) : null;
    } catch {
      return null;
    }
  },
  setSession: (s: SessionInfo | null) => {
    try {
      if (s) sessionStorage.setItem('osz.session', JSON.stringify(s));
      else sessionStorage.removeItem('osz.session');
    } catch {
      /* ignore */
    }
  },
  prefs: () =>
    read<Prefs>('osz.prefs', {
      sound: true,
      animations: !window.matchMedia?.('(prefers-reduced-motion: reduce)').matches,
    }),
  setPrefs: (p: Prefs) => write('osz.prefs', p),
  randomAvatar,
};
