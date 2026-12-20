import test from 'node:test';
import assert from 'node:assert/strict';
import app from '../src/app.js';
import { errorHandler } from '../src/middleware/errorMiddleware.js';

const withServer = async (fn) => {
  const server = app.listen(0, '127.0.0.1');
  await new Promise((resolve) => server.once('listening', resolve));
  const { port } = server.address();
  try {
    await fn(`http://127.0.0.1:${port}`);
  } finally {
    server.close();
  }
};

test('GET /api/health returns safe status without secrets and includes Helmet headers', async () => {
  await withServer(async (baseUrl) => {
    const res = await fetch(`${baseUrl}/api/health`);
    assert.equal(res.status, 200);
    assert.equal(res.headers.get('x-content-type-options'), 'nosniff');

    const body = await res.json();
    assert.equal(body.success, true);
    assert.equal(body.status, 'ok');
    assert.equal(typeof body.integrations.mongodb, 'boolean');
    assert.equal(JSON.stringify(body).includes('MONGODB_URI'), false);
  });
});

test('Unknown route returns clean 404 JSON without stack trace', async () => {
  await withServer(async (baseUrl) => {
    const res = await fetch(`${baseUrl}/api/nonexistent-route`);
    assert.equal(res.status, 404);
    const body = await res.json();
    assert.equal(body.success, false);
    assert.equal(body.error.code, 'NOT_FOUND');
    assert.equal(body.stack, undefined);
  });
});

test('Protected endpoints reject unauthenticated access cleanly', async () => {
  await withServer(async (baseUrl) => {
    for (const path of [
      '/api/auth/me',
      '/api/github/status',
      '/api/github/repositories',
      '/api/reviews',
      '/api/analytics/overview',
      '/api/evaluation/results',
    ]) {
      const res = await fetch(`${baseUrl}${path}`);
      assert.ok([401, 503].includes(res.status), `Expected 401/503 for ${path}, got ${res.status}`);
    }
  });
});

test('errorHandler maps duplicate key, CastError, and JWT errors to proper 4xx codes', () => {
  const invoke = (err) => {
    let statusCode = null;
    let payload = null;
    const res = {
      status(code) {
        statusCode = code;
        return this;
      },
      json(body) {
        payload = body;
      },
    };
    errorHandler(err, {}, res, () => {});
    return { statusCode, payload };
  };

  const dup = invoke({ code: 11000, keyPattern: { email: 1 } });
  assert.equal(dup.statusCode, 409);
  assert.equal(dup.payload.error.code, 'DUPLICATE_RESOURCE');

  const cast = invoke({ name: 'CastError', path: '_id' });
  assert.equal(cast.statusCode, 400);
  assert.equal(cast.payload.error.code, 'INVALID_ID');

  const jwtErr = invoke({ name: 'JsonWebTokenError' });
  assert.equal(jwtErr.statusCode, 401);
  assert.equal(jwtErr.payload.error.code, 'INVALID_TOKEN');

  const expired = invoke({ name: 'TokenExpiredError' });
  assert.equal(expired.statusCode, 401);
  assert.equal(expired.payload.error.code, 'TOKEN_EXPIRED');
});
