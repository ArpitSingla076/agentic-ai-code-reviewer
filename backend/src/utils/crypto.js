import crypto from 'node:crypto';
import { env } from '../config/env.js';
import { AppError } from './AppError.js';

const ALGORITHM = 'aes-256-gcm';
const IV_LENGTH = 12; // Recommended length for GCM
const KEY_HEX_LENGTH = 64; // 32 bytes

const getEncryptionKey = () => {
  const hexKey = env.tokenEncryptionKey;
  if (!hexKey || !/^[0-9a-fA-F]{64}$/.test(hexKey)) {
    throw new AppError(
      `TOKEN_ENCRYPTION_KEY must be a ${KEY_HEX_LENGTH}-character hex string in backend/.env to store GitHub tokens securely.`,
      503,
      'ENCRYPTION_KEY_UNCONFIGURED'
    );
  }
  return Buffer.from(hexKey, 'hex');
};

export const isEncryptionConfigured = () =>
  Boolean(env.tokenEncryptionKey && /^[0-9a-fA-F]{64}$/.test(env.tokenEncryptionKey));

export const encryptSecret = (plaintext) => {
  const key = getEncryptionKey();
  const iv = crypto.randomBytes(IV_LENGTH);
  const cipher = crypto.createCipheriv(ALGORITHM, key, iv);

  const encrypted = Buffer.concat([
    cipher.update(plaintext, 'utf8'),
    cipher.final(),
  ]);
  const authTag = cipher.getAuthTag();

  // Format: ivHex:authTagHex:cipherHex
  return `${iv.toString('hex')}:${authTag.toString('hex')}:${encrypted.toString('hex')}`;
};

export const decryptSecret = (encoded) => {
  if (!encoded || typeof encoded !== 'string') {
    throw new AppError('Stored GitHub token is missing or corrupted.', 401, 'GITHUB_TOKEN_INVALID');
  }

  const parts = encoded.split(':');
  if (parts.length !== 3) {
    throw new AppError('Stored GitHub token format is invalid.', 401, 'GITHUB_TOKEN_INVALID');
  }

  const [ivHex, tagHex, cipherHex] = parts;
  const key = getEncryptionKey();
  const decipher = crypto.createDecipheriv(
    ALGORITHM,
    key,
    Buffer.from(ivHex, 'hex')
  );
  decipher.setAuthTag(Buffer.from(tagHex, 'hex'));

  const decrypted = Buffer.concat([
    decipher.update(Buffer.from(cipherHex, 'hex')),
    decipher.final(),
  ]);

  return decrypted.toString('utf8');
};
