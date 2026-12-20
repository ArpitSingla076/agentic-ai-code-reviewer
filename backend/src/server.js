import app from './app.js';
import { connectDatabase, disconnectDatabase } from './config/database.js';
import { env } from './config/env.js';

let server;

const start = async () => {
  await connectDatabase();

  server = app.listen(env.port, () => {
    console.log(
      `[SERVER] Agentic AI Code Reviewer API listening on http://localhost:${env.port} (${env.nodeEnv})`
    );
  });
};

const shutdown = async (signal) => {
  console.log(`[SERVER] Received ${signal}. Shutting down cleanly...`);
  if (server) {
    server.close(async () => {
      await disconnectDatabase();
      console.log('[SERVER] HTTP server closed cleanly.');
      process.exit(0);
    });
  } else {
    await disconnectDatabase();
    process.exit(0);
  }
};

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));

start();
