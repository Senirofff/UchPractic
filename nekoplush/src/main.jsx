import React from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import './styles.css';
import { BrowserRouter } from 'react-router-dom';
import { StoreProvider } from './context/StoreContext';
import { AuthProvider } from './context/AuthContext';
import { PaymentProvider } from './context/PaymentContext';

createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <BrowserRouter><AuthProvider><PaymentProvider><StoreProvider><App /></StoreProvider></PaymentProvider></AuthProvider></BrowserRouter>
  </React.StrictMode>,
);
