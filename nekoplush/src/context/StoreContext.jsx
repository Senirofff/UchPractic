import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { useAuth } from './AuthContext';
import { request } from '../api/client';
const StoreContext = createContext(null);
const emptyCart = { items: [], count: 0, total: 0, productCount: 0, productTotal: 0, serviceCount: 0, serviceTotal: 0 };
function summarize(items) {
  const products = items.filter(item => item.type === 'PRODUCT');
  const services = items.filter(item => item.type === 'SERVICE');
  const count = lines => lines.reduce((value, item) => value + item.quantity, 0);
  const sum = lines => lines.reduce((value, item) => value + item.subtotal, 0);
  return { items, count: count(items), total: sum(items), productCount: count(products), productTotal: sum(products), serviceCount: count(services), serviceTotal: sum(services) };
}
export function StoreProvider({ children }) {
  const { user } = useAuth();
  return <UserStore key={user?.id || 'guest'} user={user}>{children}</UserStore>;
}
function UserStore({ user, children }) {
  const { updateBalance } = useAuth();
  const [products, setProducts] = useState([]);
  const [services, setServices] = useState([]);
  const [catalogLoading, setCatalogLoading] = useState(true);
  const [catalogError, setCatalogError] = useState('');
  const [cart, setCart] = useState(emptyCart);
  const [cartLoading, setCartLoading] = useState(!!user);
  const [cartError, setCartError] = useState('');
  const [busy, setBusy] = useState(false);
  const busyRef = useRef(false);
  const purchaseAttempt = useRef(null);
  const [theme, setTheme] = useState(() => {
    try { return localStorage.getItem('neko-theme') === '"dark"' ? 'dark' : 'light'; } catch { return 'light'; }
  });
  const loadCatalog = useCallback(async (signal) => {
    setCatalogLoading(true); setCatalogError('');
    try {
      const [serviceData, productData] = await Promise.all([request('/services', { signal }), request('/products', { signal })]);
      const invalid = item => !item.id || typeof item.name !== 'string' || typeof item.description !== 'string' || !Number.isFinite(item.price) || item.price < 0;
      if (!Array.isArray(serviceData) || serviceData.some(s => invalid(s) || !Number.isInteger(s.durationMinutes) || s.durationMinutes <= 0) || !Array.isArray(productData) || productData.some(invalid)) throw new Error('Сервер вернул некорректный каталог.');
      if (!signal?.aborted) { setServices(serviceData); setProducts(productData); }
    } catch (err) { if (!signal?.aborted) setCatalogError(err.message); }
    finally { if (!signal?.aborted) setCatalogLoading(false); }
  }, []);
  const refreshCart = useCallback(async (signal) => {
    if (!user) return;
    setCartLoading(true); setCartError('');
    try {
      const data = await request('/cart', { signal });
      if (!Array.isArray(data.items) || !Number.isFinite(data.total) || !Number.isInteger(data.count)) throw new Error('Сервер вернул некорректную корзину.');
      if (!signal?.aborted) setCart(data);
    } catch (err) { if (!signal?.aborted) setCartError(err.message); }
    finally { if (!signal?.aborted) setCartLoading(false); }
  }, [user?.id]);
  useEffect(() => {
    const controller = new AbortController(); loadCatalog(controller.signal); refreshCart(controller.signal);
    return () => controller.abort();
  }, [loadCatalog, refreshCart]);
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    try { localStorage.setItem('neko-theme', JSON.stringify(theme)); } catch {}
  }, [theme]);
  async function mutate(path, method, body, checkoutType) {
    if (busyRef.current) throw new Error('Дождитесь завершения предыдущего запроса.');
    busyRef.current = true; setBusy(true); setCartError('');
    try {
      const data = await request(path, { method, body });
      if (checkoutType) {
        setCart(current => summarize(current.items.filter(item => item.type !== checkoutType)));
        updateBalance(data.balance, user.id);
        if (checkoutType === 'PRODUCT') purchaseAttempt.current = null;
      } else setCart(data);
      return data;
    }
    finally { busyRef.current = false; setBusy(false); }
  }
  function purchaseProducts() {
    const fingerprint = cart.items.filter(item => item.type === 'PRODUCT').map(item => `${item.id}:${item.quantity}`).join(',');
    if (purchaseAttempt.current?.fingerprint !== fingerprint) purchaseAttempt.current = { fingerprint, key: crypto.randomUUID() };
    return mutate('/orders', 'POST', { checkoutKey: purchaseAttempt.current.key }, 'PRODUCT');
  }
  return <StoreContext.Provider value={{ ...cart, products, services, catalogLoading, catalogError, loadCatalog, cartLoading, cartError, refreshCart, busy, theme,
    addToCart: (id, type = 'SERVICE') => mutate('/cart/items', 'POST', { [type === 'PRODUCT' ? 'productId' : 'serviceId']: id, quantity: 1 }),
    changeQuantity: (id, quantity) => mutate(`/cart/items/${id}`, 'PATCH', { quantity }),
    removeFromCart: id => mutate(`/cart/items/${id}`, 'DELETE'),
    createAppointment: scheduledAt => mutate('/appointments', 'POST', { scheduledAt }, 'SERVICE'),
    purchaseProducts,
    toggleTheme: () => setTheme(value => value === 'light' ? 'dark' : 'light'),
  }}>{children}</StoreContext.Provider>;
}
export const useStore = () => useContext(StoreContext);
