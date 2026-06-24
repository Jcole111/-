import { cpSync, existsSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { execSync } from 'node:child_process';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = dirname(dirname(fileURLToPath(import.meta.url)));
const desktop = getDesktopPath();
const fullTarget = join(desktop, '\u5ba2\u670d\u667a\u80fd\u4f53-\u5f00\u53d1\u5168\u91cf\u5305');
const bossTarget = join(desktop, '\u5ba2\u670d\u667a\u80fd\u4f53-\u8001\u677f\u4f7f\u7528\u5305');
const onlineUrl = 'https://customerserviceworkspacedemo.vercel.app/';

resetDir(fullTarget);
resetDir(bossTarget);

const fullItems = [
  'index.html',
  'index.js',
  'styles.css',
  'client.js',
  'local-server.mjs',
  'package.json',
  'vercel.json',
  '客服智能体项目沉淀文档.md',
  '向量知识库说明.md',
  '小红书抖音平台接入图文教程.md',
  'docs',
  'package-lock.json',
  'admin.css',
  'admin.js',
  'admin.html',
  '\u8001\u677f\u4f7f\u7528\u6307\u5357.md',
  '\u8001\u677f\u76f4\u63a5\u4f7f\u7528\u8bf4\u660e.md',
  '\u56fe\u6587\u4f7f\u7528\u6559\u7a0b.md',
  '\u56fe\u6587\u4f7f\u7528\u6559\u7a0b.html',
  '\u4ea4\u4ed8\u8bf4\u660e-\u90e8\u7f72\u4e0e\u914d\u7f6e.md',
  'api',
  'lib',
  'scripts',
  'tests',
  'tutorial_assets',
  'static',
  '.vercel',
  '.gitignore'
];

for (const item of fullItems) copyIfExists(item, fullTarget);
writeFileSync(join(fullTarget, 'README-\u7ed9\u5f00\u53d1\u8005\u5148\u770b.txt'), [
  '\u5ba2\u670d\u667a\u80fd\u4f53 - \u5f00\u53d1\u5168\u91cf\u5305',
  '',
  '\u7528\u9014\uff1a\u7ed9\u4f60\u6216\u5f00\u53d1\u8005\u540e\u7eed\u7ef4\u62a4\u3001\u4e8c\u6b21\u5f00\u53d1\u3001\u91cd\u65b0\u90e8\u7f72\u4f7f\u7528\u3002',
  '',
  '\u5df2\u90e8\u7f72\u7ebf\u4e0a\u5730\u5740\uff1a',
  onlineUrl,
  '',
  '\u672c\u5305\u542b\u4ee3\u7801\u3001API \u5165\u53e3\u3001DeepSeek \u540e\u7aef\u8c03\u7528\u903b\u8f91\u3001Vercel \u914d\u7f6e\u3001\u6d4b\u8bd5\u3001\u622a\u56fe\u7d20\u6750\u548c\u6587\u6863\u3002',
  '\u5bc6\u94a5\u672a\u5199\u5165\u6587\u4ef6\uff0c\u7ebf\u4e0a\u5df2\u5728 Vercel \u73af\u5883\u53d8\u91cf\u914d\u597d\u3002',
  ''
].join('\n'), 'utf8');

copyIfExists('tutorial_assets', bossTarget);
writeBossShortcut(join(bossTarget, '\u70b9\u6211\u6253\u5f00\u7ebf\u4e0a\u5ba2\u670d\u667a\u80fd\u4f53.html'));
writeBossReadme(join(bossTarget, 'README-\u8001\u677f\u5148\u770b.txt'));
writeBossMarkdown(join(bossTarget, '\u8001\u677f\u76f4\u63a5\u4f7f\u7528\u8bf4\u660e.md'));
writeBossTutorialMarkdown(join(bossTarget, '\u56fe\u6587\u4f7f\u7528\u6559\u7a0b.md'));
writeBossTutorialHtml(join(bossTarget, '\u56fe\u6587\u4f7f\u7528\u6559\u7a0b.html'));

writeFileSync(join(bossTarget, '平台接入前置条件说明.md'), `# 小红书 / 抖音接入前置条件说明

当前交付包里的系统已经支持后台配置平台开关、自动回复规则、人工确认和模拟消息测试。

真正自动接入小红书/抖音，需要老板或企业先准备：

1. 小红书商家账号或开放平台账号，并通过主体认证。
2. 抖音企业号、抖音来客或开放平台账号，并通过主体认证。
3. 平台开放的私信、评论、客服消息权限。
4. App ID、App Secret、Client Key、Client Secret、Webhook Token 等正式凭据。
5. 平台审核通过后的 HTTPS 回调地址。

如果平台没有给当前账号开放消息接口，就不能做真实自动回复，只能先用人工复制或模拟接入模式。

老板日常只需要理解：权限通过后，开发者把平台消息接到系统里，系统就能按配置生成回复、人工确认或自动回复。
`, 'utf8');
copyIfExists('小红书抖音平台接入图文教程.md', bossTarget);
copyIfExists('企业试运行版后台账号.md', bossTarget);
writeFileSync(join(bossTarget, '向量知识库说明.md'), `# 向量知识库说明

## 它解决什么问题

如果门店商品很多，老板不可能只靠手动录入几条商品信息。向量知识库的作用是：把商品资料、售后政策、活动规则、案例文案放进系统，客户提问时，系统自动找到最相关的资料，再生成回复。

## 老板要准备什么

1. 商品表：名称、价格、尺寸、材质、颜色、适用空间。
2. 售后政策：退换、保修、安装破损处理。
3. 配送安装规则：城市、时效、入户、电梯、楼层。
4. 活动说明：优惠、套餐、赠品、截止时间。
5. 案例文案：小红书笔记、抖音视频介绍、真实成交案例。

## 怎么用

把这些资料交给运营或开发者导入后台。导入后，智能体回答客户问题时会优先参考这些资料，减少乱答和漏答。

## 注意

资料越准确，回复越准确。价格、活动、售后政策变化后，要及时更新知识库。
`, 'utf8');


console.log(JSON.stringify({ fullTarget, bossTarget }, null, 2));

function resetDir(dir) {
  if (existsSync(dir)) rmSync(dir, { recursive: true, force: true });
  mkdirSync(dir, { recursive: true });
}

function copyIfExists(item, target) {
  const from = join(root, item);
  if (existsSync(from)) cpSync(from, join(target, item), { recursive: true });
}

function getDesktopPath() {
  if (process.platform === 'win32') {
    try {
      const path = execSync(
        `powershell -NoProfile -Command "[Environment]::GetFolderPath('Desktop')"`,
        { encoding: 'utf8' }
      ).trim();
      if (path) return path;
    } catch {}
  }
  return join(process.env.USERPROFILE || process.env.HOME || root, 'Desktop');
}

function writeBossShortcut(file) {
  writeFileSync(file, `<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>打开客服智能体</title>
  <style>
    body{margin:0;min-height:100vh;display:grid;place-items:center;background:#f6f0e7;color:#173d2f;font-family:"Microsoft YaHei",sans-serif;}
    main{width:min(760px,calc(100% - 40px));background:#fff;border:1px solid #dfd3c1;border-radius:28px;padding:42px;box-shadow:0 24px 70px rgba(40,31,18,.14);}
    h1{font-size:34px;margin:0 0 12px;}p{font-size:18px;line-height:1.8;color:#5c625d;}a{display:inline-flex;margin-top:20px;padding:15px 24px;border-radius:999px;background:#1f513e;color:#fff;text-decoration:none;font-weight:800;}
  </style>
</head>
<body>
  <main>
    <h1>本地家居客服智能体</h1>
    <p>这是已经准备好的线上版本。老板不用做复杂设置，直接点击下面按钮即可使用。</p>
    <a href="${onlineUrl}" target="_blank" rel="noopener">打开线上客服智能体</a>
  </main>
</body>
</html>
`, 'utf8');
}

function writeBossReadme(file) {
  writeFileSync(file, [
    '\u5ba2\u670d\u667a\u80fd\u4f53 - \u8001\u677f\u4f7f\u7528\u5305',
    '',
    '\u7ebf\u4e0a\u4f7f\u7528\u5730\u5740\uff1a',
    onlineUrl,
    '',
    '\u6700\u5feb\u4f7f\u7528\u65b9\u5f0f\uff1a',
    '1. \u6253\u5f00\u201c\u70b9\u6211\u6253\u5f00\u7ebf\u4e0a\u5ba2\u670d\u667a\u80fd\u4f53.html\u201d\u3002',
    '2. \u70b9\u51fb\u9875\u9762\u91cc\u7684\u201c\u6253\u5f00\u7ebf\u4e0a\u5ba2\u670d\u667a\u80fd\u4f53\u201d\u3002',
    '3. \u6309\u201c\u8001\u677f\u76f4\u63a5\u4f7f\u7528\u8bf4\u660e.md\u201d\u548c\u201c\u56fe\u6587\u4f7f\u7528\u6559\u7a0b.html\u201d\u64cd\u4f5c\u3002',
    '',
    '\u8fd9\u4e2a\u5305\u4e0d\u5305\u542b\u4ee3\u7801\u548c\u6280\u672f\u914d\u7f6e\u3002',
    '\u8001\u677f\u53ea\u9700\u8981\u6253\u5f00\u7ebf\u4e0a\u5730\u5740\u4f7f\u7528\u3002',
    ''
  ].join('\n'), 'utf8');
}

function writeBossMarkdown(file) {
  writeFileSync(file, `# 老板直接使用说明

线上使用地址：
${onlineUrl}

## 这个工具解决什么问题

它是一个本地家居门店客服工作台。老板或客服把客户在微信、小红书、抖音里的咨询复制进来，智能体会根据门店信息、商品信息、优惠规则和服务边界，生成一段可直接发给客户的回复。

## 最快使用方法

1. 打开“点我打开线上客服智能体.html”。
2. 点击“打开线上客服智能体”。
3. 如果先体验，点击页面里的“载入家居样例”。
4. 按页面提示一步一步填写门店、渠道、商品、服务规则。
5. 完成后点击“进入智能体使用台”。
6. 把客户问题粘贴进去，点击“让智能体处理当前消息”。
7. 检查回复是否准确，再复制到微信、小红书或抖音发给客户。

## 老板要准备哪些资料

1. 门店名称、地址、营业时间、联系方式。
2. 主营品类，例如沙发、床垫、餐桌、全屋定制。
3. 商品卖点、价格范围、尺寸、材质、颜色、现货情况。
4. 配送、安装、售后、退换、保修规则。
5. 当前活动，例如满减、套餐、预约到店礼。
6. 不能承诺的内容，例如最低价、无甲醛、马上退款、赔偿金额。

## 微信、小红书、抖音怎么用

微信：复制客户消息到工作台，生成回复后人工检查，再粘贴回微信。

小红书：复制私信或评论到工作台，选择“小红书”语气，生成后粘贴回复。

抖音：复制私信或评论到工作台，选择“抖音”语气，生成后粘贴回复。

## 哪些情况必须人工确认

1. 客户要求退款、赔偿、投诉、起诉。
2. 客户询问甲醛、环保检测、绝对安全承诺。
3. 客户要特殊折扣、保价、最低价。
4. 客户已经明确表达强烈不满。
5. 客户提供了订单号、手机号、地址等隐私信息，需要谨慎处理。
`, 'utf8');
}

function writeBossTutorialMarkdown(file) {
  writeFileSync(file, `# 图文使用教程

## 1. 打开工具

打开“点我打开线上客服智能体.html”，再点击里面的绿色按钮。

![欢迎页](tutorial_assets/01-welcome.png)

## 2. 先用样例跑通

第一次不用自己填资料，先点“载入家居样例”，看完整流程怎么跑。

![门店配置](tutorial_assets/02-store-config.png)

## 3. 填自己的门店资料

把门店名称、地址、营业时间、主营品类、联系方式填进去。这里填得越清楚，客服回复越像你自己的店。

## 4. 填商品和服务规则

录入主推商品、价格范围、尺寸、材质、配送安装、售后规则。不要只写“质量好”，要写客户真正会问的信息。

![商品知识](tutorial_assets/03-product-knowledge.png)

## 5. 设置不能乱答的边界

退款、赔偿、环保、投诉、最低价这些问题不要让智能体直接承诺，要设置成“转人工确认”。

![风险测试](tutorial_assets/04-risk-test.png)

## 6. 进入使用台

配置完成后，点击“进入智能体使用台”。

![完成启动](tutorial_assets/05-finish-launch.png)

## 7. 处理小红书客户问题

复制小红书私信或评论，粘贴到工作台，生成回复后再发回小红书。

![小红书使用台](tutorial_assets/06-xhs-console.png)

## 8. 处理抖音客户问题

复制抖音私信或评论，粘贴到工作台，生成回复后再发回抖音。

![抖音使用台](tutorial_assets/07-douyin-console.png)

## 9. 每天怎么用

早上打开工具。客户来咨询时，把问题复制进去。智能体生成回复后，客服检查一遍再发送。遇到退款、投诉、赔偿、环保承诺，交给老板确认。
`, 'utf8');
}

function writeBossTutorialHtml(file) {
  const steps = [
    ['01', '打开工具', '打开“点我打开线上客服智能体.html”，再点击里面的绿色按钮。', '01-welcome.png'],
    ['02', '先用样例跑通', '第一次不用自己填资料，先点“载入家居样例”，看完整流程怎么跑。', '02-store-config.png'],
    ['03', '填写商品和服务规则', '录入主推商品、价格范围、尺寸、材质、配送安装、售后规则。', '03-product-knowledge.png'],
    ['04', '设置不能乱答的边界', '退款、赔偿、环保、投诉、最低价这些问题不要让智能体直接承诺，要转人工确认。', '04-risk-test.png'],
    ['05', '进入使用台', '配置完成后，点击“进入智能体使用台”。', '05-finish-launch.png'],
    ['06', '处理小红书客户问题', '复制小红书私信或评论，粘贴到工作台，生成回复后再发回小红书。', '06-xhs-console.png'],
    ['07', '处理抖音客户问题', '复制抖音私信或评论，粘贴到工作台，生成回复后再发回抖音。', '07-douyin-console.png']
  ];

  writeFileSync(file, `<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>本地家居客服智能体图文教程</title>
  <style>
    :root{--green:#1f513e;--paper:#fffaf1;--ink:#18372d;--muted:#69746d;}
    body{margin:0;background:#f4ecdf;color:var(--ink);font-family:"Microsoft YaHei",sans-serif;}
    main{max-width:920px;margin:0 auto;padding:34px 18px 64px;}
    header,section{background:var(--paper);border:1px solid #dfd1bd;border-radius:28px;padding:28px;margin:18px 0;box-shadow:0 18px 48px rgba(45,34,20,.08);}
    h1{font-size:34px;margin:0 0 10px;}h2{font-size:24px;margin:0 0 12px;}
    p,li{font-size:17px;line-height:1.8;color:var(--muted);}
    a.button{display:inline-flex;margin-top:12px;padding:14px 22px;border-radius:999px;background:var(--green);color:white;text-decoration:none;font-weight:800;}
    img{width:100%;border-radius:20px;border:1px solid #e0d4c2;margin-top:14px;}
    .step{font-size:14px;font-weight:800;color:var(--green);letter-spacing:.08em;text-transform:uppercase;}
  </style>
</head>
<body>
  <main>
    <header>
      <h1>本地家居客服智能体图文教程</h1>
      <p>目标只有一个：让老板快速把自己的门店资料配置进去，然后用它处理微信、小红书、抖音里的客户咨询。</p>
      <a class="button" href="${onlineUrl}" target="_blank" rel="noopener">打开线上客服智能体</a>
    </header>
    ${steps.map(([num, title, desc, img]) => `<section><div class="step">步骤 ${num}</div><h2>${title}</h2><p>${desc}</p><img src="tutorial_assets/${img}" alt="${title}"></section>`).join('\n')}
    <section>
      <h2>每天怎么用</h2>
      <p>早上打开工具。客户来咨询时，把问题复制进去。智能体生成回复后，客服检查一遍再发送。遇到退款、投诉、赔偿、环保承诺，交给老板确认。</p>
    </section>
  </main>
</body>
</html>
`, 'utf8');
}


