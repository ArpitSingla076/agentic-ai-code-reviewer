import 'dotenv/config';

const parsePort = (value, fallback) => {
  const parsed = Number.parseInt(value, 10);
  return Number.isNaN(parsed) || parsed <= 0 ? fallback : parsed;
};

const isConfigured = (value, placeholders = []) => {
  if (!value || !value.trim()) return false;
  return !placeholders.some((marker) => value.includes(marker));
};

export const env = {
  port: parsePort(process.env.PORT, 5000),
  nodeEnv: process.env.NODE_ENV || 'development',
  clientUrl: (process.env.CLIENT_URL || 'http://localhost:5173').replace(/\/+$/, ''),
  isProduction: process.env.NODE_ENV === 'production',

  // Database
  mongodbUri: process.env.MONGODB_URI || '',

  // JWT Auth
  jwtSecret: process.env.JWT_SECRET || '',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',

  // GitHub OAuth (Phase 4)
  githubClientId: process.env.GITHUB_CLIENT_ID || '',
  githubClientSecret: process.env.GITHUB_CLIENT_SECRET || '',
  githubCallbackUrl:
    process.env.GITHUB_CALLBACK_URL || 'http://localhost:5000/api/github/callback',
  tokenEncryptionKey: process.env.TOKEN_ENCRYPTION_KEY || '',

  // Google Gemini API (Phase 5)
  geminiApiKey: process.env.GEMINI_API_KEY || '',
  geminiModel: process.env.GEMINI_MODEL || 'gemini-2.5-flash',
};

export const getIntegrationReadiness = () => ({
  mongodb: isConfigured(env.mongodbUri, ['<username>', '<password>', '<cluster>']),
  jwt: isConfigured(env.jwtSecret, ['replace_with_']),
  githubOAuth:
    isConfigured(env.githubClientId, ['your_github_']) &&
    isConfigured(env.githubClientSecret, ['your_github_']),
  gemini: isConfigured(env.geminiApiKey, ['your_gemini_']),
});
