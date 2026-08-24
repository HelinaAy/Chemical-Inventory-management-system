import express from 'express';
import path from 'path';
import { createServer as createViteServer } from 'vite';

import { testConnection, initializeDatabase } from './server/config/db.ts';
import authRoutes from './server/routes/authRoutes.ts';
import userRoutes from './server/routes/userRoutes.ts';
import chemicalRoutes from './server/routes/chemicalRoutes.ts';
import libraryRoutes from './server/routes/libraryRoutes.ts';
import requestRoutes from './server/routes/requestRoutes.ts';
import notificationRoutes from './server/routes/notificationRoutes.ts';
import templateRoutes from './server/routes/templateRoutes.ts';

async function startServer() {
  await testConnection();
  await initializeDatabase();

  const app = express();
  const PORT = 3000;

  app.use(express.json({ limit: '10mb' }));
  app.use(express.urlencoded({ extended: true, limit: '10mb' }));

  // API Routes
  app.use('/api/auth', authRoutes);
  app.use('/api/users', userRoutes);
  app.use('/api/library', libraryRoutes);
  app.use('/api/chemicals', chemicalRoutes);
  app.use('/api/requests', requestRoutes);
  app.use('/api/notifications', notificationRoutes);
  app.use('/api/templates', templateRoutes);

  // Healthcheck endpoint
  app.get('/api/health', (req, res) => {
    res.json({ status: 'ok', system: 'CIMS Government Laboratory Backend', timestamp: new Date() });
  });

  // Serve static public assets like logo.svg
  app.use(express.static(path.join(process.cwd(), 'public')));

  // Vite development middleware vs Production static serving
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`[CIMS] Backend Server running on http://localhost:${PORT}`);
  });
}

startServer().catch(err => {
  console.error('[CIMS] Server failed to start:', err);
});
