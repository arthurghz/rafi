import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import type { UserDto } from '@rafi/contracts';
import { client, tokenStore } from '@/lib/api';
import { resetSocket } from '@/lib/socket';

interface AuthCtx {
  user: UserDto | null;
  loading: boolean;
  login: (username: string, password: string) => Promise<UserDto>;
  logout: () => void;
}

const Ctx = createContext<AuthCtx | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<UserDto | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      if (tokenStore.access) {
        const res = await client.auth.me();
        if (res.status === 200) setUser(res.body);
        else tokenStore.clear();
      }
      setLoading(false);
    })();
  }, []);

  async function login(username: string, password: string) {
    const res = await client.auth.login({ body: { username, password } });
    if (res.status !== 200) throw new Error('Credenciales inválidas');
    tokenStore.set(res.body.accessToken, res.body.refreshToken);
    resetSocket();
    setUser(res.body.user);
    return res.body.user;
  }

  function logout() {
    tokenStore.clear();
    resetSocket();
    setUser(null);
  }

  return <Ctx.Provider value={{ user, loading, login, logout }}>{children}</Ctx.Provider>;
}

export function useAuth(): AuthCtx {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
