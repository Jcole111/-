const $ = (selector) => document.querySelector(selector);
const tokenKey = 'enterprise_agent_token';
let state = { token: localStorage.getItem(tokenKey), config: null, tones: [], platforms: [] };

init();

async function init() {
  bindEvents();
  if (state.token) await loadDashboard();
}

function bindEvents() {
  $('#loginBtn').addEventListener('click', () => auth('/api/auth/login', { email: $('#loginEmail').value, password: $('#loginPassword').value }));
  $('#registerBtn').addEventListener('click', () => auth('/api/auth/register', { name: $('#registerName').value, email: $('#registerEmail').value, password: $('#registerPassword').value }));
  $('#logoutBtn').addEventListener('click', logout);
  $('#saveConfigBtn').addEventListener('click', saveConfig);
  $('#createToneBtn').addEventListener('click', createTone);
  $('#saveDocBtn').addEventListener('click', saveDocument);
  $('#simulateBtn').addEventListener('click', simulateInbound);
  $('#refreshConversationsBtn').addEventListener('click', loadConversations);
}

async function auth(path, body) {
  const result = await api(path, { method: 'POST', body, auth: false });
  if (!result.ok) return toast(result.message || '登录失败');
  state.token = result.token;
  localStorage.setItem(tokenKey, result.token);
  toast('已登录');
  await loadDashboard();
}

function logout() {
  localStorage.removeItem(tokenKey);
  state = { token: null, config: null, tones: [], platforms: [] };
  $('#authPanel').hidden = false;
  $('#appPanel').hidden = true;
  $('#logoutBtn').hidden = true;
}

async function loadDashboard() {
  try {
    $('#authPanel').hidden = true;
    $('#appPanel').hidden = false;
    $('#logoutBtn').hidden = false;
    await Promise.all([loadConfig(), loadTones(), loadPlatforms(), loadDocuments(), loadConversations()]);
  } catch (error) {
    toast(error.message);
    if (/登录|UNAUTHORIZED|401/.test(error.message)) logout();
  }
}

async function loadConfig() {
  const result = await api('/api/agent-config');
  state.config = result.config;
  $('#agentName').value = result.config.name || '';
  $('#rolePrompt').value = result.config.rolePrompt || result.config.role_prompt || '';
  $('#knowledgeBase').value = JSON.stringify(result.config.knowledgeBase || result.config.knowledge_base || {}, null, 2);
  $('#replyRules').value = JSON.stringify(result.config.replyRules || result.config.reply_rules || {}, null, 2);
  $('#riskWords').value = (result.config.riskWords || result.config.risk_words || []).join('\n');
}

async function saveConfig() {
  const body = {
    name: $('#agentName').value,
    rolePrompt: $('#rolePrompt').value,
    knowledgeBase: parseJson($('#knowledgeBase').value, {}),
    replyRules: parseJson($('#replyRules').value, {}),
    riskWords: $('#riskWords').value.split('\n').map((item) => item.trim()).filter(Boolean),
    defaultToneId: $('#defaultTone').value || null
  };
  const result = await api('/api/agent-config', { method: 'PUT', body });
  state.config = result.config;
  toast('配置已保存');
}

async function loadTones() {
  const result = await api('/api/tone-templates');
  state.tones = result.tones;
  $('#defaultTone').innerHTML = '<option value="">不指定</option>' + state.tones.map((tone) => `<option value="${tone.id}">${escapeHtml(tone.name)}</option>`).join('');
  if (state.config?.defaultToneId || state.config?.default_tone_id) $('#defaultTone').value = state.config.defaultToneId || state.config.default_tone_id;
  $('#toneList').innerHTML = state.tones.map((tone) => `<article class="item"><strong>${escapeHtml(tone.name)}${tone.is_preset ? ' · 预设' : ''}</strong><p>${escapeHtml(tone.description || '')}</p><p>${escapeHtml(tone.prompt || '')}</p></article>`).join('');
}

async function createTone() {
  const body = { name: $('#toneName').value, description: $('#toneDescription').value, prompt: $('#tonePrompt').value };
  if (!body.name || !body.prompt) return toast('语气名称和 Prompt 必填');
  await api('/api/tone-templates', { method: 'POST', body });
  $('#toneName').value = '';
  $('#toneDescription').value = '';
  $('#tonePrompt').value = '';
  await loadTones();
  toast('语气模板已保存');
}

async function loadPlatforms() {
  const result = await api('/api/platform-configs');
  const existing = new Map(result.platforms.map((item) => [item.platform, item]));
  state.platforms = ['xiaohongshu', 'douyin'].map((platform) => existing.get(platform) || { platform, enabled: false, autoReply: false, requireConfirmation: true, workHours: { enabled: false } });
  $('#platformList').innerHTML = state.platforms.map(renderPlatform).join('');
  document.querySelectorAll('[data-save-platform]').forEach((button) => button.addEventListener('click', () => savePlatform(button.dataset.savePlatform)));
}

function renderPlatform(config) {
  const name = config.platform === 'xiaohongshu' ? '小红书' : '抖音';
  return `<article class="platform" data-platform-card="${config.platform}">
    <strong>${name}</strong>
    <p>真实接入需要官方接口权限；当前可先用模拟消息验证规则。</p>
    <div class="platform-grid">
      <label class="switch"><input type="checkbox" data-field="enabled" ${config.enabled ? 'checked' : ''}>启用</label>
      <label class="switch"><input type="checkbox" data-field="autoReply" ${config.autoReply || config.auto_reply ? 'checked' : ''}>低风险自动回复</label>
      <label class="switch"><input type="checkbox" data-field="requireConfirmation" ${(config.requireConfirmation ?? config.require_confirmation ?? true) ? 'checked' : ''}>人工确认</label>
      <label>工作时间<input data-field="workHoursText" value="${escapeHtml(config.workHours?.text || '09:00-21:00')}"></label>
    </div>
    <button data-save-platform="${config.platform}" class="secondary">保存${name}配置</button>
  </article>`;
}

async function savePlatform(platform) {
  const card = document.querySelector(`[data-platform-card="${platform}"]`);
  const body = {
    enabled: card.querySelector('[data-field="enabled"]').checked,
    autoReply: card.querySelector('[data-field="autoReply"]').checked,
    requireConfirmation: card.querySelector('[data-field="requireConfirmation"]').checked,
    workHours: { enabled: true, text: card.querySelector('[data-field="workHoursText"]').value },
    credentials: {},
    rules: {}
  };
  await api(`/api/platform-configs/${platform}`, { method: 'PUT', body });
  await loadPlatforms();
  toast('平台配置已保存');
}

async function saveDocument() {
  const body = { title: $('#docTitle').value, sourceType: $('#docSource').value, content: $('#docContent').value };
  if (!body.title || !body.content) return toast('文档标题和内容必填');
  const result = await api('/api/knowledge-documents', { method: 'POST', body });
  $('#docTitle').value = '';
  $('#docContent').value = '';
  await loadDocuments();
  toast(result.warning || '知识文档已入库');
}

async function loadDocuments() {
  const result = await api('/api/knowledge-documents');
  $('#docList').innerHTML = result.documents.map((doc) => `<article class="item"><strong>${escapeHtml(doc.title)}</strong><p>${escapeHtml(doc.source_type || doc.sourceType || '')}</p><p>${escapeHtml((doc.content || '').slice(0, 120))}</p></article>`).join('') || '<p class="hint">暂无文档</p>';
}

async function simulateInbound() {
  const body = { platform: $('#simPlatform').value, customerName: $('#simCustomer').value, message: $('#simMessage').value };
  const result = await api('/api/platforms/inbound', { method: 'POST', body });
  $('#simResult').textContent = JSON.stringify(result, null, 2);
  await loadConversations();
}

async function loadConversations() {
  const result = await api('/api/conversations');
  $('#conversationList').innerHTML = result.conversations.map((item) => `<article class="item"><strong>${escapeHtml(item.platform)} · ${escapeHtml(item.risk)} · ${escapeHtml(item.status)}</strong><p>客户：${escapeHtml(item.customer_message)}</p><p>回复：${escapeHtml(item.agent_reply)}</p><p>提醒：${escapeHtml(item.handoff)}</p></article>`).join('') || '<p class="hint">暂无对话</p>';
}

async function api(path, options = {}) {
  const headers = { 'Content-Type': 'application/json' };
  if (options.auth !== false && state.token) headers.Authorization = `Bearer ${state.token}`;
  const response = await fetch(path, { method: options.method || 'GET', headers, body: options.body ? JSON.stringify(options.body) : undefined });
  const data = await response.json().catch(() => ({}));
  if (!response.ok || data.ok === false) throw new Error(data.message || data.code || `请求失败 ${response.status}`);
  return data;
}

function parseJson(value, fallback) {
  try { return JSON.parse(value || ''); }
  catch { return fallback; }
}

function toast(message) {
  const node = $('#toast');
  node.textContent = message;
  node.classList.add('show');
  setTimeout(() => node.classList.remove('show'), 2200);
}

function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"]/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[char]));
}
