import test from 'node:test';
import assert from 'node:assert/strict';
import { chunkText, buildKnowledgeSnippets, ingestKnowledgeDocument } from '../lib/knowledge-base.mjs';

test('chunkText splits long merchant documents into bounded chunks', () => {
  const text = `云朵沙发\n${'适合小户型客厅，'.repeat(120)}\n\n售后政策\n${'安装后发现破损请24小时内联系售后。'.repeat(80)}`;
  const chunks = chunkText(text, { maxLength: 220 });
  assert.ok(chunks.length > 2);
  assert.ok(chunks.every((chunk) => chunk.content.length <= 260));
  assert.equal(chunks[0].index, 0);
});

test('ingestKnowledgeDocument saves document and returns pending_embedding when embedding config is missing', async () => {
  const calls = [];
  const repo = {
    createKnowledgeDocument: async (userId, doc) => ({ id: 'doc-1', user_id: userId, ...doc }),
    createKnowledgeChunks: async (userId, documentId, chunks) => {
      calls.push({ userId, documentId, chunks });
      return chunks;
    }
  };
  const result = await ingestKnowledgeDocument('user-1', { title: '商品资料', content: '云朵沙发适合小户型。' }, { repo, env: {} });
  assert.equal(result.status, 'pending_embedding');
  assert.equal(calls[0].userId, 'user-1');
  assert.equal(calls[0].documentId, 'doc-1');
});

test('buildKnowledgeSnippets formats retrieved chunks for model context', () => {
  const snippets = buildKnowledgeSnippets([
    { document_title: '沙发资料', content: '云朵沙发 2.4m，适合 3m 客厅。' }
  ]);
  assert.equal(snippets[0].title, '沙发资料');
  assert.match(snippets[0].content, /云朵沙发/);
});
