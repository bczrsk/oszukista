import { io, type Socket } from 'socket.io-client';
import type { ClientToServer, ServerToClient } from '../../shared/types';

// W produkcji klient i serwer działają pod tym samym adresem.
// VITE_SERVER_URL pozwala wskazać osobny serwer (np. frontend na Vercel, backend na Render).
const URL = import.meta.env.VITE_SERVER_URL || undefined;

export const socket: Socket<ServerToClient, ClientToServer> = io(URL as string, {
  autoConnect: true,
  reconnection: true,
  reconnectionDelay: 500,
  reconnectionDelayMax: 4000,
  transports: ['websocket', 'polling'],
});

type Res<T> = ({ ok: true } & T) | { ok: false; error: string };

/** Wysyła zdarzenie i czeka na potwierdzenie serwera (z limitem czasu). */
export function call<T = object>(event: keyof ClientToServer, payload?: unknown): Promise<Res<T>> {
  return new Promise((resolve) => {
    if (!socket.connected) {
      resolve({ ok: false, error: 'Brak połączenia z serwerem. Próbuję połączyć ponownie…' });
      return;
    }
    const timer = setTimeout(() => resolve({ ok: false, error: 'Serwer nie odpowiada. Spróbuj ponownie.' }), 8000);
    const done = (r: Res<T>) => {
      clearTimeout(timer);
      resolve(r);
    };
    const s = socket as unknown as { emit: (...a: unknown[]) => void };
    if (payload === undefined) s.emit(event, done);
    else s.emit(event, payload, done);
  });
}
