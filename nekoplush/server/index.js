import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createAuthRouter } from './auth.js';

const root = fileURLToPath(new URL('../', import.meta.url));
const app = express();
const development = process.argv.includes('--dev');
app.disable('x-powered-by');
app.use((req, res, next) => {
  res.set({ 'X-Content-Type-Options': 'nosniff', 'X-Frame-Options': 'DENY', 'Referrer-Policy': 'same-origin' });
  next();
});
app.use('/api/auth', createAuthRouter(process.env.DATA_DIR || path.join(root, 'data')));
app.use('/api', (req, res) => res.status(404).json({ error: 'Маршрут не найден.' }));
if (development) {
  const { createServer } = await import('vite');
  const vite = await createServer({ root, server: { middlewareMode: true }, appType: 'spa' });
  app.use(vite.middlewares);
} else {
  app.use(express.static(path.join(root, 'dist')));
  app.get('/{*path}', (req, res) => res.sendFile(path.join(root, 'dist/index.html')));
}
const port = Number(process.env.PORT || (development ? 5173 : 3000));
app.listen(port, process.env.HOST || '127.0.0.1', () => console.log(`Neko Plush: http://localhost:${port}`));
