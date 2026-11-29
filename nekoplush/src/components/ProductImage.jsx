import React from 'react';

export default function ProductImage({ product }) {
  return <div className={`product-image${product.letterboxed ? ' product-image--letterboxed' : ''}`}>
    <img src={product.image} alt={`Плюшевая игрушка «${product.name}»`} />
  </div>;
}
