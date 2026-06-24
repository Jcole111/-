# 企业试点版客服智能体升级设计

日期：2026-06-25
项目：本地家居客服智能体 Demo -> 企业试点版
方案：A，PostgreSQL + pgvector + JWT + 后台管理 + 平台模拟接入闭环

## 1. 目标

把当前只靠前端运行态配置的 Demo，升级为可登录、可持久化、可后台管理、可按用户隔离数据、可配置语气风格、可模拟平台消息进入并生成回复的企业试点版。

本阶段不承诺真实小红书/抖音官方消息发送能力，因为这需要商家开放平台资质、应用审核、回调签名和正式接口权限。当前实现平台适配层和模拟 webhook，后续拿到平台凭据后替换真实 adapter。

## 2. 非目标

- 不接入真实小红书官方私信/评论 API。
- 不接入真实抖音企业号/来客私信 API。
- 不做短信验证码真实发送。
- 不做多客服在线协作。
- 不做完整工单系统。
- 不做支付、套餐、SaaS 计费。

这些可以作为下一阶段。

## 3. 当前问题

当前系统存在四个硬缺口：

1. 配置无持久化，刷新或重新打开后数据丢失。
2. 无用户体系，无法区分不同老板/商家。
3. 回复语气主要靠固定提示词，不支持商家自定义风格。
4. 小红书、抖音等平台只是页面说明，缺少消息进入、自动回复规则和会话记录。

## 4. 总体架构

采用 Vercel Node Serverless + PostgreSQL。知识库使用 PostgreSQL 的 `pgvector` 扩展，不再另接独立向量数据库，减少部署复杂度。

```text
Browser
  -> admin.html 后台管理
  -> index.html 老板配置/使用台
  -> /api/*
      -> JWT auth middleware
      -> PostgreSQL
      -> pgvector 知识召回
      -> DeepSeek API
      -> platform adapter mock
```

核心模块：

- `lib/db.mjs`：数据库连接与 SQL helper。
- `lib/auth.mjs`：密码哈希、JWT 签发、JWT 校验。
- `lib/repositories.mjs`：用户、配置、平台、会话数据访问。
- `lib/customer-service-agent.mjs`：DeepSeek 调用，扩展语气 Prompt 注入。
- `lib/knowledge-base.mjs`：文档分块、向量入库、相似片段召回。
- `lib/platform-adapters.mjs`：平台接入适配层，本阶段实现 mock inbound/outbound。
- `index.js`：统一 API 路由。
- `admin.html/admin.js/admin.css`：后台管理系统。

## 5. 数据库设计

使用 PostgreSQL。通过 `DATABASE_URL` 连接。启用 `pgvector` 后，商品文档、售后政策、平台笔记案例可以被分块、向量化、召回，再注入大模型上下文。

### users

- `id` uuid primary key
- `name` text
- `email` text unique
- `phone` text unique nullable
- `password_hash` text
- `created_at` timestamptz
- `updated_at` timestamptz

### agent_configs

- `id` uuid primary key
- `user_id` uuid references users(id)
- `name` text
- `role_prompt` text
- `knowledge_base` jsonb
- `reply_rules` jsonb
- `risk_words` jsonb
- `default_tone_id` uuid nullable
- `created_at` timestamptz
- `updated_at` timestamptz

每个用户默认一条主配置，后续可扩展多智能体。

### tone_templates

- `id` uuid primary key
- `user_id` uuid nullable
- `name` text
- `description` text
- `prompt` text
- `is_preset` boolean
- `created_at` timestamptz
- `updated_at` timestamptz

预设模板使用 `user_id = null`。用户自定义模板使用自己的 `user_id`。

### platform_configs

- `id` uuid primary key
- `user_id` uuid references users(id)
- `platform` text
- `enabled` boolean
- `auto_reply` boolean
- `require_confirmation` boolean
- `work_hours` jsonb
- `credentials` jsonb
- `rules` jsonb
- `created_at` timestamptz
- `updated_at` timestamptz

`credentials` 本阶段仅保存占位配置，后续真实接入时需加密或接入密钥管理，不明文暴露给前端。

### conversation_logs

- `id` uuid primary key
- `user_id` uuid references users(id)
- `platform` text
- `external_message_id` text nullable
- `customer_name` text nullable
- `customer_message` text
- `agent_reply` text
- `intent` text
- `risk` text
- `action` text
- `missing` jsonb
- `handoff` text
- `status` text
- `raw_payload` jsonb
- `created_at` timestamptz

`status` 值：`draft`、`auto_replied`、`pending_confirmation`、`confirmed`、`blocked`。

### knowledge_documents

- `id` uuid primary key
- `user_id` uuid references users(id)
- `title` text
- `source_type` text
- `content` text
- `metadata` jsonb
- `created_at` timestamptz
- `updated_at` timestamptz

用于保存商家上传或粘贴的完整知识文档，例如商品表、售后规则、活动说明、小红书案例文案。

### knowledge_chunks

- `id` uuid primary key
- `user_id` uuid references users(id)
- `document_id` uuid references knowledge_documents(id)
- `chunk_index` integer
- `content` text
- `embedding` vector(1536)
- `metadata` jsonb
- `created_at` timestamptz

用于相似度召回。`vector(1536)` 作为默认维度，后续可根据 embedding 模型调整。

## 6. API 设计

### 公开接口

- `POST /api/auth/register`
- `POST /api/auth/login`

登录返回：

```json
{
  "ok": true,
  "token": "jwt",
  "user": { "id": "...", "name": "...", "email": "..." }
}
```

### 需要鉴权的接口

所有接口都需要：

```text
Authorization: Bearer <token>
```

后端只从 token 里取 `userId`，不相信前端传入的 userId。

- `GET /api/me`
- `GET /api/agent-config`
- `PUT /api/agent-config`
- `GET /api/tone-templates`
- `POST /api/tone-templates`
- `PUT /api/tone-templates/:id`
- `DELETE /api/tone-templates/:id`
- `GET /api/platform-configs`
- `PUT /api/platform-configs/:platform`
- `GET /api/conversations`
- `GET /api/knowledge-documents`
- `POST /api/knowledge-documents`
- `DELETE /api/knowledge-documents/:id`
- `POST /api/customer-service-agent`
- `POST /api/platforms/inbound`

## 7. 鉴权与数据隔离

- 注册时创建用户和默认智能体配置。
- 密码使用 Node crypto `scrypt` 哈希，不存明文。
- JWT 使用 `JWT_SECRET` 签名。
- token 过期时间建议 7 天。
- 所有数据库查询必须带 `user_id = currentUser.id`。
- 不允许前端传 userId 决定数据归属。
- 若用户访问不存在或不属于自己的资源，返回 404 或 403。

## 8. 后台管理系统

新增 `admin.html`，面向老板或运营人员。

页面模块：

1. 登录/注册。
2. 智能体基础配置：名称、角色设定、知识库、回复规则、风险词。
3. 知识库管理：粘贴或上传商品资料、售后政策、活动说明、案例文案，系统分块入库并支持召回。
4. 语气风格：预设模板选择、自定义语气 Prompt。
5. 平台配置：小红书、抖音开关、自动回复、人工确认、工作时间。
6. 模拟平台消息：输入平台、客户昵称、客户消息，触发 `/api/platforms/inbound`。
7. 对话历史：查看客户原话、AI 回复、风险等级、状态。

## 9. 语气风格实现

预设模板：

- 专业严谨型：回答准确克制，避免夸张承诺。
- 亲切热情型：语气自然、有服务感，适合本地生活。
- 幽默风趣型：轻松但不油腻，适合年轻化品牌。
- 简洁高效型：短句、直给，适合售后和快速响应。

调用大模型时，把选中的 `tone.prompt` 注入 system prompt：

```text
回复语气要求：<tone prompt>
```

如果用户填写自定义语气，以自定义模板为准。

## 9.1 向量知识库实现

企业商家如果有大量商品资料、售后政策、安装说明、活动规则和内容案例，必须做向量知识库。原因：

1. 全量塞进 prompt 会超出上下文长度。
2. 大模型无法稳定从大量无关文本中找出当前问题真正相关的商品和政策。
3. 回复需要可追溯，最好能知道引用了哪份资料。
4. 商品、价格、售后规则经常变化，需要可增删、可重建、可版本化。

本阶段实现轻量 RAG：

1. 用户在后台粘贴或上传知识文档。
2. 后端按段落和长度分块。
3. 调用 embedding 模型生成向量。
4. 写入 `knowledge_chunks.embedding`。
5. 客户消息进入时，先对消息生成 query embedding。
6. 从 `knowledge_chunks` 中按相似度召回 Top 5。
7. 将召回片段和来源标题注入 DeepSeek system/user context。
8. 模型只允许基于召回片段、商品配置和回复规则回答。

如果缺少 embedding API key，系统仍允许保存文档，但标记为 `pending_embedding`，AI 回复只使用结构化配置，不声称已完成知识召回。

## 10. 平台接入模拟闭环

`POST /api/platforms/inbound` 接收模拟消息：

```json
{
  "platform": "xiaohongshu",
  "customerName": "客户A",
  "message": "你家沙发周末能看吗？",
  "externalMessageId": "mock-001"
}
```

处理流程：

1. 校验用户 token。
2. 读取该用户的平台配置。
3. 若平台未启用，记录为 `blocked`。
4. 若不在工作时间，根据配置进入 `pending_confirmation` 或生成草稿。
5. 读取智能体配置和语气模板。
6. 根据客户消息召回知识库相关片段。
7. 调用 DeepSeek。
8. 写入 `conversation_logs`。
9. 若 `auto_reply = true` 且低风险且不要求人工确认，状态为 `auto_replied`。
10. 否则状态为 `pending_confirmation`。
11. 返回回复结果和状态。

## 10.1 小红书/抖音真实接入教程交付

交付文档必须单独说明真实平台接入路径，并区分“当前模拟闭环”和“正式平台接入”。

### 小红书正式接入教程内容

图文教程至少包含：

1. 注册/登录小红书商家或开放平台账号。
2. 创建应用或进入商家消息能力申请入口。
3. 申请私信/评论相关权限。
4. 配置服务器回调 URL。
5. 配置签名校验密钥。
6. 在后台填入 App ID、App Secret、回调 Token。
7. 使用平台测试消息验证 webhook。
8. 开启自动回复或人工确认。
9. 查看对话历史。

如果平台未开放对应接口给当前账号，教程必须明确写“需要平台审核通过后才能自动接入”，不能说代码已完成真实自动回复。

### 抖音正式接入教程内容

图文教程至少包含：

1. 登录抖音开放平台、企业号或抖音来客后台。
2. 确认账号主体和商家资质。
3. 创建应用并申请私信/评论/客服相关权限。
4. 配置 webhook 回调 URL。
5. 配置签名校验。
6. 在后台填入 Client Key、Client Secret、回调 Token。
7. 使用测试消息触发平台 adapter。
8. 确认自动回复策略和工作时间。
9. 查看对话历史与风险拦截。

教程要配截图或示意图。没有真实平台后台截图时，用“示意图”标注，不能伪装成真实平台页面。

## 11. 和现有页面的关系

保留当前 `index.html`，但加上：

- 登录状态检测。
- 自动加载后端配置。
- 修改配置时自动保存。
- 使用台调用接口时带 JWT。

新增 `admin.html` 作为后台主入口。老板包后续应优先给 `admin.html` 或线上后台入口，不再让老板看 JSON。

## 12. 错误处理

- 缺少 `DATABASE_URL`：返回清晰配置错误，前端提示“数据库未配置”。
- 缺少 `JWT_SECRET`：服务端拒绝登录并提示环境变量缺失。
- 缺少 `DEEPSEEK_API_KEY`：允许保存配置，但 AI 生成使用本地兜底或返回明确错误。
- token 无效：返回 401，前端跳回登录。
- 数据库失败：返回 500，记录简要错误，不泄露密钥。

## 13. 测试计划

新增或更新测试：

1. 注册/登录返回 token。
2. 密码错误不能登录。
3. 无 token 不能访问配置接口。
4. 用户 A 不能访问用户 B 的配置。
5. 保存配置后重新获取能恢复。
6. 语气模板能写入大模型请求。
7. 知识文档能分块入库。
8. 有 embedding 配置时能召回相关知识片段。
9. 无 embedding 配置时不声称完成向量召回。
10. 平台 inbound 能生成会话记录。
11. 自动回复开关影响 conversation status。
12. 缺少环境变量时返回明确错误。

## 14. 交付结果

完成后重新生成两个包：

### 开发全量包

包含源码、数据库初始化脚本、API、后台、测试、部署说明、环境变量说明、小红书/抖音真实接入教程、向量知识库说明。

### 老板最简包

只包含线上入口、后台使用教程、截图、老板说明、小红书/抖音接入前置条件说明。不包含源码、密钥、数据库脚本、部署细节。

## 15. 风险与边界

- PostgreSQL 需要外部数据库。Vercel 本身不提供本地持久化文件系统。
- `pgvector` 需要数据库支持扩展；如果所选 PostgreSQL 服务不支持 `pgvector`，需要换 Supabase、Neon、Railway 等支持向量扩展的方案，或退化为关键词检索。
- 真实小红书/抖音接口需要平台权限，当前只能做模拟接入和可替换 adapter。
- embedding 模型需要额外 API key 或可用本地 embedding 服务；没有 embedding 时只能保存文档，不能做语义召回。
- 手机验证码登录本阶段不做真实短信，只保留接口扩展位。
- 密钥不得写入源码、文档、截图、交付包。
