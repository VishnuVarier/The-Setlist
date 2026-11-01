import express, { type Express } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { env } from './config/env.js';
import { apiRoutes } from './routes/index.js';
import { AppError, errorHandler } from './middleware/errorHandler.js';

// Built Angular files: server/dist/app.js (or server/src/app.ts in dev) -> client/dist/client/browser.
const clientDir = fileURLToPath(new URL('../../client/dist/client/browser', import.meta.url));

// Serve the built Angular client and send index.html for Angular routes (only if the build exists).
function serveClient(app: Express) {
  if (!existsSync(clientDir)) {
    return;
  }
  app.use(
    express.static(clientDir, {
      index: false,
      setHeaders: (response, filePath) => {
        if (filePath.endsWith('index.html')) {
          response.setHeader('Cache-Control', 'no-cache');
        } else {
          // Angular puts a hash in asset file names, so they can be cached for a year.
          response.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
        }
      },
    }),
  );
  app.use((request, response, next) => {
    const isApi = request.path.startsWith('/api') || request.path.startsWith('/socket.io');
    if (request.method !== 'GET' || isApi || request.path === '/health') {
      next();
      return;
    }
    response.setHeader('Cache-Control', 'no-cache');
    response.sendFile('index.html', { root: clientDir });
  });
}

// Build the Express application and register its middleware and routes.
export function createApp() {
  const app = express();
  // API responses must always reach Angular with their JSON body instead of becoming browser 304 responses.
  app.set('etag', false);
  // Render sits in front of the app as one proxy, so trust it for the real client IP.
  app.set('trust proxy', 1);
  // Helmet adds safe HTTP headers. The strict Content-Security-Policy is off for now.
  app.use(helmet({ contentSecurityPolicy: false }));
  app.use(cors({ origin: env.CLIENT_ORIGIN }));
  app.use(express.json({ limit: '100kb' }));
  app.get('/health', (_request, response) => response.json({ ok: true }));
  app.use('/api', (_request, response, next) => {
    response.setHeader('Cache-Control', 'no-store');
    next();
  });
  app.use('/api', apiRoutes);
  // Unknown /api routes get a JSON 404 instead of falling through to the Angular page.
  app.use('/api', () => {
    throw new AppError(404, 'Route not found');
  });
  serveClient(app);
  app.use(errorHandler);
  return app;
}
