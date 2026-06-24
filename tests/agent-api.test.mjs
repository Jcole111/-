import assert from 'node:assert/strict';
import { test } from 'node:test';
import { analyzeCustomerMessage } from '../lib/customer-service-agent.mjs';

test('returns clear configuration error when DEEPSEEK_API_KEY is missing', async () => {
  const previous = process.env.DEEPSEEK_API_KEY;
  delete process.env.DEEPSEEK_API_KEY;

  const response = await analyzeCustomerMessage({
    platform: 'xhs',
    message: '这个沙发多少钱，杭州周末能到店看吗？',
    store: { name: '林溪家居', city: '杭州' },
    products: [{ name: '云朵沙发', params: '2.4m，2199 起', reminder: '确认入户尺寸' }],
    rules: { riskWords: ['退款', '投诉'], serviceRules: '价格以门店确认为准' }
  });

  if (previous) process.env.DEEPSEEK_API_KEY = previous;

  assert.equal(response.ok, false);
  assert.equal(response.code, 'DEEPSEEK_API_KEY_MISSING');
  assert.match(response.message, /DEEPSEEK_API_KEY/);
});

test('calls DeepSeek chat completions and normalizes JSON into the frontend result contract', async () => {
  const previous = process.env.DEEPSEEK_API_KEY;
  process.env.DEEPSEEK_API_KEY = 'test-key';
  let capturedRequest;
  const fakeFetch = async (url, options) => {
    capturedRequest = {
      url,
      method: options.method,
      authorization: options.headers.Authorization,
      body: JSON.parse(options.body)
    };
    return {
      ok: true,
      json: async () => ({
        choices: [{
          message: {
            content: JSON.stringify({
              intent: '预约到店',
              risk: '低风险',
              action: '收集预约信息',
              missing: ['到店时间', '手机号'],
              reply: '可以的，我先帮您预留周末看样时间。',
              handoff: '客户有到店意向，建议客服尽快确认联系方式。'
            })
          }
        }]
      })
    };
  };

  const response = await analyzeCustomerMessage({
    platform: 'xhs',
    message: '小红书看到你家沙发，周末可以到店看吗？',
    store: { name: '林溪家居', city: '杭州' },
    products: [],
    rules: {},
    tonePrompt: '亲切热情，但不要夸大承诺。',
    knowledgeSnippets: [{ title: '沙发资料', content: '云朵沙发适合 3 米客厅，周末可预约看样。' }]
  }, { fetchImpl: fakeFetch });

  if (previous) process.env.DEEPSEEK_API_KEY = previous;
  else delete process.env.DEEPSEEK_API_KEY;

  assert.equal(capturedRequest.url, 'https://api.deepseek.com/chat/completions');
  assert.equal(capturedRequest.method, 'POST');
  assert.equal(capturedRequest.authorization, 'Bearer test-key');
  assert.equal(capturedRequest.body.model, 'deepseek-v4-flash');
  assert.equal(capturedRequest.body.response_format.type, 'json_object');
  const systemPrompt = capturedRequest.body.messages[0].content;
  assert.match(systemPrompt, /亲切热情/);
  assert.match(systemPrompt, /云朵沙发适合 3 米客厅/);
  assert.equal(response.ok, true);
  assert.equal(response.source, 'deepseek');
  assert.equal(response.result.intent, '预约到店');
  assert.equal(response.result.risk, '低风险');
  assert.deepEqual(response.result.missing, ['到店时间', '手机号']);
  assert.match(response.result.reply, /预留/);
});

