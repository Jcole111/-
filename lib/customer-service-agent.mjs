const DEFAULT_MODEL = process.env.DEEPSEEK_MODEL || 'deepseek-v4-flash';
const DEEPSEEK_CHAT_URL = 'https://api.deepseek.com/chat/completions';

export async function analyzeCustomerMessage(payload = {}, options = {}) {
  const apiKey = process.env.DEEPSEEK_API_KEY;
  if (!apiKey) {
    return {
      ok: false,
      code: 'DEEPSEEK_API_KEY_MISSING',
      message: '后端未配置 DEEPSEEK_API_KEY。请在 Vercel Project Settings -> Environment Variables 中添加 DEEPSEEK_API_KEY 后重新部署。'
    };
  }

  const fetchImpl = options.fetchImpl || globalThis.fetch;
  if (!fetchImpl) {
    return { ok: false, code: 'FETCH_UNAVAILABLE', message: '当前运行环境不支持 fetch，无法调用大模型。' };
  }

  const safePayload = normalizePayload(payload);
  const requestBody = buildDeepSeekRequest(safePayload, options.model || DEFAULT_MODEL);

  let upstream;
  try {
    upstream = await fetchImpl(DEEPSEEK_CHAT_URL, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(requestBody)
    });
  } catch (error) {
    return { ok: false, code: 'DEEPSEEK_NETWORK_ERROR', message: `DeepSeek 接口连接失败：${error?.message || '未知网络错误'}` };
  }

  const data = await upstream.json().catch(() => ({}));
  if (!upstream.ok) {
    return { ok: false, code: 'DEEPSEEK_API_ERROR', message: data?.error?.message || `DeepSeek 接口返回异常，状态码 ${upstream.status}` };
  }

  const rawText = extractOutputText(data);
  const parsed = parseModelResult(rawText);
  if (!parsed.ok) return parsed;

  return { ok: true, source: 'deepseek', model: requestBody.model, result: parsed.result };
}

function normalizePayload(payload) {
  return {
    platform: String(payload.platform || 'wechat').slice(0, 40),
    message: String(payload.message || '').slice(0, 3000),
    store: payload.store && typeof payload.store === 'object' ? payload.store : {},
    products: Array.isArray(payload.products) ? payload.products.slice(0, 30) : [],
    rules: payload.rules && typeof payload.rules === 'object' ? payload.rules : {},
    agentConfig: payload.agentConfig && typeof payload.agentConfig === 'object' ? payload.agentConfig : {},
    tonePrompt: String(payload.tonePrompt || '').slice(0, 1200),
    knowledgeSnippets: Array.isArray(payload.knowledgeSnippets) ? payload.knowledgeSnippets.slice(0, 8).map(normalizeSnippet) : []
  };
}

function normalizeSnippet(snippet) {
  return {
    title: String(snippet.title || '知识片段').slice(0, 120),
    content: String(snippet.content || '').slice(0, 1500)
  };
}

function buildDeepSeekRequest(payload, model) {
  return {
    model,
    temperature: 0.2,
    response_format: { type: 'json_object' },
    messages: [
      { role: 'system', content: buildSystemPrompt(payload) },
      { role: 'user', content: JSON.stringify(payload, null, 2) }
    ]
  };
}

function buildSystemPrompt(payload) {
  const lines = [
    '你是本地家居门店的客服主管智能体。',
    '任务：根据门店资料、商品知识、服务边界、召回知识片段和客户原话，输出客服处理建议。',
    '必须遵守：不承诺绝对低价、不承诺未经确认的交期/库存/退款/赔偿；涉及投诉、甲醛、身体不适、赔偿、起诉、平台介入时必须标记高风险并建议转人工。',
    '严禁编造商品、价格、材质、库存、活动和门店政策。只能引用用户提供的 products、store、rules、knowledgeSnippets。客户提到沙发就不能回复床垫；知识里没有的信息必须放入 missing 并追问。'
  ];

  if (payload.agentConfig?.rolePrompt) lines.push(`智能体角色设定：${payload.agentConfig.rolePrompt}`);
  if (payload.tonePrompt) lines.push(`回复语气要求：${payload.tonePrompt}`);
  if (payload.knowledgeSnippets.length) {
    lines.push('可引用知识片段：');
    payload.knowledgeSnippets.forEach((item, index) => {
      lines.push(`${index + 1}. 来源《${item.title}》：${item.content}`);
    });
  }

  lines.push('只输出 JSON，不要 Markdown，不要解释。JSON 字段必须是：intent, risk, action, missing, reply, handoff。risk 只能是 高风险 / 中风险 / 低风险。missing 必须是字符串数组。reply 是可复制给客户的中文回复草稿。handoff 是给老板或人工客服看的内部提醒。');
  return lines.join('\n');
}

function extractOutputText(data) {
  if (typeof data.output_text === 'string') return data.output_text;
  if (typeof data.choices?.[0]?.message?.content === 'string') return data.choices[0].message.content;
  const chunks = [];
  for (const item of data.output || []) {
    for (const content of item.content || []) {
      if (typeof content.text === 'string') chunks.push(content.text);
      if (typeof content.output_text === 'string') chunks.push(content.output_text);
    }
  }
  return chunks.join('\n').trim();
}

function parseModelResult(rawText) {
  if (!rawText) return { ok: false, code: 'MODEL_EMPTY_OUTPUT', message: '大模型没有返回可解析内容。' };
  const cleaned = rawText.replace(/^```json\s*/i, '').replace(/^```\s*/i, '').replace(/```$/i, '').trim();
  let value;
  try {
    value = JSON.parse(cleaned);
  } catch {
    return { ok: false, code: 'MODEL_JSON_PARSE_ERROR', message: '大模型返回内容不是合法 JSON，请重试或检查提示词。', raw: rawText.slice(0, 1000) };
  }
  const result = {
    intent: stringOr(value.intent, '待人工判断'),
    risk: normalizeRisk(value.risk),
    action: stringOr(value.action, '人工复核后回复'),
    missing: Array.isArray(value.missing) ? value.missing.map((item) => String(item)).filter(Boolean).slice(0, 8) : [],
    reply: stringOr(value.reply, '我先帮您记录这个问题，需要确认后再回复您。'),
    handoff: stringOr(value.handoff, '建议人工客服复核后发送。')
  };
  return { ok: true, result };
}

function stringOr(value, fallback) {
  const text = String(value || '').trim();
  return text || fallback;
}

function normalizeRisk(value) {
  if (value === '高风险' || value === '中风险' || value === '低风险') return value;
  return '中风险';
}
