import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useStore } from '../context/StoreContext';
import { useAuth } from '../context/AuthContext';
import { formatPrice } from '../api/client';
import ProductImage from './ProductImage';
export default function ProductCard({ product, type = 'SERVICE', onAdded }) {
  const { items, addToCart, busy, cartLoading, cartError } = useStore();
  const { user, loading, error } = useAuth();
  const [failure, setFailure] = useState('');
  const navigate = useNavigate();
  const quantity = items.find(item => item.type === type && (type === 'PRODUCT' ? item.productId : item.serviceId) === product.id)?.quantity || 0;
  async function handleAdd() {
    if (!user || error) { navigate('/login', { state: { cartLogin: true } }); return; }
    setFailure('');
    try { await addToCart(product.id, type); onAdded(product.name); } catch (err) { setFailure(err.message); }
  }
  return <article className={`product-card${type === 'PRODUCT' ? ' toy-card' : ''}`}><ProductImage product={{ ...product, type }} />
    <div className="product-info"><h3>{product.name}</h3>{type === 'SERVICE' && <p className="service-description">{product.description}</p>}
      {type === 'SERVICE' && <p className="service-duration">Длительность: {product.durationMinutes} мин.</p>}<p className="price">{formatPrice(product.price)}</p>
      <button disabled={loading || busy || cartLoading || !!cartError || quantity >= 99} onClick={handleAdd} aria-label={`Добавить «${product.name}» в корзину`}>В корзину</button>
      {quantity > 0 && <p className="quantity">В корзине: {quantity}</p>}{failure && <p className="card-error" role="alert">{failure}</p>}
    </div></article>;
}
