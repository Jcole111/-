# Enterprise Agent Upgrade Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Upgrade the home furnishing customer service demo into an enterprise trial version with login, PostgreSQL persistence, pgvector knowledge retrieval, tone templates, platform simulation, conversation history, and platform onboarding tutorials.

**Architecture:** Keep the current Vercel Node entrypoint, add focused backend modules for auth, DB, repositories, knowledge retrieval, and platform adapters. Add a new admin web app for configuration and history. Use PostgreSQL with pgvector for persistent business data and semantic retrieval.

**Tech Stack:** Node.js ESM, Vercel Node serverless, PostgreSQL, pgvector, JWT via Node crypto HMAC, password hashing via Node crypto scrypt, existing DeepSeek chat API, optional embedding API through `EMBEDDING_API_KEY` and `EMBEDDING_MODEL`.

---

## File Structure

- Create `lib/db.mjs`: PostgreSQL connection pool and query helper.
- Create `lib/auth.mjs`: password hashing, verification, JWT sign/verify, auth request helper.
- Create `lib/repositories.mjs`: user, agent config, tone, platform config, conversation, and knowledge data access.
- Create `lib/knowledge-base.mjs`: chunking, embedding, vector storage, retrieval fallback.
- Create `lib/platform-adapters.mjs`: platform inbound simulation and status decision.
- Modify `lib/customer-service-agent.mjs`: accept tone prompt and retrieved knowledge snippets.
- Modify `index.js`: route all new APIs and protected endpoints.
- Create `admin.html`, `admin.js`, `admin.css`: backend management UI.
- Modify `static/` sync process or copy new static files into `static/` for Vercel.
- Create `scripts/init-db.mjs`: initialize schema and seed preset tones.
- Create docs: `小红书抖音平台接入图文教程.md`, `向量知识库说明.md`.
- Update tests under `tests/` for auth, config persistence, tone injection, knowledge, and platform inbound.

## Task 1: Dependencies And Database Schema

**Files:**
- Modify: `package.json`
- Create: `scripts/init-db.mjs`
- Create: `lib/db.mjs`

- [ ] **Step 1: Add dependencies**

Add dependencies:

```json
"dependencies": {
  "pg": "latest"
}
```

Keep existing dev dependencies.

- [ ] **Step 2: Create `lib/db.mjs`**

Implement a lazy PostgreSQL pool using `DATABASE_URL`. Export `query`, `requireDatabaseUrl`, and `withTransaction`.

- [ ] **Step 3: Create `scripts/init-db.mjs`**

Create tables: `users`, `agent_configs`, `tone_templates`, `platform_configs`, `conversation_logs`, `knowledge_documents`, `knowledge_chunks`. Run `create extension if not exists vector;` before creating vector columns.

- [ ] **Step 4: Run syntax check**

Run:

```bash
node --check lib/db.mjs
node --check scripts/init-db.mjs
```

Expected: no syntax errors.

## Task 2: Auth And User Isolation

**Files:**
- Create: `lib/auth.mjs`
- Create: `tests/auth.test.mjs`

- [ ] **Step 1: Write auth tests**

Test password hash/verify, failed password, JWT sign/verify, expired or malformed token rejection.

- [ ] **Step 2: Implement `lib/auth.mjs`**

Use `crypto.scrypt` with random salt. Use HMAC SHA256 JWT with `JWT_SECRET`. Token payload must include `sub`, `email`, and `exp`.

- [ ] **Step 3: Run tests**

Run:

```bash
node --test tests/auth.test.mjs
```

Expected: pass.

## Task 3: Repository Layer

**Files:**
- Create: `lib/repositories.mjs`
- Create: `tests/repositories.test.mjs`

- [ ] **Step 1: Write repository tests with mock query function**

Verify all user-scoped reads and writes include `user_id` from authenticated user, not frontend input.

- [ ] **Step 2: Implement repository functions**

Functions:

```js
createUser
findUserByEmail
getOrCreateDefaultAgentConfig
saveAgentConfig
listToneTemplates
createToneTemplate
updateToneTemplate
removeToneTemplate
listPlatformConfigs
upsertPlatformConfig
listConversations
createConversationLog
createKnowledgeDocument
createKnowledgeChunks
listKnowledgeDocuments
removeKnowledgeDocument
```

- [ ] **Step 3: Run tests**

Run:

```bash
node --test tests/repositories.test.mjs
```

Expected: pass.

## Task 4: Knowledge Base With pgvector

**Files:**
- Create: `lib/knowledge-base.mjs`
- Create: `tests/knowledge-base.test.mjs`

- [ ] **Step 1: Write chunking and retrieval tests**

Test that long text is split into chunks, missing embedding config returns `pending_embedding`, and retrieval falls back to keyword search when vector search is unavailable.

- [ ] **Step 2: Implement chunking**

Split by paragraph first, then by max length around 800 Chinese chars.

- [ ] **Step 3: Implement optional embedding**

Use environment variables:

```text
EMBEDDING_API_URL
EMBEDDING_API_KEY
EMBEDDING_MODEL
```

If missing, save document without vector status and return explicit warning.

- [ ] **Step 4: Implement retrieval**

Return Top 5 chunks by vector distance when embeddings exist; otherwise use keyword matching against chunk content.

- [ ] **Step 5: Run tests**

Run:

```bash
node --test tests/knowledge-base.test.mjs
```

Expected: pass.

## Task 5: DeepSeek Prompt Upgrade

**Files:**
- Modify: `lib/customer-service-agent.mjs`
- Modify: `tests/agent-api.test.mjs`

- [ ] **Step 1: Update tests**

Assert DeepSeek request includes selected tone prompt and retrieved knowledge snippets.

- [ ] **Step 2: Modify payload normalization**

Accept:

```js
tonePrompt
knowledgeSnippets
agentConfig
```

- [ ] **Step 3: Inject into system prompt**

System prompt must include tone and knowledge sections. It must say unknown product facts should go into `missing` instead of being invented.

- [ ] **Step 4: Run tests**

Run:

```bash
node --test tests/agent-api.test.mjs
```

Expected: pass.

## Task 6: API Routes

**Files:**
- Modify: `index.js`
- Create: `tests/api-routes.test.mjs`

- [ ] **Step 1: Add route tests**

Test auth register/login, protected config read/write, tone CRUD, platform config upsert, knowledge document create, platform inbound, conversation listing.

- [ ] **Step 2: Implement route dispatcher**

Route by method and pathname. Public routes: register/login. All others require `Authorization: Bearer`.

- [ ] **Step 3: Add customer-service-agent auth path**

Authenticated calls should load user config, selected tone, retrieve knowledge snippets, call DeepSeek, and save conversation log.

- [ ] **Step 4: Run tests**

Run:

```bash
node --test tests/api-routes.test.mjs
```

Expected: pass.

## Task 7: Platform Inbound Simulation

**Files:**
- Create: `lib/platform-adapters.mjs`
- Create: `tests/platform-adapters.test.mjs`

- [ ] **Step 1: Write status decision tests**

Cases: disabled platform -> `blocked`; require confirmation -> `pending_confirmation`; low risk + auto reply -> `auto_replied`; high risk -> `pending_confirmation`.

- [ ] **Step 2: Implement adapter decision**

No real platform API calls in this stage. Return an object that clearly states `deliveryMode: "mock"`.

- [ ] **Step 3: Run tests**

Run:

```bash
node --test tests/platform-adapters.test.mjs
```

Expected: pass.

## Task 8: Admin Web App

**Files:**
- Create: `admin.html`
- Create: `admin.js`
- Create: `admin.css`
- Copy to: `static/admin.html`, `static/admin.js`, `static/admin.css`

- [ ] **Step 1: Build login/register UI**

Fields: name, email, password. Store token in localStorage.

- [ ] **Step 2: Build configuration UI**

Sections: agent base config, role prompt, knowledge paste/upload, reply rules, risk words.

- [ ] **Step 3: Build tone UI**

Show presets and custom prompt form. Save selected tone to agent config.

- [ ] **Step 4: Build platform UI**

For xiaohongshu and douyin: enabled, auto reply, require confirmation, work hours.

- [ ] **Step 5: Build platform message simulator**

Submit platform + customer name + message to `/api/platforms/inbound`. Render generated reply and status.

- [ ] **Step 6: Build conversation history UI**

List recent conversations with risk, status, customer message, reply, handoff.

- [ ] **Step 7: Syntax check**

Run:

```bash
node --check admin.js
```

Expected: pass.

## Task 9: Connect Existing Demo Page To Auth Persistence

**Files:**
- Modify: `client.js`
- Modify: `static/client.js`

- [ ] **Step 1: Add token helper**

Read token from localStorage. If absent, show link to `admin.html` login.

- [ ] **Step 2: Load saved config**

Call `GET /api/agent-config` on init when token exists and hydrate fields.

- [ ] **Step 3: Auto-save config**

Debounce input changes and call `PUT /api/agent-config`.

- [ ] **Step 4: Send auth header to AI endpoint**

Attach `Authorization: Bearer <token>`.

- [ ] **Step 5: Syntax check**

Run:

```bash
node --check client.js
node --check static/client.js
```

Expected: pass.

## Task 10: Tutorials And Delivery Packages

**Files:**
- Create: `小红书抖音平台接入图文教程.md`
- Create: `向量知识库说明.md`
- Modify: `scripts/pack-two-deliverables.mjs`

- [ ] **Step 1: Write platform tutorial**

Document current mock mode and real integration prerequisites for 小红书 and 抖音. Include step-by-step sections and mark screenshots as “示意图” when not real platform screenshots.

- [ ] **Step 2: Write vector knowledge tutorial**

Explain why pgvector is needed, what documents merchants should upload, how retrieval works, and what happens when embedding config is missing.

- [ ] **Step 3: Update pack script**

Developer package includes all technical docs. Boss package includes simple usage docs and platform prerequisite explanation, not code or secrets.

- [ ] **Step 4: Run packaging**

Run:

```bash
node scripts/pack-two-deliverables.mjs
```

Expected: both desktop packages regenerate.

## Task 11: GitHub Push Preparation

**Files:**
- Create or modify: `.gitignore`
- No code behavior change.

- [ ] **Step 1: Confirm concrete repository URL**

The provided URL `https://github.com/Jcole111` is a GitHub profile, not a repository. Need a repo URL like `https://github.com/Jcole111/customer-service-agent.git`.

- [ ] **Step 2: Initialize git if needed**

Run:

```bash
git init
git add .
git commit -m "feat: upgrade customer service agent enterprise trial"
```

- [ ] **Step 3: Add remote and push**

Run after repo URL is provided:

```bash
git remote add origin <repo-url>
git branch -M main
git push -u origin main
```

Expected: project appears in the provided GitHub repository.

## Self-Review

Spec coverage:
- Persistence: Tasks 1, 3, 6, 9.
- Login/JWT/data isolation: Tasks 2, 3, 6.
- Tone customization: Tasks 3, 5, 8.
- Platform config and inbound simulation: Tasks 6, 7, 8, 10.
- pgvector knowledge base: Tasks 1, 4, 5, 8, 10.
- Tutorials: Task 10.
- GitHub push: Task 11.

Placeholder scan: no TBD/TODO placeholders. Real platform integration is explicitly scoped as tutorial + adapter boundary, not falsely implemented.

Type consistency: API names and table names match the design document.
