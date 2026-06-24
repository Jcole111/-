import { analyzeCustomerMessage } from '../lib/customer-service-agent.mjs';

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') {
    res.status(204).end();
    return;
  }

  if (req.method !== 'POST') {
    res.status(405).json({ ok: false, code: 'METHOD_NOT_ALLOWED', message: 'Only POST is supported.' });
    return;
  }

  const body = await readRequestBody(req);
  const result = await analyzeCustomerMessage(body);
  res.status(result.ok ? 200 : 500).json(result);
}

async function readRequestBody(req) {
  const parsed = parseBodyValue(req.body);
  if (Object.keys(parsed).length) return parsed;

  const chunks = [];
  for await (const chunk of req) chunks.push(chunk);
  if (!chunks.length) return {};
  return parseJson(Buffer.concat(chunks).toString('utf8'));
}

function parseBodyValue(body) {
  if (!body) return {};
  if (Buffer.isBuffer(body)) return parseJson(body.toString('utf8'));
  if (typeof body === 'string') return parseJson(body);
  if (typeof body === 'object') {
    if (typeof body.message === 'string') return body;
    if (body.type === 'Buffer' && Array.isArray(body.data)) return parseJson(Buffer.from(body.data).toString('utf8'));
    const keys = Object.keys(body);
    if (keys.length && keys.every((key) => /^\d+$/.test(key))) {
      const bytes = keys.sort((a, b) => Number(a) - Number(b)).map((key) => body[key]);
      return parseJson(Buffer.from(bytes).toString('utf8'));
    }
  }
  return {};
}

function parseJson(text) {
  try { return JSON.parse(text || '{}'); }
  catch { return {}; }
}
