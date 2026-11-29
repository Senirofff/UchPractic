import React from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import './styles.css';
import { BrowserRouter } from 'react-router-dom';
import { StoreProvider } from './context/StoreContext';
import { AuthProvider } from './context/AuthContext';

createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <BrowserRouter><AuthProvider><StoreProvider><App /></StoreProvider></AuthProvider></BrowserRouter>
  </React.StrictMode>,
);
