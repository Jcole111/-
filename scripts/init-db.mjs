import { query } from '../lib/db.mjs';

const statements = [
  'create extension if not exists pgcrypto',
  'create extension if not exists vector',
  `create table if not exists users (
    id uuid primary key default gen_random_uuid(),
    name text not null,
    email text unique not null,
    phone text unique,
    password_hash text not null,
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now()
  )`,
  `create table if not exists tone_templates (
    id uuid primary key default gen_random_uuid(),
    user_id uuid references users(id) on delete cascade,
    name text not null,
    description text not null default '',
    prompt text not null,
    is_preset boolean not null default false,
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now()
  )`,
  `create table if not exists agent_configs (
    id uuid primary key default gen_random_uuid(),
    user_id uuid not null references users(id) on delete cascade,
    name text not null default '本地家居客服智能体',
    role_prompt text not null default '',
    knowledge_base jsonb not null default '{}'::jsonb,
    reply_rules jsonb not null default '{}'::jsonb,
    risk_words jsonb not null default '[]'::jsonb,
    default_tone_id uuid references tone_templates(id),
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now(),
    unique(user_id)
  )`,
  `create table if not exists platform_configs (
    id uuid primary key default gen_random_uuid(),
    user_id uuid not null references users(id) on delete cascade,
    platform text not null,
    enabled boolean not null default false,
    auto_reply boolean not null default false,
    require_confirmation boolean not null default true,
    work_hours jsonb not null default '{"enabled": false}'::jsonb,
    credentials jsonb not null default '{}'::jsonb,
    rules jsonb not null default '{}'::jsonb,
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now(),
    unique(user_id, platform)
  )`,
  `create table if not exists conversation_logs (
    id uuid primary key default gen_random_uuid(),
    user_id uuid not null references users(id) on delete cascade,
    platform text not null,
    external_message_id text,
    customer_name text,
    customer_message text not null,
    agent_reply text not null default '',
    intent text not null default '',
    risk text not null default '',
    action text not null default '',
    missing jsonb not null default '[]'::jsonb,
    handoff text not null default '',
    status text not null default 'draft',
    raw_payload jsonb not null default '{}'::jsonb,
    created_at timestamptz not null default now()
  )`,
  `create table if not exists knowledge_documents (
    id uuid primary key default gen_random_uuid(),
    user_id uuid not null references users(id) on delete cascade,
    title text not null,
    source_type text not null default 'manual',
    content text not null,
    metadata jsonb not null default '{}'::jsonb,
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now()
  )`,
  `create table if not exists knowledge_chunks (
    id uuid primary key default gen_random_uuid(),
    user_id uuid not null references users(id) on delete cascade,
    document_id uuid not null references knowledge_documents(id) on delete cascade,
    chunk_index integer not null,
    content text not null,
    embedding vector(1536),
    metadata jsonb not null default '{}'::jsonb,
    created_at timestamptz not null default now()
  )`,
  `create index if not exists knowledge_chunks_embedding_idx on knowledge_chunks using ivfflat (embedding vector_cosine_ops) with (lists = 100)`,
  `insert into tone_templates (name, description, prompt, is_preset)
   values
   ('专业严谨型', '适合法律咨询、医疗、严肃服务场景', '语气专业、克制、准确，不夸大承诺，遇到不确定信息主动说明需要人工确认。', true),
   ('亲切热情型', '适合餐饮、零售、本地生活', '语气自然亲切，有服务感，主动引导客户补充需求，但不要过度热情。', true),
   ('幽默风趣型', '适合娱乐、年轻化品牌', '语气轻松有趣，可以有轻微幽默，但不能油腻，不能影响信息准确性。', true),
   ('简洁高效型', '适合售后、快速响应场景', '用短句直接回答，先给结论，再补充必要信息，减少废话。', true)
   on conflict do nothing`
];

for (const sql of statements) {
  await query(sql);
}

console.log('Database schema initialized.');
