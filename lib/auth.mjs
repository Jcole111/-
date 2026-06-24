import { createHmac, randomBytes, scrypt as scryptCallback, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';

const scrypt = promisify(scryptCallback);
const DEFAULT_EXPIRES = 60 * 60 * 24 * 7;

export async function hashPassword(password) {
  const salt = randomBytes(16).toString('hex');
  const derived = await scrypt(String(password), salt, 64);
  return `scrypt$${salt}$${Buffer.from(derived).toString('hex')}`;
}

export async function verifyPassword(password, storedHash) {
  const [scheme, salt, hash] = String(storedHash || '').split('$');
  if (scheme !== 'scrypt' || !salt || !hash) return false;
  const derived = await scrypt(String(password), salt, 64);
  const expected = Buffer.from(hash, 'hex');
  const actual = Buffer.from(derived);
  return expected.length === actual.length && timingSafeEqual(expected, actual);
}

export function signJwt(payload, options = {}) {
  const secret = options.secret || process.env.JWT_SECRET;
  if (!secret) throw new Error('JWT_SECRET is required');
  const now = Math.floor(Date.now() / 1000);
  const body = { ...payload, iat: now, exp: now + (options.expiresInSeconds ?? DEFAULT_EXPIRES) };
  const encodedHeader = base64Url(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const encodedPayload = base64Url(JSON.stringify(body));
  const signature = sign(`${encodedHeader}.${encodedPayload}`, secret);
  return `${encodedHeader}.${encodedPayload}.${signature}`;
}

export function verifyJwt(token, options = {}) {
  const secret = options.secret || process.env.JWT_SECRET;
  if (!secret) throw new Error('JWT_SECRET is required');
  const parts = String(token || '').split('.');
  if (parts.length !== 3) throw new Error('Invalid token');
  const [header, payload, signature] = parts;
  const expected = sign(`${header}.${payload}`, secret);
  if (!safeStringEqual(signature, expected)) throw new Error('Invalid token signature');
  let value;
  try {
    value = JSON.parse(Buffer.from(payload.replace(/-/g, '+').replace(/_/g, '/'), 'base64url').toString('utf8'));
  } catch {
    throw new Error('Invalid token payload');
  }
  if (!value.exp || value.exp < Math.floor(Date.now() / 1000)) throw new Error('Token expired');
  return value;
}

export function getBearerToken(req) {
  const header = req?.headers?.authorization || req?.headers?.Authorization || '';
  const match = String(header).match(/^Bearer\s+(.+)$/i);
  return match ? match[1] : '';
}

function sign(value, secret) {
  return createHmac('sha256', secret).update(value).digest('base64url');
}

function base64Url(value) {
  return Buffer.from(value).toString('base64url');
}

function safeStringEqual(left, right) {
  const a = Buffer.from(String(left));
  const b = Buffer.from(String(right));
  return a.length === b.length && timingSafeEqual(a, b);
}
