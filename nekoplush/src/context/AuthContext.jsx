import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { request } from '../api/client';
const AuthContext = createContext(null);
export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const refresh = useCallback(async (signal) => {
    setLoading(true); setError('');
    try { const data = await request('/auth/me', { signal }); if (!signal?.aborted) setUser(data.user); }
    catch (err) { if (!signal?.aborted) setError(err.message); }
    finally { if (!signal?.aborted) setLoading(false); }
  }, []);
  useEffect(() => {
    const controller = new AbortController(); refresh(controller.signal);
    const expired = () => { setUser(null); setError(''); };
    window.addEventListener('session-expired', expired);
    return () => { controller.abort(); window.removeEventListener('session-expired', expired); };
  }, [refresh]);
  async function authenticate(mode, values) {
    const data = await request(`/auth/${mode}`, { method: 'POST', body: values });
    setError(''); setUser(data.user);
  }
  async function logout() { await request('/auth/logout', { method: 'POST' }); setUser(null); setError(''); }
  const updateBalance = useCallback((balance, userId) => {
    if (Number.isFinite(balance)) setUser(current => current?.id === userId ? { ...current, balance } : current);
  }, []);
  return <AuthContext.Provider value={{ user, loading, error, refresh, authenticate, logout, updateBalance }}>{children}</AuthContext.Provider>;
}
export const useAuth = () => useContext(AuthContext);
