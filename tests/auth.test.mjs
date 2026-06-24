import test from 'node:test';
import assert from 'node:assert/strict';
import { hashPassword, verifyPassword, signJwt, verifyJwt } from '../lib/auth.mjs';

test('hashes and verifies passwords without storing plaintext', async () => {
  const hash = await hashPassword('secret-123');
  assert.notEqual(hash, 'secret-123');
  assert.match(hash, /^scrypt\$/);
  assert.equal(await verifyPassword('secret-123', hash), true);
  assert.equal(await verifyPassword('wrong', hash), false);
});

test('signs and verifies jwt payloads', () => {
  const token = signJwt({ sub: 'user-1', email: 'owner@example.com' }, { secret: 'test-secret', expiresInSeconds: 60 });
  const payload = verifyJwt(token, { secret: 'test-secret' });
  assert.equal(payload.sub, 'user-1');
  assert.equal(payload.email, 'owner@example.com');
});

test('rejects malformed or expired jwt tokens', () => {
  assert.throws(() => verifyJwt('bad-token', { secret: 'test-secret' }), /Invalid token/);
  const expired = signJwt({ sub: 'user-1' }, { secret: 'test-secret', expiresInSeconds: -1 });
  assert.throws(() => verifyJwt(expired, { secret: 'test-secret' }), /expired/);
});
