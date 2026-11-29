import React, { useState } from 'react';
import { Link, NavLink, Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import ProductCard from './components/ProductCard';
import ProductImage from './components/ProductImage';
import CheckoutButton from './components/CheckoutButton';
import { useStore } from './context/StoreContext';
import { useAuth } from './context/AuthContext';
import { products, formatPrice } from './data/products';

function Catalog() {
  const [added, setAdded] = useState('');
  const navigate = useNavigate();
  return <>
    <div className="page-heading"><h1>Каталог</h1></div>
    {added && <div className="notice"><span role="status">«{added}» теперь в корзине.</span>
      <button className="text-button" onClick={() => navigate('/cart')}>Перейти в корзину →</button></div>}
    <div className="product-grid">{products.map((product) => <ProductCard key={product.id} product={product} onAdded={setAdded} />)}</div>
  </>;
}

function Cart() {
  const { items, count, total, removeFromCart } = useStore();
  const { user, loading, error, refresh } = useAuth();
  if (loading) return <p role="status">Проверяем вход…</p>;
  if (error) return <div className="panel"><p role="alert">{error}</p><button onClick={refresh}>Попробовать снова</button></div>;
  if (!user) return <Navigate to="/login" state={{ cartLogin: true }} replace />;
  return <><div className="page-heading"><h1>Корзина</h1><Link className="text-link" to="/">Продолжить покупки →</Link></div>
    {items.length ? <div className="cart-layout"><div className="cart-list">{items.map((item) => <article className="cart-item" key={item.id}>
      <ProductImage product={item} /><div className="cart-details"><h2>{item.name}</h2><p className="muted">{formatPrice(item.price)} × {item.quantity} шт.</p>
        <button className="text-button remove-button" onClick={() => removeFromCart(item.id)} aria-label={`Удалить «${item.name}»`}>Удалить</button></div>
      <strong>{formatPrice(item.price * item.quantity)}</strong></article>)}</div>
      <aside className="panel cart-summary"><h2>Ваш заказ</h2><p className="summary-line"><span>Количество</span><span>{count} шт.</span></p>
        <p className="summary-line total"><span>Итого</span><strong>{formatPrice(total)}</strong></p>
        <CheckoutButton key={items.map((item) => `${item.id}:${item.quantity}`).join(',')} />
        </aside></div>
      : <div className="panel empty-state"><h2>Корзина пуста</h2><Link className="button" to="/">Открыть каталог</Link></div>}
  </>;
}

function Login() {
  const { user, loading, authenticate } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [mode, setMode] = useState('login');
  const [error, setError] = useState('');
  const [pending, setPending] = useState(false);
  if (loading) return <p role="status">Проверяем вход…</p>;
  if (user) return <Navigate to="/dashboard" replace />;
  async function submit(event) {
    event.preventDefault();
    const values = Object.fromEntries(new FormData(event.currentTarget));
    setPending(true); setError('');
    try { await authenticate(mode, values); navigate('/dashboard', { replace: true }); }
    catch (err) { setError(err.message); }
    finally { setPending(false); }
  }
  return <section className="panel auth-panel"><h1>{mode === 'login' ? 'Вход' : 'Регистрация'}</h1>
    {location.state?.cartLogin && <p className="notice" role="status">Войдите или зарегистрируйтесь, чтобы добавлять товары и пользоваться своей корзиной.</p>}
    <div className="auth-tabs"><button className={mode === 'login' ? 'selected' : ''} disabled={pending} onClick={() => { setMode('login'); setError(''); }}>Вход</button>
      <button className={mode === 'register' ? 'selected' : ''} disabled={pending} onClick={() => { setMode('register'); setError(''); }}>Регистрация</button></div>
    <form onSubmit={submit} key={mode}>
      {mode === 'register' && <label>Имя<input name="name" autoComplete="name" required minLength={2} maxLength={60} placeholder="Как к вам обращаться?" /></label>}
      <label>Электронная почта<input name="email" type="email" autoComplete="email" required maxLength={254} placeholder="you@example.com" /></label>
      <label>Пароль<input name="password" type="password" autoComplete={mode === 'login' ? 'current-password' : 'new-password'} required minLength={mode === 'register' ? 8 : 1} maxLength={128} placeholder={mode === 'register' ? 'Не менее 8 символов' : 'Ваш пароль'} /></label>
      {error && <p className="error" role="alert">{error}</p>}
      <button disabled={pending} type="submit">{pending ? 'Подождите…' : mode === 'login' ? 'Войти' : 'Создать аккаунт'}</button>
    </form></section>;
}

function Dashboard() {
  const { user, loading, error, refresh, logout } = useAuth();
  const { count, total } = useStore();
  const [logoutError, setLogoutError] = useState('');
  const [pending, setPending] = useState(false);
  const navigate = useNavigate();
  if (loading) return <p role="status">Проверяем вход…</p>;
  if (error) return <div className="panel"><p role="alert">{error}</p><button onClick={refresh}>Попробовать снова</button></div>;
  if (!user) return <Navigate to="/login" replace />;
  return <><div className="page-heading"><h1>Личный кабинет</h1></div>
    <div className="dashboard-grid"><section className="panel"><h2>{user.name}</h2><p className="muted profile-email">{user.email}</p>
      <button className="secondary" disabled={pending} onClick={async () => {
        setPending(true); setLogoutError('');
        try { await logout(); navigate('/login', { replace: true }); }
        catch (err) { setLogoutError(err.message); }
        finally { setPending(false); }
      }}>{pending ? 'Выходим…' : 'Выйти из аккаунта'}</button>{logoutError && <p role="alert" className="error">{logoutError}</p>}</section>
      <section className="panel"><h2>Ваша корзина</h2><p className="muted">Товаров: {count} · {formatPrice(total)}</p><Link className="button" to="/cart">Посмотреть корзину →</Link></section></div></>;
}

export default function App() {
  const { count, theme, toggleTheme } = useStore();
  const { user } = useAuth();
  return <div className="site"><a className="skip-link" href="#main">К содержимому</a><header className="site-header"><div className="header-inner">
    <Link className="brand" to="/" aria-label="Neko Plush — главная">Neko <span>Plush</span><i /></Link>
    <nav aria-label="Основная навигация"><NavLink to="/" end>Каталог</NavLink><NavLink to="/cart">Корзина <span className="cart-count">{count}</span></NavLink>
      <NavLink to={user ? '/dashboard' : '/login'}>{user ? 'Личный кабинет' : 'Войти'}</NavLink></nav>
    <button className="theme-toggle" onClick={toggleTheme} aria-label={theme === 'light' ? 'Включить тёмную тему' : 'Включить светлую тему'}><span aria-hidden="true">{theme === 'light' ? '☾' : '☀'}</span> {theme === 'light' ? 'Тёмная тема' : 'Светлая тема'}</button>
    </div></header><main className="store" id="main"><Routes><Route path="/" element={<Catalog />} /><Route path="/cart" element={<Cart />} /><Route path="/login" element={<Login />} /><Route path="/dashboard" element={<Dashboard />} />
      <Route path="*" element={<div className="panel empty-state"><h1>Страница не найдена</h1><Link to="/" className="button">В каталог</Link></div>} /></Routes></main>
    <footer className="site-footer">
      <div className="footer-identity"><Link className="brand footer-brand" to="/">Neko <span>Plush</span><i /></Link>
        <span className="footer-copyright">© {new Date().getFullYear()} Neko Plush</span></div>
      <p className="footer-tagline">Немного мягкости в каждый день</p>
    </footer></div>;
}
