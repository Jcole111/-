import { cpSync, existsSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const root = process.cwd();
const desktop = join(process.env.USERPROFILE || process.env.HOME || root, 'Desktop');
const target = join(desktop, '\u672c\u5730\u5bb6\u5c45\u5ba2\u670d\u667a\u80fd\u4f53Demo\u4ea4\u4ed8\u5305');

if (existsSync(target)) rmSync(target, { recursive: true, force: true });
mkdirSync(target, { recursive: true });

const items = [
  'index.html',
  'index.js',
  'styles.css',
  'client.js',
  'local-server.mjs',
  'package.json',
  'vercel.json',
  '\u8001\u677f\u4f7f\u7528\u6307\u5357.md',
  '\u8001\u677f\u76f4\u63a5\u4f7f\u7528\u8bf4\u660e.md',
  '\u56fe\u6587\u4f7f\u7528\u6559\u7a0b.md',
  '\u56fe\u6587\u4f7f\u7528\u6559\u7a0b.html',
  '\u4ea4\u4ed8\u8bf4\u660e-\u90e8\u7f72\u4e0e\u914d\u7f6e.md',
  'api',
  'lib',
  'tests',
  'tutorial_assets',
  'static'
];

for (const item of items) {
  const from = join(root, item);
  if (existsSync(from)) cpSync(from, join(target, item), { recursive: true });
}

writeFileSync(join(target, 'README-\u5148\u770b\u8fd9\u4e2a.txt'), [
  '\u672c\u5730\u5bb6\u5c45\u5ba2\u670d\u667a\u80fd\u4f53 Demo \u4ea4\u4ed8\u5305',
  '',
  '1. \u8001\u677f\u5148\u6253\u5f00\uff1a\u56fe\u6587\u4f7f\u7528\u6559\u7a0b.html',
  '2. \u7ebf\u4e0a\u6f14\u793a\u5730\u5740\uff1ahttps://customerserviceworkspacedemo.vercel.app/',
  '3. \u672c\u5730\u6f14\u793a\u8fd0\u884c\uff1anpm install && npm run serve\uff0c\u7136\u540e\u6253\u5f00 http://127.0.0.1:4177/',
  '4. Vercel \u90e8\u7f72\u524d\u9700\u8981\u914d\u7f6e\u73af\u5883\u53d8\u91cf DEEPSEEK_API_KEY\u3002',
  '5. \u4e0d\u8981\u628a API Key \u5199\u8fdb\u8fd9\u4e2a\u6587\u4ef6\u5939\u3002',
  ''
].join('\n'), 'utf8');

console.log(target);
