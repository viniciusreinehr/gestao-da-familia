import { createContext, useContext, useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { currentUser, logout } from '../api';
import type { User } from '../api';

interface AuthState {
  user: User | null;
  loading: boolean;
  error: string | null;
  setUser: (user: User | null) => void;
  signOut: () => Promise<void>;
  retry: () => void;
}

const AuthContext = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    currentUser().then(
      (value) => { if (active) { setUser(value); setLoading(false); } },
      (reason: unknown) => {
        if (active) {
          setError(reason instanceof Error ? reason.message : 'Não foi possível verificar sua sessão.');
          setLoading(false);
        }
      },
    );
    return () => { active = false; };
  }, [attempt]);

  async function signOut() {
    await logout();
    setUser(null);
  }

  return <AuthContext.Provider value={{ user, loading, error, setUser, signOut, retry: () => setAttempt((value) => value + 1) }}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthState {
  const context = useContext(AuthContext);
  if (!context) throw new Error('O contexto de autenticação não está disponível.');
  return context;
}
