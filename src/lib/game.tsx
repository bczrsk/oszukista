import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { ClientToServer, RoomView, SessionInfo, Settings, ToastKind } from '../../shared/types';
import { call, socket } from './socket';
import { storage, type Prefs, type Profile } from './storage';
import { setSoundEnabled, sfx } from './sound';

export interface Toast {
  id: number;
  kind: ToastKind;
  text: string;
}
export type ConnStatus = 'connecting' | 'online' | 'offline';

interface GameCtx {
  view: RoomView | null;
  status: ConnStatus;
  resuming: boolean;
  toasts: Toast[];
  profile: Profile;
  prefs: Prefs;
  inviteCode: string | null;
  clockOffset: number;
  setProfile: (p: Profile) => void;
  setPrefs: (p: Prefs) => void;
  pushToast: (kind: ToastKind, text: string) => void;
  dismissToast: (id: number) => void;
  create: (settings?: Partial<Settings>) => Promise<boolean>;
  join: (code: string) => Promise<boolean>;
  leave: () => Promise<void>;
  act: (event: keyof ClientToServer, payload?: unknown) => Promise<boolean>;
  me: RoomView['players'][number] | null;
  isHost: boolean;
}

const Ctx = createContext<GameCtx | null>(null);

function parseInvite(): string | null {
  const m = window.location.pathname.match(/^\/r\/([A-Za-z]{4,6})/);
  if (m) return m[1].toUpperCase();
  const q = new URLSearchParams(window.location.search).get('room');
  return q ? q.toUpperCase() : null;
}

export function GameProvider({ children }: { children: ReactNode }) {
  const [view, setView] = useState<RoomView | null>(null);
  const [status, setStatus] = useState<ConnStatus>(socket.connected ? 'online' : 'connecting');
  const [resuming, setResuming] = useState<boolean>(() => !!storage.session());
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [profile, setProfileState] = useState<Profile>(storage.profile);
  const [prefs, setPrefsState] = useState<Prefs>(storage.prefs);
  const [inviteCode, setInviteCode] = useState<string | null>(parseInvite);
  const [clockOffset, setClockOffset] = useState(0);
  const toastId = useRef(0);
  const sessionRef = useRef<SessionInfo | null>(storage.session());

  useEffect(() => setSoundEnabled(prefs.sound), [prefs.sound]);

  const pushToast = useCallback((kind: ToastKind, text: string) => {
    const id = ++toastId.current;
    setToasts((t) => [...t.slice(-3), { id, kind, text }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), kind === 'error' ? 5000 : 3600);
  }, []);
  const dismissToast = useCallback((id: number) => setToasts((t) => t.filter((x) => x.id !== id)), []);

  const setSession = (s: SessionInfo | null) => {
    sessionRef.current = s;
    storage.setSession(s);
  };

  const exitRoom = useCallback((msg?: { kind: ToastKind; text: string }) => {
    setSession(null);
    setView(null);
    if (msg) pushToast(msg.kind, msg.text);
    window.history.replaceState(null, '', '/');
  }, [pushToast]);

  // ===== Połączenie i zdarzenia serwera =====
  useEffect(() => {
    const resume = async () => {
      const s = sessionRef.current;
      if (!s) {
        setResuming(false);
        return;
      }
      setResuming(true);
      const r = await call('room:resume', s);
      setResuming(false);
      if (!r.ok) {
        const invite = parseInvite();
        exitRoom({ kind: 'warning', text: r.error });
        // jeśli był link zaproszenia do tego samego pokoju — zostawiamy kod do ponownego dołączenia
        if (invite) setInviteCode(invite);
      }
    };
    const onConnect = () => {
      setStatus('online');
      void resume();
    };
    const onDisconnect = () => setStatus('offline');
    const onState = (v: RoomView) => {
      setClockOffset(v.serverNow - Date.now());
      setView(v);
    };
    const onToast = (t: { kind: ToastKind; text: string }) => {
      pushToast(t.kind, t.text);
      if (t.kind === 'join') sfx.join();
      if (t.kind === 'leave') sfx.leave();
    };
    const onKicked = () => exitRoom({ kind: 'error', text: 'Gospodarz wyrzucił Cię z pokoju.' });
    const onClosed = () => exitRoom();

    socket.on('connect', onConnect);
    socket.on('disconnect', onDisconnect);
    socket.io.on('reconnect_attempt', () => setStatus('connecting'));
    socket.on('state', onState);
    socket.on('toast', onToast);
    socket.on('kicked', onKicked);
    socket.on('room:closed', onClosed);
    if (socket.connected) onConnect();
    return () => {
      socket.off('connect', onConnect);
      socket.off('disconnect', onDisconnect);
      socket.off('state', onState);
      socket.off('toast', onToast);
      socket.off('kicked', onKicked);
      socket.off('room:closed', onClosed);
    };
  }, [exitRoom, pushToast]);

  // po wejściu do pokoju zaproszenie jest już zużyte
  useEffect(() => {
    if (view) setInviteCode(null);
  }, [view]);

  // adres URL = link zaproszenia, dzięki czemu odświeżenie i udostępnianie działają
  useEffect(() => {
    if (view?.code && window.location.pathname !== `/r/${view.code}`) {
      window.history.replaceState(null, '', `/r/${view.code}`);
    }
  }, [view?.code]);

  const setProfile = useCallback((p: Profile) => {
    setProfileState(p);
    storage.setProfile(p);
  }, []);
  const setPrefs = useCallback((p: Prefs) => {
    setPrefsState(p);
    storage.setPrefs(p);
  }, []);

  const act = useCallback(
    async (event: keyof ClientToServer, payload?: unknown) => {
      const r = await call(event, payload);
      if (!r.ok) pushToast('error', r.error);
      return r.ok;
    },
    [pushToast],
  );

  const create = useCallback(
    async (settings?: Partial<Settings>) => {
      const r = await call<{ session: SessionInfo }>('room:create', { ...profile, settings });
      if (!r.ok) {
        pushToast('error', r.error);
        return false;
      }
      setSession(r.session);
      setInviteCode(null);
      sfx.start();
      return true;
    },
    [profile, pushToast],
  );

  const join = useCallback(
    async (code: string) => {
      const r = await call<{ session: SessionInfo }>('room:join', { ...profile, code: code.trim().toUpperCase() });
      if (!r.ok) {
        pushToast('error', r.error);
        return false;
      }
      setSession(r.session);
      setInviteCode(null);
      return true;
    },
    [profile, pushToast],
  );

  const leave = useCallback(async () => {
    await call('room:leave');
    exitRoom({ kind: 'info', text: 'Opuściłeś pokój.' });
  }, [exitRoom]);

  const me = useMemo(() => view?.players.find((p) => p.id === view.me.id) ?? null, [view]);

  const value: GameCtx = {
    view,
    status,
    resuming,
    toasts,
    profile,
    prefs,
    inviteCode,
    clockOffset,
    setProfile,
    setPrefs,
    pushToast,
    dismissToast,
    create,
    join,
    leave,
    act,
    me,
    isHost: !!view && view.hostId === view.me.id,
  };
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useGame() {
  const c = useContext(Ctx);
  if (!c) throw new Error('useGame poza GameProvider');
  return c;
}

/** Odliczanie do końca fazy z korektą zegara serwera. */
export function useCountdown(endsAt: number | null) {
  const { clockOffset } = useGame();
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!endsAt) return;
    const id = setInterval(() => setNow(Date.now()), 200);
    return () => clearInterval(id);
  }, [endsAt]);
  if (!endsAt) return null;
  return Math.max(0, (endsAt - (now + clockOffset)) / 1000);
}
