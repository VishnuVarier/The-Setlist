import { createApp } from './app.js';
import { connectToDatabase } from './config/db.js';
import { env } from './config/env.js';
import { createServer } from 'node:http';
import { createSocketServer } from './sockets/index.js';

// Connect to MongoDB and start accepting HTTP requests.
async function startServer() {
  await connectToDatabase();
  const httpServer = createServer(createApp());
  createSocketServer(httpServer);
  httpServer.listen(env.PORT, () => console.log(`The-Setlist server listening on port ${env.PORT}`));
}

startServer().catch((error: unknown) => {
  console.error('The-Setlist server failed to start:', error instanceof Error ? error.message : 'unknown error');
  process.exitCode = 1;
});
