import React from 'react';
import { useStore } from '../context/StoreContext';
import { formatPrice } from '../data/products';
import { useAuth } from '../context/AuthContext';
import { useNavigate } from 'react-router-dom';
import ProductImage from './ProductImage';

export default function ProductCard({ product, onAdded }) {
  const { items, addToCart } = useStore();
  const { user, loading, error } = useAuth();
  const navigate = useNavigate();
  const quantity = items.find((item) => item.id === product.id)?.quantity || 0;
  function handleAdd() {
    if (!user || error) {
      navigate('/login', { state: { cartLogin: true } });
      return;
    }
    if (addToCart(product.id)) onAdded(product.name);
  }
  return <article className="product-card">
    <ProductImage product={product} />
    <div className="product-info"><h2>{product.name}</h2><p className="price">{formatPrice(product.price)}</p>
      <button disabled={loading || quantity >= 99} onClick={handleAdd}
        aria-label={`Добавить «${product.name}» в корзину`}>В корзину</button>
      {quantity > 0 && <p className="quantity">В корзине: {quantity}</p>}
    </div></article>;
}
