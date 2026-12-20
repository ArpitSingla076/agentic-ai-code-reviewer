import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { env } from '../src/config/env.js';
import {
  buildGitHubAuthorizeUrl,
  createOAuthState,
  verifyOAuthState,
} from '../src/services/github/githubOAuthService.js';
import { splitFullName } from '../src/services/github/githubService.js';

test('splitFullName parses valid owner/repo and rejects malformed input', () => {
  assert.deepEqual(splitFullName('octocat/hello-world'), {
    owner: 'octocat',
    repo: 'hello-world',
  });
  assert.throws(() => splitFullName('only-owner'));
  assert.throws(() => splitFullName(''));
});

test('GitHub OAuth state signs/verifies CSRF state and rejects missing/tampered state', () => {
  const prevJwt = env.jwtSecret;
  const prevId = env.githubClientId;
  const prevSecret = env.githubClientSecret;
  const prevKey = env.tokenEncryptionKey;

  env.jwtSecret = crypto.randomBytes(32).toString('hex');
  env.githubClientId = 'test_client_id_12345';
  env.githubClientSecret = 'test_client_secret_12345';
  env.tokenEncryptionKey = crypto.randomBytes(32).toString('hex');

  try {
    const state = createOAuthState('user_abc_123');
    assert.equal(verifyOAuthState(state), 'user_abc_123');
    assert.throws(() => verifyOAuthState(''));
    assert.throws(() => verifyOAuthState(`${state}x`));

    const url = buildGitHubAuthorizeUrl(state);
    assert.ok(url.startsWith('https://github.com/login/oauth/authorize?'));
    assert.ok(url.includes('state='));
    assert.ok(!url.includes(env.githubClientSecret));
  } finally {
    env.jwtSecret = prevJwt;
    env.githubClientId = prevId;
    env.githubClientSecret = prevSecret;
    env.tokenEncryptionKey = prevKey;
  }
});
