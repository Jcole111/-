import test from 'node:test';
import assert from 'node:assert/strict';
import { createRepository } from '../lib/repositories.mjs';

test('saveAgentConfig scopes writes to authenticated user id', async () => {
  const calls = [];
  const repo = createRepository({ query: async (sql, params) => {
    calls.push({ sql, params });
    return { rows: [{ id: 'config-1', user_id: params[0], name: params[1] }] };
  }});

  await repo.saveAgentConfig('user-1', { userId: 'attacker', name: '门店智能体' });

  assert.match(calls[0].sql, /user_id/i);
  assert.equal(calls[0].params[0], 'user-1');
  assert.notEqual(calls[0].params[0], 'attacker');
});

test('platform config upsert scopes by user and platform', async () => {
  const calls = [];
  const repo = createRepository({ query: async (sql, params) => {
    calls.push({ sql, params });
    return { rows: [{ user_id: params[0], platform: params[1], enabled: params[2] }] };
  }});

  await repo.upsertPlatformConfig('user-1', 'douyin', { enabled: true, autoReply: false, requireConfirmation: true });

  assert.equal(calls[0].params[0], 'user-1');
  assert.equal(calls[0].params[1], 'douyin');
});

test('createConversationLog stores authenticated user id and status', async () => {
  const repo = createRepository({ query: async (sql, params) => ({ rows: [{ id: 'log-1', user_id: params[0], status: params[11] }] }) });
  const log = await repo.createConversationLog('user-1', {
    platform: 'xiaohongshu',
    customerMessage: '周末能看沙发吗？',
    result: { intent: '预约', risk: '低风险', action: '确认时间', missing: [], reply: '可以', handoff: '人工复核' },
    status: 'pending_confirmation',
    rawPayload: { ok: true }
  });

  assert.equal(log.user_id, 'user-1');
  assert.equal(log.status, 'pending_confirmation');
});
