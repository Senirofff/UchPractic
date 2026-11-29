import React, { createContext, useContext, useEffect, useState } from 'react';
const AuthContext = createContext(null);
async function request(path, body) {
  let response;
  try {
    response = await fetch(`/api/auth/${path}`, {
      method: body ? 'POST' : 'GET',
      headers: body ? { 'Content-Type': 'application/json' } : {},
      credentials: 'same-origin',
      ...(body && { body: JSON.stringify(body) }),
    });
  } catch { throw new Error('Не удалось связаться с сервером. Попробуйте ещё раз.'); }
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || 'Не удалось выполнить запрос.');
  return data;
}
export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  async function refresh() {
    setLoading(true); setError('');
    try { setUser((await request('me')).user); }
    catch { setError('Не удалось проверить вход. Проверьте, что сервер запущен.'); }
    finally { setLoading(false); }
  }
  useEffect(() => { refresh(); }, []);
  async function authenticate(mode, values) {
    const data = await request(mode, values);
    setError(''); setUser(data.user);
  }
  async function logout() { await request('logout', {}); setUser(null); }
  return <AuthContext.Provider value={{ user, loading, error, refresh, authenticate, logout }}>{children}</AuthContext.Provider>;
}
export const useAuth = () => useContext(AuthContext);
