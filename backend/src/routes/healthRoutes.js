import { Router } from 'express';
import { getDatabaseStatus } from '../config/database.js';
import { env, getIntegrationReadiness } from '../config/env.js';

const router = Router();

router.get('/', (_req, res) => {
  res.status(200).json({
    success: true,
    service: 'agentic-ai-code-reviewer-api',
    status: 'ok',
    environment: env.nodeEnv,
    timestamp: new Date().toISOString(),
    uptimeSeconds: Math.floor(process.uptime()),
    database: getDatabaseStatus(),
    integrations: getIntegrationReadiness(),
  });
});

export default router;
