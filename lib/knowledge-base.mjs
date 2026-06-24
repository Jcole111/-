import { repository as defaultRepo } from './repositories.mjs';

export function chunkText(text, options = {}) {
  const maxLength = options.maxLength || 800;
  const paragraphs = String(text || '')
    .split(/\n{2,}/)
    .map((part) => part.trim())
    .filter(Boolean);
  const chunks = [];
  let index = 0;
  for (const paragraph of paragraphs.length ? paragraphs : [String(text || '').trim()].filter(Boolean)) {
    if (paragraph.length <= maxLength) {
      chunks.push({ index: index++, content: paragraph });
      continue;
    }
    for (let start = 0; start < paragraph.length; start += maxLength) {
      chunks.push({ index: index++, content: paragraph.slice(start, start + maxLength) });
    }
  }
  return chunks;
}

export async function ingestKnowledgeDocument(userId, document, options = {}) {
  const repo = options.repo || defaultRepo;
  const env = options.env || process.env;
  const saved = await repo.createKnowledgeDocument(userId, document);
  const chunks = chunkText(document.content).map((chunk) => ({ ...chunk, metadata: { title: document.title, sourceType: document.sourceType || 'manual' } }));

  if (!hasEmbeddingConfig(env)) {
    await repo.createKnowledgeChunks(userId, saved.id, chunks.map((chunk) => ({ ...chunk, embeddingLiteral: null })));
    return { ok: true, status: 'pending_embedding', document: saved, chunks: chunks.length, warning: 'EMBEDDING_API_URL/EMBEDDING_API_KEY 未配置，已保存文档但暂未生成向量。' };
  }

  const embedded = [];
  for (const chunk of chunks) {
    const vector = await createEmbedding(chunk.content, env, options.fetchImpl || globalThis.fetch);
    embedded.push({ ...chunk, embeddingLiteral: vectorToSql(vector) });
  }
  await repo.createKnowledgeChunks(userId, saved.id, embedded);
  return { ok: true, status: 'embedded', document: saved, chunks: embedded.length };
}

export async function retrieveKnowledge(userId, message, options = {}) {
  const repo = options.repo || defaultRepo;
  const rows = await repo.searchKnowledgeByKeyword(userId, message, options.limit || 5);
  return buildKnowledgeSnippets(rows);
}

export function buildKnowledgeSnippets(rows = []) {
  return rows.map((row) => ({
    title: row.document_title || row.title || row.metadata?.title || '知识片段',
    content: String(row.content || '').slice(0, 1200),
    metadata: row.metadata || {}
  }));
}

function hasEmbeddingConfig(env) {
  return Boolean(env.EMBEDDING_API_URL && env.EMBEDDING_API_KEY && env.EMBEDDING_MODEL);
}

async function createEmbedding(input, env, fetchImpl) {
  if (!fetchImpl) throw new Error('fetch is required for embedding generation');
  const response = await fetchImpl(env.EMBEDDING_API_URL, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${env.EMBEDDING_API_KEY}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({ model: env.EMBEDDING_MODEL, input })
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data?.error?.message || `Embedding API error ${response.status}`);
  const vector = data.data?.[0]?.embedding || data.embedding;
  if (!Array.isArray(vector)) throw new Error('Embedding API did not return a vector');
  return vector;
}

function vectorToSql(vector) {
  return `[${vector.map((value) => Number(value).toFixed(8)).join(',')}]`;
}
