import React from 'react';

export default function ProductImage({ product }) {
  if (product.type !== 'PRODUCT') return null;
  return <div className={`product-image${product.letterboxed ? ' product-image--letterboxed' : ''}`}>
    <img src={product.image} alt={`Плюшевая игрушка «${product.name}»`} loading="lazy" />
  </div>;
}
