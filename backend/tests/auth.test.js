import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { env } from '../src/config/env.js';
import { encryptSecret, decryptSecret } from '../src/utils/crypto.js';
import { signAuthToken, verifyAuthToken } from '../src/utils/jwt.js';
import { loginSchema, registerSchema } from '../src/validators/authValidators.js';

test('authValidators accepts valid registration and lowercases email', () => {
  const result = registerSchema.safeParse({
    body: { name: 'Dev User', email: 'Dev@Example.COM', password: 'StrongPassword1!' },
  });
  assert.equal(result.success, true);
  assert.equal(result.data.body.email, 'dev@example.com');
});

test('authValidators rejects short password and invalid email', () => {
  const result = registerSchema.safeParse({
    body: { name: 'A', email: 'not-an-email', password: '123' },
  });
  assert.equal(result.success, false);
  assert.ok(result.error.issues.length >= 2);
});

test('loginSchema rejects missing password', () => {
  const result = loginSchema.safeParse({
    body: { email: 'dev@example.com', password: '' },
  });
  assert.equal(result.success, false);
});

test('JWT signs and verifies user subject, rejects tampering', () => {
  const prevSecret = env.jwtSecret;
  env.jwtSecret = crypto.randomBytes(32).toString('hex');
  try {
    const token = signAuthToken('507f1f77bcf86cd799439011');
    const payload = verifyAuthToken(token);
    assert.equal(payload.sub, '507f1f77bcf86cd799439011');

    assert.throws(() => verifyAuthToken(`${token}tampered`));
  } finally {
    env.jwtSecret = prevSecret;
  }
});

test('AES-256-GCM encrypts/decrypts round-trip and rejects corrupted ciphertext', () => {
  const prevKey = env.tokenEncryptionKey;
  env.tokenEncryptionKey = crypto.randomBytes(32).toString('hex');
  try {
    const secret = 'gho_example_secret_token_value';
    const encoded = encryptSecret(secret);
    assert.notEqual(encoded, secret);
    assert.equal(encoded.split(':').length, 3);
    assert.equal(decryptSecret(encoded), secret);

    assert.throws(() => decryptSecret('invalid:format'));
    const parts = encoded.split(':');
    const tampered = `${parts[0]}:${parts[1]}:${'00'.repeat(parts[2].length / 2)}`;
    assert.throws(() => decryptSecret(tampered));
  } finally {
    env.tokenEncryptionKey = prevKey;
  }
});
