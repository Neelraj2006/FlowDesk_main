import { createContext, useContext, useEffect, useState } from 'react';
import { api } from './api.js';
const Ctx = createContext(null);
export const useAuth = () => useContext(Ctx);
export function AuthProvider({ children }) {
  const [user, setUser] = useState(null); const [loading, setLoading] = useState(true);
  useEffect(() => { api('/auth/me').then(setUser).catch(() => setUser(null)).finally(() => setLoading(false)); }, []);
  const login = async (email, password) => { await api('/auth/login', { method: 'POST', body: { email, password } }); const u = await api('/auth/me'); setUser(u); return u; };
  const register = async (b) => { await api('/auth/register', { method: 'POST', body: b }); setUser(await api('/auth/me')); };
  const refresh = async () => setUser(await api('/auth/me'));
  const logout = async () => { await api('/auth/logout', { method: 'POST' }); setUser(null); };
  return <Ctx.Provider value={{ user, loading, login, register, logout, refresh }}>{children}</Ctx.Provider>;
}
