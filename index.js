import { createReadStream, existsSync } from 'node:fs';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { analyzeCustomerMessage } from './lib/customer-service-agent.mjs';
import { getBearerToken, hashPassword, signJwt, verifyJwt, verifyPassword } from './lib/auth.mjs';
import { repository } from './lib/repositories.mjs';
import { ingestKnowledgeDocument, retrieveKnowledge } from './lib/knowledge-base.mjs';
import { decidePlatformDelivery, normalizeInboundPayload } from './lib/platform-adapters.mjs';

const root = fileURLToPath(new URL('.', import.meta.url));
const staticRoot = join(root, 'static');
const mime = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.md': 'text/markdown; charset=utf-8',
  '.png': 'image/png',
  '.txt': 'text/plain; charset=utf-8'
};

export default async function handler(req, res) {
  const url = new URL(req.url || '/', `https://${req.headers.host || 'localhost'}`);

  try {
    if (url.pathname.startsWith('/api/')) {
      const result = await handleApi(req, url);
      return sendJson(res, result.status || 200, result.body);
    }

    const pathname = decodeURIComponent(url.pathname === '/' ? '/index.html' : url.pathname);
    const filePath = normalize(join(staticRoot, pathname));
    if (!filePath.startsWith(staticRoot) || !existsSync(filePath)) return sendText(res, 404, 'Not found');

    res.writeHead(200, { 'Content-Type': mime[extname(filePath)] || 'application/octet-stream' });
    createReadStream(filePath).pipe(res);
  } catch (error) {
    const status = error.status || (error.code === 'DATABASE_URL_MISSING' ? 503 : 500);
    return sendJson(res, status, { ok: false, code: error.code || 'SERVER_ERROR', message: error.message || '服务异常' });
  }
}

async function handleApi(req, url) {
  const method = req.method || 'GET';
  const path = url.pathname;

  if (path === '/api/auth/register' && method === 'POST') return register(req);
  if (path === '/api/auth/login' && method === 'POST') return login(req);

  if (path === '/api/customer-service-agent' && method === 'POST') {
    const user = tryGetUser(req);
    const body = await readJson(req);
    if (!user) {
      const result = await analyzeCustomerMessage(body);
      return { status: result.ok ? 200 : 500, body: result };
    }
    return runAgentForUser(user, body);
  }

  const user = requireUser(req);

  if (path === '/api/me' && method === 'GET') return { body: { ok: true, user } };
  if (path === '/api/agent-config' && method === 'GET') return { body: { ok: true, config: await repository.getOrCreateDefaultAgentConfig(user.id) } };
  if (path === '/api/agent-config' && method === 'PUT') {
    const body = await readJson(req);
    return { body: { ok: true, config: await repository.saveAgentConfig(user.id, body) } };
  }
  if (path === '/api/tone-templates' && method === 'GET') return { body: { ok: true, tones: await repository.listToneTemplates(user.id) } };
  if (path === '/api/tone-templates' && method === 'POST') {
    const body = await readJson(req);
    return { body: { ok: true, tone: await repository.createToneTemplate(user.id, body) } };
  }
  if (path.startsWith('/api/tone-templates/') && method === 'PUT') {
    const body = await readJson(req);
    const tone = await repository.updateToneTemplate(user.id, path.split('/').pop(), body);
    return { status: tone ? 200 : 404, body: tone ? { ok: true, tone } : { ok: false, code: 'NOT_FOUND' } };
  }
  if (path.startsWith('/api/tone-templates/') && method === 'DELETE') {
    return { body: { ok: await repository.removeToneTemplate(user.id, path.split('/').pop()) } };
  }
  if (path === '/api/platform-configs' && method === 'GET') return { body: { ok: true, platforms: await repository.listPlatformConfigs(user.id) } };
  if (path.startsWith('/api/platform-configs/') && method === 'PUT') {
    const body = await readJson(req);
    const platform = path.split('/').pop();
    return { body: { ok: true, platform: await repository.upsertPlatformConfig(user.id, platform, body) } };
  }
  if (path === '/api/conversations' && method === 'GET') return { body: { ok: true, conversations: await repository.listConversations(user.id) } };
  if (path === '/api/knowledge-documents' && method === 'GET') return { body: { ok: true, documents: await repository.listKnowledgeDocuments(user.id) } };
  if (path === '/api/knowledge-documents' && method === 'POST') {
    const body = await readJson(req);
    const result = await ingestKnowledgeDocument(user.id, body);
    return { body: result };
  }
  if (path.startsWith('/api/knowledge-documents/') && method === 'DELETE') {
    return { body: { ok: await repository.removeKnowledgeDocument(user.id, path.split('/').pop()) } };
  }
  if (path === '/api/platforms/inbound' && method === 'POST') {
    const body = normalizeInboundPayload(await readJson(req));
    return handlePlatformInbound(user, body);
  }

  return { status: 404, body: { ok: false, code: 'NOT_FOUND' } };
}

async function register(req) {
  const body = await readJson(req);
  if (!body.email || !body.password) return { status: 400, body: { ok: false, code: 'EMAIL_PASSWORD_REQUIRED' } };
  const passwordHash = await hashPassword(body.password);
  const created = await repository.createUser({ name: body.name || body.email, email: body.email, phone: body.phone || null, passwordHash });
  await repository.getOrCreateDefaultAgentConfig(created.id);
  await seedDefaultPlatforms(created.id);
  const token = signJwt({ sub: created.id, email: created.email });
  return { body: { ok: true, token, user: publicUser(created) } };
}

async function login(req) {
  const body = await readJson(req);
  const user = body.email ? await repository.findUserByEmail(body.email) : null;
  if (!user || !(await verifyPassword(body.password || '', user.password_hash))) {
    return { status: 401, body: { ok: false, code: 'INVALID_CREDENTIALS', message: '账号或密码错误' } };
  }
  const token = signJwt({ sub: user.id, email: user.email });
  return { body: { ok: true, token, user: publicUser(user) } };
}

async function runAgentForUser(user, body) {
  const config = await repository.getOrCreateDefaultAgentConfig(user.id);
  const tones = await repository.listToneTemplates(user.id);
  const selectedTone = tones.find((tone) => tone.id === config.default_tone_id) || tones.find((tone) => tone.is_preset) || null;
  const knowledgeSnippets = await retrieveKnowledge(user.id, body.message || body.customerMessage || '');
  const result = await analyzeCustomerMessage({
    ...body,
    agentConfig: config,
    store: body.store || config.knowledgeBase?.store || {},
    products: body.products || config.knowledgeBase?.products || [],
    rules: body.rules || config.replyRules || {},
    tonePrompt: body.tonePrompt || selectedTone?.prompt || '',
    knowledgeSnippets
  });
  if (result.ok) {
    await repository.createConversationLog(user.id, {
      platform: body.platform || 'manual',
      customerMessage: body.message || '',
      result: result.result,
      status: 'draft',
      rawPayload: body
    });
  }
  return { status: result.ok ? 200 : 500, body: result };
}

async function handlePlatformInbound(user, inbound) {
  const config = await repository.getPlatformConfig(user.id, inbound.platform) || await repository.upsertPlatformConfig(user.id, inbound.platform, { enabled: false });
  const agentResult = await runAgentForUser(user, { platform: inbound.platform, message: inbound.message });
  const modelResult = agentResult.body.result || { risk: '中风险', reply: '', intent: '', action: '', missing: [], handoff: '' };
  const decision = decidePlatformDelivery(config, modelResult);
  const log = await repository.createConversationLog(user.id, {
    platform: inbound.platform,
    externalMessageId: inbound.externalMessageId,
    customerName: inbound.customerName,
    customerMessage: inbound.message,
    result: modelResult,
    status: decision.status,
    rawPayload: { inbound, decision }
  });
  return { body: { ok: true, delivery: decision, result: modelResult, conversation: log } };
}

async function seedDefaultPlatforms(userId) {
  await repository.upsertPlatformConfig(userId, 'xiaohongshu', { enabled: false, autoReply: false, requireConfirmation: true, workHours: { enabled: false } });
  await repository.upsertPlatformConfig(userId, 'douyin', { enabled: false, autoReply: false, requireConfirmation: true, workHours: { enabled: false } });
}

function requireUser(req) {
  const user = tryGetUser(req);
  if (!user) {
    const error = new Error('登录已失效，请重新登录');
    error.status = 401;
    error.code = 'UNAUTHORIZED';
    throw error;
  }
  return user;
}

function tryGetUser(req) {
  const token = getBearerToken(req);
  if (!token) return null;
  const payload = verifyJwt(token);
  return { id: payload.sub, email: payload.email };
}

function publicUser(user) {
  return { id: user.id, name: user.name, email: user.email, phone: user.phone || null };
}

async function readJson(req) {
  if (Buffer.isBuffer(req.body)) return JSON.parse(req.body.toString('utf8') || '{}');
  if (typeof req.body === 'string') return JSON.parse(req.body || '{}');
  if (req.body && typeof req.body === 'object') {
    if (req.body.type === 'Buffer' && Array.isArray(req.body.data)) return JSON.parse(Buffer.from(req.body.data).toString('utf8') || '{}');
    const keys = Object.keys(req.body);
    if (keys.length && keys.every((key) => /^\d+$/.test(key))) {
      const bytes = keys.sort((a, b) => Number(a) - Number(b)).map((key) => req.body[key]);
      return JSON.parse(Buffer.from(bytes).toString('utf8') || '{}');
    }
    return req.body;
  }
  const chunks = [];
  for await (const chunk of req) chunks.push(chunk);
  if (!chunks.length) return {};
  try { return JSON.parse(Buffer.concat(chunks).toString('utf8')); }
  catch { return {}; }
}

function sendJson(res, status, data) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify(data));
}

function sendText(res, status, text) {
  res.writeHead(status, { 'Content-Type': 'text/plain; charset=utf-8' });
  res.end(text);
}
