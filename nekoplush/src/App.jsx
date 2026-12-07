import React, { useEffect, useState } from 'react';
import { Link, NavLink, Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import ProductCard from './components/ProductCard';
import ProductImage from './components/ProductImage';
import PaymentNotice, { usePaymentNotice } from './components/PaymentNotice';
import { useStore } from './context/StoreContext';
import { useAuth } from './context/AuthContext';
import { request, formatPrice, formatDate } from './api/client';
import { usePayment } from './context/PaymentContext';

function Failure({ error, retry }) {
  return <div className="panel failure"><p className="error" role="alert">{error}</p>{retry && <button className="secondary" onClick={retry}>Попробовать снова</button>}</div>;
}
function Protected({ children }) {
  const { user, loading, error, refresh } = useAuth();
  const location = useLocation();
  if (loading) return <p role="status">Проверяем вход…</p>;
  if (error) return <Failure error={error} retry={() => refresh()} />;
  if (!user) return <Navigate to="/login" state={{ cartLogin: location.pathname === '/cart' }} replace />;
  return children;
}
function Catalog() {
  const { products, services, catalogLoading, catalogError, loadCatalog, cartError, refreshCart } = useStore();
  const [added, setAdded] = useState('');
  return <><div className="page-heading"><div><h1>Каталог</h1><p className="muted">Мягкие друзья и забота о них</p></div><div className="catalog-links"><a className="text-link" href="#toys">Игрушки</a><a className="text-link" href="#services">Услуги</a></div></div>
    {added && <div className="notice"><span role="status">«{added}» — добавлено в корзину.</span><Link className="text-link" to="/cart">Перейти в корзину →</Link></div>}
    {cartError && <Failure error={cartError} retry={() => refreshCart()} />}
    {catalogLoading ? <p role="status">Загружаем каталог…</p> : catalogError ? <Failure error={catalogError} retry={() => loadCatalog()} /> : <>
      <section id="toys" className="catalog-section" aria-labelledby="toys-title"><div className="section-heading"><h2 id="toys-title">Плюшевые игрушки</h2></div>
        {products.length ? <div className="product-grid">{products.map(product => <ProductCard key={product.id} product={product} type="PRODUCT" onAdded={setAdded} />)}</div> : <div className="panel">Пока нет доступных игрушек.</div>}</section>
      <section id="services" className="catalog-section services-section" aria-labelledby="services-title"><div className="section-heading"><h2 id="services-title">Услуги мастерской</h2></div>
        {services.length ? <div className="product-grid">{services.map(service => <ProductCard key={service.id} product={service} onAdded={setAdded} />)}</div> : <div className="panel">Пока нет доступных услуг.</div>}</section>
    </>}
  </>;
}
function BookingForm() {
  const { createAppointment, busy } = useStore();
  const [error, setError] = useState('');
  const navigate = useNavigate();
  async function submit(event) {
    event.preventDefault(); setError('');
    const date = new FormData(event.currentTarget).get('scheduledAt');
    const when = new Date(date);
    if (!date || !Number.isFinite(when.getTime()) || when <= new Date()) { setError('Выберите дату и время в будущем.'); return; }
    try { await createAppointment(when.toISOString()); navigate('/dashboard', { state: { booked: true } }); }
    catch (err) { setError(err.message); }
  }
  return <form className="checkout" onSubmit={submit}>
    <label>Дата и время записи<input type="datetime-local" name="scheduledAt" required disabled={busy} aria-describedby="booking-hint" /></label>
    <p id="booking-hint" className="muted small">Время указано в вашем часовом поясе. Все выбранные услуги войдут в одну запись.</p>
    {error && <p className="error" role="alert">{error}</p>}
    <button disabled={busy} type="submit">{busy ? 'Оформляем…' : 'Оформить запись'}</button>
    <p className="muted small">Оплатить услуги с баланса можно после оформления записи.</p>
  </form>;
}
function Cart() {
  const { items, count, total, productCount, productTotal, serviceCount, serviceTotal, purchaseProducts, removeFromCart, changeQuantity, cartLoading, cartError, refreshCart, busy } = useStore();
  const { user } = useAuth();
  const { pay, paying } = usePayment();
  const [error, setError] = useState('');
  const [paymentNotice, setPaymentNotice] = usePaymentNotice();
  const products = items.filter(item => item.type === 'PRODUCT');
  const services = items.filter(item => item.type === 'SERVICE');
  const receipt = paymentNotice?.kind === 'success' ? paymentNotice : null;
  async function update(action) { setError(''); setPaymentNotice(null); try { await action(); } catch (err) { setError(err.message); } }
  async function purchase() {
    setError(''); setPaymentNotice(null);
    try {
      const order = await pay(purchaseProducts);
      setPaymentNotice({ kind: 'success', message: `Заказ №${order.id} оплачен. Списано ${formatPrice(order.total)}.`, order, items: products, count: productCount });
    } catch (err) { setPaymentNotice({ kind: 'error', message: err.message }); }
  }
  function lines(selected, readOnly = false) {
    return <div className="cart-list">{selected.map(item => <article className="cart-item" key={item.id}>
      <ProductImage product={item} /><div className="cart-details"><h3>{item.name}</h3><p className="muted">{item.type === 'SERVICE' ? `${item.durationMinutes} мин. · ` : ''}{formatPrice(item.price)} за {item.type === 'SERVICE' ? 'услугу' : 'штуку'}</p>
        {readOnly ? <p className="muted">Количество: {item.quantity}</p> : <div className="quantity-controls"><button className="secondary" disabled={busy || paying} aria-label={`${item.quantity === 1 ? 'Убрать из корзины' : 'Уменьшить количество'}: ${item.name}`} title={item.quantity === 1 ? 'Убрать из корзины' : 'Уменьшить количество'} onClick={() => update(() => item.quantity === 1 ? removeFromCart(item.id) : changeQuantity(item.id, item.quantity - 1))}>−</button>
          <span aria-live="polite">{item.quantity}</span><button className="secondary" disabled={busy || paying || item.quantity >= 99} aria-label={`Увеличить количество: ${item.name}`} onClick={() => update(() => changeQuantity(item.id, item.quantity + 1))}>+</button></div>}
        </div>
      <strong>{formatPrice(item.subtotal)}</strong></article>)}</div>;
  }
  return <><div className="page-heading"><h1>Корзина</h1><Link className="text-link" to="/">Продолжить выбор →</Link></div>
    <div className="wallet-banner"><span>Ваш баланс <strong>{formatPrice(user.balance)}</strong></span><span className="muted">В корзине: {count} · {formatPrice(total)}</span></div>
    {error && <div className="notice"><p className="error" role="alert">{error}</p><button className="text-button" onClick={() => refreshCart()}>Обновить корзину</button></div>}
    {cartLoading ? <p role="status">Загружаем корзину…</p> : cartError ? <Failure error={cartError} retry={() => refreshCart()} /> : items.length || receipt ? <>
      {(products.length > 0 || receipt) && <section className="cart-group" aria-labelledby="cart-toys"><div className="section-heading"><h2 id="cart-toys">Игрушки</h2><p className="muted">Оплачиваются сразу с вашего баланса.</p></div>
        <div className="cart-layout">{lines(receipt ? receipt.items : products, !!receipt)}<aside className="panel cart-summary"><h3>Покупка игрушек</h3><p className="summary-line"><span>Количество</span><span>{receipt ? receipt.count : productCount}</span></p><p className="summary-line total"><span>Итого</span><strong>{formatPrice(receipt ? receipt.order.total : productTotal)}</strong></p>
          <div className="payment-action"><button disabled={busy || paying || !!receipt} onClick={purchase}>{receipt ? 'Оплачено' : paying ? 'Оплачиваем…' : 'Оплатить игрушки'}</button><PaymentNotice notice={paymentNotice} /></div></aside></div></section>}
      {services.length > 0 && <section className="cart-group" aria-labelledby="cart-services"><div className="section-heading"><h2 id="cart-services">Услуги</h2><p className="muted">Сначала оформите запись, затем оплатите её в личном кабинете.</p></div>
        <div className="cart-layout">{lines(services)}<aside className="panel cart-summary"><h3>Запись на услуги</h3><p className="summary-line"><span>Количество услуг</span><span>{serviceCount}</span></p><p className="summary-line total"><span>Итого</span><strong>{formatPrice(serviceTotal)}</strong></p><BookingForm /></aside></div></section>}
    </> : <div className="panel empty-state"><h2>Корзина пуста</h2><Link className="button" to="/">Открыть каталог</Link></div>}
  </>;
}
function Login() {
  const { user, loading, error: authError, refresh, authenticate } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [mode, setMode] = useState('login');
  const [error, setError] = useState('');
  const [fields, setFields] = useState({});
  const [pending, setPending] = useState(false);
  if (loading) return <p role="status">Проверяем вход…</p>;
  if (authError) return <Failure error={authError} retry={() => refresh()} />;
  if (user) return <Navigate to={location.state?.cartLogin ? '/cart' : '/dashboard'} replace />;
  async function submit(event) {
    event.preventDefault(); setError('');
    const values = Object.fromEntries(new FormData(event.currentTarget));
    values.email = values.email.trim();
    if (mode === 'register') values.nickname = values.nickname.trim();
    const errors = {};
    if (!values.email) errors.email = 'Введите email.';
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(values.email) || values.email.length > 254) errors.email = 'Введите корректный email.';
    if (!values.password) errors.password = 'Введите пароль.';
    else if (mode === 'register' && values.password.length < 8) errors.password = 'Пароль должен содержать не менее 8 символов.';
    else if (new TextEncoder().encode(values.password).length > 72) errors.password = 'Пароль слишком длинный. Максимум — 72 байта UTF-8.';
    if (mode === 'register' && (values.nickname.length < 2 || values.nickname.length > 60)) errors.nickname = 'Никнейм: от 2 до 60 символов.';
    setFields(errors);
    if (Object.keys(errors).length) return;
    setPending(true);
    try { await authenticate(mode, values); navigate(location.state?.cartLogin ? '/cart' : '/dashboard', { replace: true }); }
    catch (err) { setError(err.message); setFields(err.fields || {}); }
    finally { setPending(false); }
  }
  const fieldError = name => fields[name] && <span id={`${name}-error`} className="error" role="alert">{fields[name]}</span>;
  return <section className="panel auth-panel"><h1>{mode === 'login' ? 'Вход' : 'Регистрация'}</h1>
    {location.state?.cartLogin && <p className="notice">Войдите или зарегистрируйтесь, чтобы пользоваться своей корзиной.</p>}
    <div className="auth-tabs">{[['login', 'Вход'], ['register', 'Регистрация']].map(([value, label]) =>
      <button key={value} className={mode === value ? 'selected' : ''} disabled={pending} onClick={() => { setMode(value); setError(''); setFields({}); }}>{label}</button>)}</div>
    <form onSubmit={submit} noValidate key={mode}>
      {mode === 'register' && <label>Никнейм<input name="nickname" autoComplete="nickname" required minLength={2} maxLength={60} disabled={pending} placeholder="Как к вам обращаться?" aria-invalid={!!fields.nickname} aria-describedby={fields.nickname ? 'nickname-error' : undefined} />{fieldError('nickname')}</label>}
      <label>Электронная почта<input name="email" type="email" autoComplete="email" required maxLength={254} disabled={pending} placeholder="you@example.com" aria-invalid={!!fields.email} aria-describedby={fields.email ? 'email-error' : undefined} />{fieldError('email')}</label>
      <label>Пароль<input name="password" type="password" autoComplete={mode === 'login' ? 'current-password' : 'new-password'} required maxLength={72} disabled={pending} placeholder={mode === 'register' ? 'Не менее 8 символов' : 'Ваш пароль'} aria-invalid={!!fields.password} aria-describedby={fields.password ? 'password-error' : undefined} />{fieldError('password')}</label>
      {error && <p className="error" role="alert">{error}</p>}
      <button disabled={pending} type="submit">{pending ? (mode === 'login' ? 'Входим…' : 'Регистрируем…') : mode === 'login' ? 'Войти' : 'Создать аккаунт'}</button>
    </form></section>;
}
function History() {
  const [items, setItems] = useState([]);
  const [orders, setOrders] = useState([]);
  const { user, updateBalance } = useAuth();
  const { pay: payWithSound, paying } = usePayment();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [activePayment, setActivePayment] = useState(null);
  const [paymentNotice, setPaymentNotice] = usePaymentNotice();
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    const controller = new AbortController(); setLoading(true); setError('');
    Promise.all([request('/appointments', { signal: controller.signal }), request('/orders', { signal: controller.signal })]).then(([data, orderData]) => {
      if (!Array.isArray(data) || !Array.isArray(orderData)) throw new Error('Сервер вернул некорректную историю покупок.');
      if (!controller.signal.aborted) { setItems(data); setOrders(orderData); }
    }).catch(err => { if (!controller.signal.aborted) setError(err.message); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [retry]);
  async function pay(id) {
    setActivePayment(id); setPaymentNotice(null);
    try {
      const updated = await payWithSound(() => request(`/appointments/${id}/payment`, { method: 'POST' }));
      setItems(current => current.map(item => item.id === id ? updated : item));
      updateBalance(updated.balance, user.id);
      setPaymentNotice({ id, kind: 'success', message: `Запись №${id} оплачена. Списано ${formatPrice(updated.total)}.` });
    } catch (err) { setPaymentNotice({ id, kind: 'error', message: err.message }); }
    finally { setActivePayment(null); }
  }
  return <section className="history"><h2>Мои покупки и записи</h2>
    {loading ? <p role="status">Загружаем историю…</p> : <>{error && <Failure error={error} retry={() => setRetry(value => value + 1)} />}
      <h3 className="history-subtitle">Заказы игрушек</h3>
      {orders.length ? <div className="appointments">{orders.map(order => <article className="panel appointment" key={order.id}>
        <div className="appointment-heading"><h4>Заказ №{order.id}</h4><span className="status">Оплачен</span></div><p className="muted">{formatDate(order.createdAt)}</p>
        <ul>{order.items.map((item, index) => <li key={index}>{item.name} × {item.quantity} · {formatPrice(item.price * item.quantity)}</li>)}</ul><p><strong>Итого: {formatPrice(order.total)}</strong></p><p className="muted">Оплачено с баланса. Платёж №{order.payment.id}.</p>
      </article>)}</div> : !error && <div className="panel"><p>У вас пока нет покупок игрушек.</p><Link className="text-link" to="/">Выбрать игрушку →</Link></div>}
      <h3 className="history-subtitle">Записи на услуги</h3>
      {items.length ? <div className="appointments">{items.map(item => <article className="panel appointment" key={item.id}>
        <div className="appointment-heading"><h4>Запись №{item.id}</h4><span className="status">{item.status === 'CONFIRMED' ? 'Подтверждена' : 'Ожидает оплаты'}</span></div>
        <p className="muted">{formatDate(item.scheduledAt)}</p><ul>{item.items.map((service, index) => <li key={index}>{service.name} · {service.durationMinutes} мин. × {service.quantity} · {formatPrice(service.price * service.quantity)}</li>)}</ul>
        <p><strong>Итого: {formatPrice(item.total)}</strong></p>
        {item.payment.status === 'SUCCEEDED' && paymentNotice?.id !== item.id ? <p className="muted">Оплачено с баланса. Платёж №{item.payment.id}.</p> :
          <div className="payment-action"><button disabled={paying || item.payment.status === 'SUCCEEDED'} onClick={() => pay(item.id)}>{item.payment.status === 'SUCCEEDED' ? 'Оплачено' : activePayment === item.id ? 'Оплачиваем…' : 'Оплатить'}</button><PaymentNotice notice={paymentNotice?.id === item.id ? paymentNotice : null} /></div>}
      </article>)}</div> : !error && <div className="panel"><p>У вас пока нет записей.</p><Link className="text-link" to="/">Выбрать услугу →</Link></div>}</>}
  </section>;
}
function Dashboard() {
  const { user, logout } = useAuth();
  const { count, total, cartLoading, cartError } = useStore();
  const [error, setError] = useState('');
  const [pending, setPending] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();
  return <><div className="page-heading"><h1>Личный кабинет</h1></div>
    {location.state?.booked && <p className="notice" role="status">Запись создана. Её статус и состав показаны ниже.</p>}
    <div className="dashboard-grid"><section className="panel"><h2>{user.nickname}</h2><p className="muted profile-email">{user.email}</p><p className="account-balance">Баланс: <strong>{formatPrice(user.balance)}</strong></p>
      <button className="secondary" disabled={pending} onClick={async () => {
        setPending(true); setError('');
        try { await logout(); navigate('/login', { replace: true }); }
        catch (err) { setError(err.message); } finally { setPending(false); }
      }}>{pending ? 'Выходим…' : 'Выйти из аккаунта'}</button>{error && <p className="error" role="alert">{error}</p>}</section>
      <section className="panel"><h2>Ваша корзина</h2><p className="muted">{cartLoading ? 'Загружаем…' : cartError || `В корзине: ${count} · ${formatPrice(total)}`}</p><Link className="button" to="/cart">Посмотреть корзину →</Link></section></div>
    <History /></>;
}
export default function App() {
  const { count, theme, toggleTheme } = useStore();
  const { user } = useAuth();
  const { soundError, retrySound } = usePayment();
  return <div className="site"><a className="skip-link" href="#main">К содержимому</a><header className="site-header"><div className="header-inner">
    <Link className="brand" to="/" aria-label="Neko Plush — главная">Neko <span>Plush</span><i /></Link>
    <nav aria-label="Основная навигация"><NavLink to="/" end>Каталог</NavLink><NavLink to="/cart">Корзина <span className="cart-count">{count}</span></NavLink><NavLink to={user ? '/dashboard' : '/login'}>{user ? 'Личный кабинет' : 'Войти'}</NavLink></nav>
    <button className="theme-toggle" onClick={toggleTheme} aria-label={theme === 'light' ? 'Включить тёмную тему' : 'Включить светлую тему'}><span aria-hidden="true">{theme === 'light' ? '☾' : '☀'}</span> {theme === 'light' ? 'Тёмная тема' : 'Светлая тема'}</button>
    </div></header><main className="store" id="main">{soundError && <div className="notice"><span role="status">Не удалось воспроизвести звук.</span><button className="text-button" onClick={retrySound}>Повторить звук</button></div>}<Routes><Route path="/" element={<Catalog />} /><Route path="/cart" element={<Protected><Cart /></Protected>} /><Route path="/login" element={<Login />} /><Route path="/dashboard" element={<Protected><Dashboard /></Protected>} />
      <Route path="*" element={<div className="panel empty-state"><h1>Страница не найдена</h1><Link className="button" to="/">В каталог</Link></div>} /></Routes></main>
    <footer className="site-footer"><div className="footer-identity"><Link className="brand footer-brand" to="/">Neko <span>Plush</span><i /></Link><span className="footer-copyright">© {new Date().getFullYear()} Neko Plush</span></div><p className="footer-tagline">Немного мягкости в каждый день</p></footer>
  </div>;
}
