import React, { createContext, useContext, useEffect, useReducer, useState } from 'react';
import { products } from '../data/products';
import { useAuth } from './AuthContext';

const StoreContext = createContext(null);
function readSaved(key, fallback) {
  try { return JSON.parse(localStorage.getItem(key)) ?? fallback; }
  catch { return fallback; }
}
function cartReducer(cart, action) {
  switch (action.type) {
    case 'add': return cart.some((item) => item.id === action.id)
      ? cart.map((item) => item.id === action.id ? { ...item, quantity: Math.min(item.quantity + 1, 99) } : item)
      : [...cart, { id: action.id, quantity: 1 }];
    case 'remove': return cart.filter((item) => item.id !== action.id);
    default: return cart;
  }
}
export function StoreProvider({ children }) {
  const { user, loading, error } = useAuth();
  return <UserStore key={user?.id || 'guest'} user={user} canEdit={!!user && !loading && !error}>{children}</UserStore>;
}

function UserStore({ user, canEdit, children }) {
  const cartKey = user ? `neko-cart:${user.id}` : null;
  const [cart, dispatch] = useReducer(cartReducer, [], () => {
    const saved = cartKey ? readSaved(cartKey, []) : [];
    if (!Array.isArray(saved)) return [];
    return products.flatMap((product) => {
      const item = saved.find((entry) => entry?.id === product.id);
      return item && Number.isInteger(item.quantity) && item.quantity > 0
        ? [{ id: product.id, quantity: Math.min(item.quantity, 99) }] : [];
    });
  });
  const [theme, setTheme] = useState(() => readSaved('neko-theme', 'light') === 'dark' ? 'dark' : 'light');
  useEffect(() => {
    if (!cartKey) return;
    try { localStorage.setItem(cartKey, JSON.stringify(cart)); } catch { /* Storage may be unavailable. */ }
  }, [cart, cartKey]);
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    try { localStorage.setItem('neko-theme', JSON.stringify(theme)); } catch { /* Keep the theme in memory. */ }
  }, [theme]);
  const items = cart.map((item) => ({ ...products.find((product) => product.id === item.id), quantity: item.quantity }));
  const count = items.reduce((sum, item) => sum + item.quantity, 0);
  const total = items.reduce((sum, item) => sum + item.price * item.quantity, 0);
  return <StoreContext.Provider value={{ items, count, total, theme,
    addToCart: (id) => {
      if (!canEdit || !products.some((product) => product.id === id)) return false;
      dispatch({ type: 'add', id });
      return true;
    },
    removeFromCart: (id) => { if (canEdit) dispatch({ type: 'remove', id }); },
    toggleTheme: () => setTheme((current) => current === 'light' ? 'dark' : 'light'),
  }}>{children}</StoreContext.Provider>;
}
export const useStore = () => useContext(StoreContext);
