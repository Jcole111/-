import { query as defaultQuery } from './db.mjs';

export function createRepository({ query = defaultQuery } = {}) {
  return {
    async createUser({ name, email, phone = null, passwordHash }) {
      const result = await query(
        `insert into users (name, email, phone, password_hash)
         values ($1, $2, $3, $4)
         returning id, name, email, phone, created_at`,
        [name, email, phone, passwordHash]
      );
      return result.rows[0];
    },

    async findUserByEmail(email) {
      const result = await query('select * from users where email = $1 limit 1', [email]);
      return result.rows[0] || null;
    },

    async getOrCreateDefaultAgentConfig(userId) {
      const found = await query('select * from agent_configs where user_id = $1 limit 1', [userId]);
      if (found.rows[0]) return normalizeAgentConfig(found.rows[0]);
      const created = await query(
        `insert into agent_configs (user_id, name, role_prompt, knowledge_base, reply_rules, risk_words)
         values ($1, $2, $3, $4::jsonb, $5::jsonb, $6::jsonb)
         returning *`,
        [userId, '本地家居客服智能体', '你是本地家居门店的客服主管智能体。', '{}', '{}', '[]']
      );
      return normalizeAgentConfig(created.rows[0]);
    },

    async saveAgentConfig(userId, config = {}) {
      const result = await query(
        `insert into agent_configs (user_id, name, role_prompt, knowledge_base, reply_rules, risk_words, default_tone_id)
         values ($1, $2, $3, $4::jsonb, $5::jsonb, $6::jsonb, $7)
         on conflict (user_id) do update set
           name = excluded.name,
           role_prompt = excluded.role_prompt,
           knowledge_base = excluded.knowledge_base,
           reply_rules = excluded.reply_rules,
           risk_words = excluded.risk_words,
           default_tone_id = excluded.default_tone_id,
           updated_at = now()
         returning *`,
        [
          userId,
          config.name || '本地家居客服智能体',
          config.rolePrompt || config.role_prompt || '',
          JSON.stringify(config.knowledgeBase || config.knowledge_base || {}),
          JSON.stringify(config.replyRules || config.reply_rules || {}),
          JSON.stringify(config.riskWords || config.risk_words || []),
          config.defaultToneId || config.default_tone_id || null
        ]
      );
      return normalizeAgentConfig(result.rows[0]);
    },

    async listToneTemplates(userId) {
      const result = await query(
        `select * from tone_templates
         where user_id is null or user_id = $1
         order by is_preset desc, created_at asc`,
        [userId]
      );
      return result.rows;
    },

    async createToneTemplate(userId, tone = {}) {
      const result = await query(
        `insert into tone_templates (user_id, name, description, prompt, is_preset)
         values ($1, $2, $3, $4, false)
         returning *`,
        [userId, tone.name, tone.description || '', tone.prompt]
      );
      return result.rows[0];
    },

    async updateToneTemplate(userId, id, tone = {}) {
      const result = await query(
        `update tone_templates set name = $3, description = $4, prompt = $5, updated_at = now()
         where id = $2 and user_id = $1 and is_preset = false
         returning *`,
        [userId, id, tone.name, tone.description || '', tone.prompt]
      );
      return result.rows[0] || null;
    },

    async removeToneTemplate(userId, id) {
      const result = await query('delete from tone_templates where id = $2 and user_id = $1 and is_preset = false returning id', [userId, id]);
      return Boolean(result.rows[0]);
    },

    async listPlatformConfigs(userId) {
      const result = await query('select * from platform_configs where user_id = $1 order by platform asc', [userId]);
      return result.rows.map(normalizePlatformConfig);
    },

    async getPlatformConfig(userId, platform) {
      const result = await query('select * from platform_configs where user_id = $1 and platform = $2 limit 1', [userId, platform]);
      return result.rows[0] ? normalizePlatformConfig(result.rows[0]) : null;
    },

    async upsertPlatformConfig(userId, platform, config = {}) {
      const result = await query(
        `insert into platform_configs (user_id, platform, enabled, auto_reply, require_confirmation, work_hours, credentials, rules)
         values ($1, $2, $3, $4, $5, $6::jsonb, $7::jsonb, $8::jsonb)
         on conflict (user_id, platform) do update set
           enabled = excluded.enabled,
           auto_reply = excluded.auto_reply,
           require_confirmation = excluded.require_confirmation,
           work_hours = excluded.work_hours,
           credentials = excluded.credentials,
           rules = excluded.rules,
           updated_at = now()
         returning *`,
        [
          userId,
          platform,
          Boolean(config.enabled),
          Boolean(config.autoReply ?? config.auto_reply),
          config.requireConfirmation ?? config.require_confirmation ?? true,
          JSON.stringify(config.workHours || config.work_hours || { enabled: false }),
          JSON.stringify(config.credentials || {}),
          JSON.stringify(config.rules || {})
        ]
      );
      return normalizePlatformConfig(result.rows[0]);
    },

    async listConversations(userId, limit = 50) {
      const result = await query('select * from conversation_logs where user_id = $1 order by created_at desc limit $2', [userId, limit]);
      return result.rows;
    },

    async createConversationLog(userId, log = {}) {
      const result = await query(
        `insert into conversation_logs
         (user_id, platform, external_message_id, customer_name, customer_message, agent_reply, intent, risk, action, missing, handoff, status, raw_payload)
         values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10::jsonb, $11, $12, $13::jsonb)
         returning *`,
        [
          userId,
          log.platform || 'manual',
          log.externalMessageId || log.external_message_id || null,
          log.customerName || log.customer_name || null,
          log.customerMessage || log.customer_message || '',
          log.result?.reply || log.agentReply || log.agent_reply || '',
          log.result?.intent || log.intent || '',
          log.result?.risk || log.risk || '',
          log.result?.action || log.action || '',
          JSON.stringify(log.result?.missing || log.missing || []),
          log.result?.handoff || log.handoff || '',
          log.status || 'draft',
          JSON.stringify(log.rawPayload || log.raw_payload || {})
        ]
      );
      return result.rows[0];
    },

    async createKnowledgeDocument(userId, doc = {}) {
      const result = await query(
        `insert into knowledge_documents (user_id, title, source_type, content, metadata)
         values ($1, $2, $3, $4, $5::jsonb)
         returning *`,
        [userId, doc.title, doc.sourceType || doc.source_type || 'manual', doc.content, JSON.stringify(doc.metadata || {})]
      );
      return result.rows[0];
    },

    async createKnowledgeChunks(userId, documentId, chunks = []) {
      const saved = [];
      for (const chunk of chunks) {
        const result = await query(
          `insert into knowledge_chunks (user_id, document_id, chunk_index, content, embedding, metadata)
           values ($1, $2, $3, $4, $5, $6::jsonb)
           returning *`,
          [userId, documentId, chunk.index, chunk.content, chunk.embeddingLiteral || null, JSON.stringify(chunk.metadata || {})]
        );
        saved.push(result.rows[0]);
      }
      return saved;
    },

    async listKnowledgeDocuments(userId) {
      const result = await query('select * from knowledge_documents where user_id = $1 order by created_at desc', [userId]);
      return result.rows;
    },

    async removeKnowledgeDocument(userId, id) {
      const result = await query('delete from knowledge_documents where id = $2 and user_id = $1 returning id', [userId, id]);
      return Boolean(result.rows[0]);
    },

    async searchKnowledgeByKeyword(userId, message, limit = 5) {
      const words = String(message || '').split(/[\s，。！？、,.!?]+/).filter((word) => word.length >= 2).slice(0, 8);
      const pattern = `%${words[0] || String(message || '').slice(0, 12)}%`;
      const result = await query(
        `select kc.*, kd.title as document_title
         from knowledge_chunks kc
         join knowledge_documents kd on kd.id = kc.document_id
         where kc.user_id = $1 and kc.content ilike $2
         order by kc.created_at desc
         limit $3`,
        [userId, pattern, limit]
      );
      return result.rows;
    }
  };
}

export const repository = createRepository();

function normalizeAgentConfig(row) {
  if (!row) return row;
  return {
    ...row,
    rolePrompt: row.role_prompt,
    knowledgeBase: row.knowledge_base || {},
    replyRules: row.reply_rules || {},
    riskWords: row.risk_words || [],
    defaultToneId: row.default_tone_id
  };
}

function normalizePlatformConfig(row) {
  if (!row) return row;
  return {
    ...row,
    autoReply: row.auto_reply,
    requireConfirmation: row.require_confirmation,
    workHours: row.work_hours || { enabled: false }
  };
}
