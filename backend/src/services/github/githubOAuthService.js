import crypto from 'node:crypto';
import jwt from 'jsonwebtoken';
import { env, getIntegrationReadiness } from '../../config/env.js';
import { AppError } from '../../utils/AppError.js';
import { isEncryptionConfigured } from '../../utils/crypto.js';

// Minimum practical OAuth scope for listing public/private repos and reading PR diffs.
// The backend strictly performs read-only GET requests and never modifies repositories.
const GITHUB_OAUTH_SCOPE = 'read:user repo';
const STATE_PURPOSE = 'github_oauth_state';

export const isGitHubOAuthReady = () => {
  const readiness = getIntegrationReadiness();
  return readiness.githubOAuth && readiness.jwt && isEncryptionConfigured();
};

export const assertGitHubOAuthConfigured = () => {
  const readiness = getIntegrationReadiness();
  if (!readiness.githubOAuth) {
    throw new AppError(
      'GitHub OAuth is not configured. Add GITHUB_CLIENT_ID and GITHUB_CLIENT_SECRET to backend/.env.',
      503,
      'GITHUB_OAUTH_UNCONFIGURED'
    );
  }
  if (!readiness.jwt) {
    throw new AppError(
      'JWT_SECRET must be configured before starting GitHub OAuth.',
      503,
      'JWT_UNCONFIGURED'
    );
  }
  if (!isEncryptionConfigured()) {
    throw new AppError(
      'TOKEN_ENCRYPTION_KEY must be a 64-character hex string in backend/.env.',
      503,
      'ENCRYPTION_KEY_UNCONFIGURED'
    );
  }
};

export const createOAuthState = (userId) => {
  assertGitHubOAuthConfigured();
  const nonce = crypto.randomBytes(16).toString('hex');
  return jwt.sign(
    { sub: String(userId), nonce, purpose: STATE_PURPOSE },
    env.jwtSecret,
    { expiresIn: '10m' }
  );
};

export const verifyOAuthState = (state) => {
  if (!state || typeof state !== 'string') {
    throw new AppError('Missing GitHub OAuth state parameter.', 400, 'INVALID_OAUTH_STATE');
  }
  const payload = jwt.verify(state, env.jwtSecret);
  if (payload.purpose !== STATE_PURPOSE || !payload.sub) {
    throw new AppError('Invalid GitHub OAuth state parameter.', 400, 'INVALID_OAUTH_STATE');
  }
  return payload.sub;
};

export const buildGitHubAuthorizeUrl = (state) => {
  assertGitHubOAuthConfigured();
  const params = new URLSearchParams({
    client_id: env.githubClientId,
    redirect_uri: env.githubCallbackUrl,
    scope: GITHUB_OAUTH_SCOPE,
    state,
    allow_signup: 'false',
  });
  return `https://github.com/login/oauth/authorize?${params.toString()}`;
};

export const exchangeCodeForAccessToken = async (code) => {
  assertGitHubOAuthConfigured();

  const response = await fetch('https://github.com/login/oauth/access_token', {
    method: 'POST',
    headers: {
      Accept: 'application/json',
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      client_id: env.githubClientId,
      client_secret: env.githubClientSecret,
      code,
      redirect_uri: env.githubCallbackUrl,
    }),
    signal: AbortSignal.timeout(12000),
  });

  if (!response.ok) {
    throw new AppError(
      'Failed to exchange authorization code with GitHub.',
      502,
      'GITHUB_TOKEN_EXCHANGE_FAILED'
    );
  }

  const data = await response.json();
  if (data.error || !data.access_token) {
    throw new AppError(
      data.error_description || 'GitHub did not return an access token.',
      400,
      'GITHUB_TOKEN_EXCHANGE_FAILED'
    );
  }

  return data.access_token;
};

export const revokeGitHubToken = async (accessToken) => {
  if (!accessToken || !getIntegrationReadiness().githubOAuth) return false;

  const credentials = Buffer.from(
    `${env.githubClientId}:${env.githubClientSecret}`
  ).toString('base64');

  try {
    const response = await fetch(
      `https://api.github.com/applications/${env.githubClientId}/grant`,
      {
        method: 'DELETE',
        headers: {
          Accept: 'application/vnd.github+json',
          Authorization: `Basic ${credentials}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ access_token: accessToken }),
        signal: AbortSignal.timeout(8000),
      }
    );
    return response.ok || response.status === 404;
  } catch (error) {
    console.warn('[GITHUB] Best-effort token revocation failed:', error.message);
    return false;
  }
};
