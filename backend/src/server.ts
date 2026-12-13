import { createApp } from './app';
import { env } from './config/env';
import { closeDatabase, initDatabase } from './db/database';

/**
 * Application entry point: initializes the Turso (or local SQLite) database
 * and starts the HTTP server with graceful shutdown hooks.
 */
async function startServer(): Promise<void> {
  await initDatabase();

  const app = createApp();
  const server = app.listen(env.port, () => {
    console.log(`EventHub API running at http://localhost:${env.port}`);
    console.log(
      process.env.TURSO_DATABASE_URL
        ? `Database: Turso Cloud (${process.env.TURSO_DATABASE_URL})`
        : `SQLite database: ${env.dbPath}`
    );
  });

  const shutdown = (signal: string) => {
    console.log(`\nReceived ${signal}. Shutting down gracefully...`);
    server.close(() => {
      closeDatabase();
      process.exit(0);
    });
  };

  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});