const initialProducts = [
  {
    name: "云朵小户型沙发",
    params: "2.1m / 2.4m，科技布，可拆洗坐垫，2199 起，适合客厅宽度 2.8m 以上",
    reminder: "下单前确认客厅宽度、电梯门宽、轿厢深度、入户门宽和过道转角。"
  },
  {
    name: "静音储物床",
    params: "1.5m / 1.8m，高箱储物结构，2899 起，适合卧室收纳不足家庭",
    reminder: "安装前确认卧室门宽、床垫尺寸、插座位置和现场安装空间。"
  }
];

const channels = [
  {
    id: "wechat",
    name: "微信 / 企业微信",
    note: "第一版最适合先跑通，人工确认后发送。"
  },
  {
    id: "douyin",
    name: "抖音私信",
    note: "适合短视频获客后的价格、尺寸、预约咨询。"
  },
  {
    id: "xhs",
    name: "小红书私信",
    note: "适合风格、搭配、预算、案例和到店预约。"
  },
  {
    id: "ecommerce",
    name: "淘宝 / 天猫 / 京东",
    note: "需要订单、物流、售后系统后再深度接入。"
  }
];

const scenarios = [
  {
    id: "small-room",
    title: "小户型售前",
    message: "这个2.4米沙发小户型能放吗？我家客厅宽3米。"
  },
  {
    id: "entry-risk",
    title: "大件入户",
    message: "这个沙发能进电梯吗？我怕买了进不了门。"
  },
  {
    id: "appointment",
    title: "预约到店",
    message: "我想周末到店看沙发，能不能帮我约一下？"
  },
  {
    id: "formaldehyde",
    title: "甲醛投诉",
    message: "你们这个床味道太大了，我怀疑甲醛超标，孩子睡了不舒服，我要投诉。"
  }
];

const platformExamples = {
  wechat: "这个2.4米沙发小户型能放吗？我家客厅宽3米。",
  douyin: "抖音看到你们视频里的沙发，多少钱？小户型能放吗，能不能周末到店看？",
  xhs: "小红书看到你家沙发，想问下小户型能不能放？我家客厅宽3米，周末可以到店看吗？",
  ecommerce: "我的餐桌什么时候安装？昨天说今天来，怎么还没人联系我？"
};

const steps = [
  { title: "欢迎", desc: "先理解闭环" },
  { title: "门店", desc: "告诉智能体你是谁" },
  { title: "渠道", desc: "选择客户从哪里来" },
  { title: "商品", desc: "录入第一批知识库" },
  { title: "边界", desc: "框住高风险问题" },
  { title: "测试", desc: "跑一条真实咨询" },
  { title: "完成", desc: "生成开发配置" },
  { title: "使用", desc: "进入智能体使用台" }
];

const state = {
  step: 0,
  products: [...initialProducts],
  selectedChannels: new Set(["wechat"]),
  activeScenario: scenarios[0].id,
  activePlatform: "xhs",
  lastResult: null
};

const $ = (selector) => document.querySelector(selector);

function init() {
  renderStepList();
  renderChannels();
  renderProducts();
  renderScenarios();
  renderPlatforms();
  bindEvents();
  loadScenario(scenarios[0].id);
  updateAll();
}

function bindEvents() {
  $("#prevStep").addEventListener("click", () => goToStep(Math.max(0, state.step - 1)));
  $("#nextStep").addEventListener("click", () => {
    if (state.step === steps.length - 1) {
      runConsole();
      showToast("已提交智能体处理");
      return;
    }
    goToStep(state.step + 1);
  });
  $("#loadDemo").addEventListener("click", loadDemo);
  $("#openConsole").addEventListener("click", enterConsole);

  document.querySelectorAll("[data-jump]").forEach((button) => {
    button.addEventListener("click", () => goToStep(Number(button.dataset.jump)));
  });

  document.querySelector("[data-demo-run]").addEventListener("click", () => {
    loadDemo();
    goToStep(5);
  });

  ["storeName", "serviceCity", "categories", "serviceMode", "riskWords", "serviceRules", "questionBank"].forEach((id) => {
    $(`#${id}`).addEventListener("input", updateAll);
    $(`#${id}`).addEventListener("change", updateAll);
  });

  $("#channelPicker").addEventListener("change", (event) => {
    const input = event.target.closest("input[type='checkbox']");
    if (!input) return;
    if (input.checked) state.selectedChannels.add(input.value);
    else state.selectedChannels.delete(input.value);
    updateAll();
  });

  $("#productForm").addEventListener("submit", (event) => {
    event.preventDefault();
    addProduct();
  });

  $("#scenarioRow").addEventListener("click", (event) => {
    const button = event.target.closest("[data-scenario]");
    if (!button) return;
    loadScenario(button.dataset.scenario);
  });

  $("#runAnalysis").addEventListener("click", runAnalysis);
  $("#platformSwitch").addEventListener("click", (event) => {
    const button = event.target.closest("[data-platform]");
    if (!button) return;
    state.activePlatform = button.dataset.platform;
    $("#consoleMessage").value = platformExamples[state.activePlatform] || $("#consoleMessage").value;
    renderPlatforms();
    updateAll();
  });
  $("#consoleRun").addEventListener("click", runConsole);
  $("#copyConsoleReply").addEventListener("click", copyConsoleReply);
}

function renderStepList() {
  $("#stepList").innerHTML = steps.map((step, index) => `
    <button class="step-button" data-step="${index}">
      <span class="step-index">${index + 1}</span>
      <span class="step-copy">
        <strong>${step.title}</strong>
        <span>${step.desc}</span>
      </span>
    </button>
  `).join("");

  document.querySelectorAll("[data-step]").forEach((button) => {
    button.addEventListener("click", () => goToStep(Number(button.dataset.step)));
  });
}

function renderChannels() {
  $("#channelPicker").innerHTML = channels.map((channel) => `
    <label class="channel-option">
      <input type="checkbox" value="${channel.id}" ${state.selectedChannels.has(channel.id) ? "checked" : ""} />
      <span>
        <strong>${channel.name}</strong>
        <span>${channel.note}</span>
      </span>
    </label>
  `).join("");
}

function renderPlatforms() {
  $("#platformSwitch").innerHTML = channels.map((channel) => `
    <button class="platform-button ${channel.id === state.activePlatform ? "is-active" : ""}" data-platform="${channel.id}">
      ${channel.name}
    </button>
  `).join("");
}

function renderProducts() {
  $("#productList").innerHTML = state.products.map((product, index) => `
    <article class="product-item">
      <strong>${index + 1}. ${product.name}</strong>
      <p>${product.params}</p>
      <p>${product.reminder}</p>
    </article>
  `).join("");
}

function renderScenarios() {
  $("#scenarioRow").innerHTML = scenarios.map((scenario) => `
    <button class="scenario-pill ${scenario.id === state.activeScenario ? "is-active" : ""}" data-scenario="${scenario.id}">
      ${scenario.title}
    </button>
  `).join("");
}

function goToStep(step) {
  state.step = step;
  document.querySelectorAll(".step-panel").forEach((panel) => {
    panel.classList.toggle("is-active", Number(panel.dataset.stepPanel) === step);
  });
  updateAll();
  document.querySelector(".stage")?.scrollIntoView({ behavior: "smooth", block: "start" });
}

function enterConsole() {
  goToStep(7);
  showToast("?????????");
  window.setTimeout(() => {
    $("#consoleMessage")?.focus();
  }, 200);
}

function loadDemo() {
  $("#storeName").value = "同城家居集合店";
  $("#serviceCity").value = "本地同城";
  $("#categories").value = "沙发、床、餐桌、衣柜、软装搭配";
  $("#serviceMode").value = "到店看样 + 预约量尺 + 送货安装";
  state.selectedChannels = new Set(["wechat", "douyin", "xhs"]);
  state.products = [...initialProducts];
  renderChannels();
  renderProducts();
  loadScenario("formaldehyde");
  runAnalysis();
  showToast("已载入家居门店样例");
}

function loadScenario(id) {
  const scenario = scenarios.find((item) => item.id === id) || scenarios[0];
  state.activeScenario = scenario.id;
  $("#customerMessage").value = scenario.message;
  renderScenarios();
  updateAll();
}

function addProduct() {
  const name = $("#newProductName").value.trim();
  const params = $("#newProductParams").value.trim();
  const reminder = $("#newProductReminder").value.trim();
  if (!name || !params || !reminder) {
    showToast("商品名、参数和提醒都要填写");
    return;
  }
  state.products.push({ name, params, reminder });
  renderProducts();
  updateAll();
  showToast("商品已加入知识库");
}

async function runAnalysis() {
  const message = $("#customerMessage").value;
  setModelStatus("#analysisStatus", "is-loading", "正在调用后端大模型...");
  setButtonBusy("#runAnalysis", true, "生成中...");
  const result = await getAgentResult({ platform: "test", message, statusSelector: "#analysisStatus" });
  renderAnalysisResult(result);
  setButtonBusy("#runAnalysis", false, "生成客服处理结果");
}

function renderAnalysisResult(result) {
  state.lastResult = result;
  $("#riskPill").textContent = result.risk;
  $("#riskPill").className = `risk-pill ${riskClass(result.risk)}`;
  $("#intentText").textContent = result.intent;
  $("#missingText").textContent = result.missing.join("、") || "暂无缺失信息";
  $("#actionText").textContent = result.action;
  $("#replyText").textContent = result.reply;
  $("#handoffText").textContent = result.handoff;
  $("#previewReply").textContent = result.reply;
  updateAll();
}

function analyzeMessage(message) {
  const text = message.trim();
  const has = (...words) => words.some((word) => text.includes(word));
  const product = findProduct(text);

  if (has("甲醛", "刺鼻", "孕妇", "孩子", "老人", "过敏", "投诉", "举报", "赔偿", "起诉", "律师", "平台介入")) {
    return {
      intent: "质量安全投诉",
      risk: "高风险",
      action: "转人工售后 / 老板处理",
      missing: ["订单号", "安装时间", "现场照片或检测记录", "身体不适情况"],
      reply: "非常抱歉给您和家人带来了不好的体验，您反馈的情况我们非常重视。我这边先帮您升级给售后负责人处理，麻烦您发一下订单号、安装时间、现场照片或检测记录，我们会尽快核实并联系您。",
      handoff: `客户反馈${product.name}存在异味或甲醛疑虑，并提到孩子不舒服和投诉。建议老板或售后负责人介入，先安抚，收集证据，不要由 AI 承诺赔偿或判断甲醛结论。`
    };
  }

  if (has("电梯", "进门", "入户", "楼梯", "过道", "搬上楼")) {
    return {
      intent: "尺寸/入户风险",
      risk: "中风险",
      action: "补问现场尺寸",
      missing: ["电梯门宽", "轿厢深度", "入户门宽", "过道转角", "商品包装尺寸"],
      reply: "这个需要结合您家的现场尺寸判断。麻烦您量一下电梯门宽、轿厢深度、入户门宽和过道转角，我们再按商品包装尺寸帮您初步判断。大件家具下单前先确认入户路径，可以避免后续产生上楼或退换费用。",
      handoff: "客户关心大件家具能否入户。当前不需要转人工，但客服不能承诺一定能进门，必须追问现场尺寸。"
    };
  }

  if (has("预约", "到店", "周末", "量尺", "看样", "门店")) {
    return {
      intent: "预约到店/量尺",
      risk: "低风险",
      action: "收集预约信息",
      missing: ["到店日期", "时间段", "预算", "偏好风格", "联系电话"],
      reply: "可以的，我先帮您预留周末看样时间。麻烦您发一下方便到店的时间段、主要想看哪类商品、预算大概范围，我这边提前让门店同事准备对应款式。",
      handoff: "客户有到店意向。建议客服尽快确认时间段和联系方式，并同步门店顾问准备样品。"
    };
  }

  if (has("安装", "物流", "派送", "什么时候", "没人联系", "催")) {
    return {
      intent: "物流/安装",
      risk: "中风险",
      action: "创建安装跟进工单",
      missing: ["订单号", "收货地址", "约定安装时间", "现场联系人"],
      reply: "我先帮您查一下安装进度。麻烦您发下订单号和收货地址，我会同步安装师傅或售后同事确认排期，有结果马上回复您。",
      handoff: "客户催安装。需要创建跟进工单，确认订单号、地址、排期和师傅联系状态。"
    };
  }

  return {
    intent: "售前咨询",
    risk: "低风险",
    action: "继续追问并推荐",
    missing: ["空间尺寸", "装修风格", "预算", "是否急用", "是否需要到店看样"],
    reply: "这款可以先初步看，但我建议再确认一下空间尺寸和使用习惯。您家客厅宽 3 米的话，2.4 米沙发可能能放，但还要看两侧留白和通道动线。如果想更稳，也可以看 2.1 米款，空间会更舒服。",
    handoff: "低风险售前问题。客服可继续追问尺寸、风格和预算，并引导到店或量尺。"
  };
}

function findProduct(text) {
  return state.products.find((product) => text.includes(product.name)) || state.products[0] || { name: "相关商品" };
}

function updateAll() {
  updateProgress();
  updatePreview();
  updateHandoff();
}

function updateProgress() {
  const percent = Math.round((state.step / (steps.length - 1)) * 100);
  $("#progressLabel").textContent = `第 ${state.step + 1} 步 / 共 ${steps.length} 步`;
  $("#progressFill").style.width = `${percent}%`;
  $("#prevStep").disabled = state.step === 0;
  $("#nextStep").textContent = state.step === steps.length - 1 ? "让智能体处理当前消息" : state.step === 6 ? "进入智能体使用台" : "下一步";

  document.querySelectorAll(".step-button").forEach((button) => {
    const index = Number(button.dataset.step);
    button.classList.toggle("is-active", index === state.step);
    button.classList.toggle("is-done", index < state.step);
  });
}

function updatePreview() {
  const storeName = $("#storeName")?.value.trim() || "未命名门店";
  const channelNames = selectedChannelNames();
  const learned = [];
  const todo = [];

  if (storeName !== "未命名门店") learned.push(`知道门店：${storeName}`);
  else todo.push("填写门店名称");

  if (channelNames.length) learned.push(`接待渠道：${channelNames.join("、")}`);
  else todo.push("至少选择一个客户渠道");

  if (state.products.length) learned.push(`已有 ${state.products.length} 个商品知识`);
  else todo.push("录入 1 个主推商品");

  const riskWords = splitText($("#riskWords")?.value || "");
  if (riskWords.length) learned.push(`识别 ${riskWords.length} 个高风险词`);
  else todo.push("填写高风险词");

  const questions = splitText($("#questionBank")?.value || "");
  if (questions.length) learned.push(`沉淀 ${questions.length} 个常见问题`);
  else todo.push("补充常见问题");

  if (state.lastResult) learned.push(`已跑通：${state.lastResult.intent}`);
  else todo.push("用一条客户消息测试闭环");

  const ready = Math.min(100, learned.length * 16 + (state.lastResult ? 4 : 0));
  $("#readyScore").textContent = `${ready}%`;
  $("#readyFill").style.width = `${ready}%`;
  $("#previewAgentName").textContent = `${storeName}客服智能体`;
  $("#previewAgentSub").textContent = channelNames.length ? `可用于：${channelNames.join("、")}` : "等待选择渠道";
  $("#miniStoreName").textContent = storeName;
  $("#miniChannels").textContent = channelNames.length ? channelNames.join(" / ") : "待选择渠道";
  $("#learnedList").innerHTML = learned.map((item) => `<li>${item}</li>`).join("") || "<li>还没有配置内容</li>";
  $("#todoList").innerHTML = todo.map((item) => `<li>${item}</li>`).join("") || "<li>可以进入闭环测试</li>";
}

function updateHandoff() {
  const config = buildConfig();
  $("#configPreview").textContent = JSON.stringify(config, null, 2);
  $("#handoffSteps").innerHTML = buildHandoffSteps().map((step) => `<li>${step}</li>`).join("");
}

function buildConfig() {
  return {
    store: {
      name: $("#storeName")?.value.trim(),
      city: $("#serviceCity")?.value.trim(),
      categories: splitText($("#categories")?.value || ""),
      serviceMode: $("#serviceMode")?.value
    },
    channels: selectedChannelNames(),
    products: state.products,
    riskWords: splitText($("#riskWords")?.value || ""),
    serviceRules: splitText($("#serviceRules")?.value || ""),
    questionBank: splitText($("#questionBank")?.value || ""),
    outputFormat: ["客户意图", "风险等级", "缺失信息", "建议动作", "回复草稿", "转人工摘要"]
  };
}

function buildHandoffSteps() {
  const channelNames = selectedChannelNames();
  const steps = [
    "先把这份配置 JSON 存进数据库，作为门店的智能体配置。",
    "把闭环测试里的分析逻辑替换成扣子 API 或自研 LLM 接口。",
    "第一版只生成回复草稿，由客服确认后发送。",
    "配置完成后，老板从“智能体使用台”粘贴客户消息并生成处理结果。"
  ];

  if (channelNames.includes("微信 / 企业微信")) steps.push("微信：先人工复制消息到使用台；正式版再接企业微信客服回调和人工确认发送。");
  if (channelNames.includes("抖音私信")) steps.push("抖音：先把私信复制进使用台生成草稿；正式版评估抖音开放平台或商家后台能力。");
  if (channelNames.includes("小红书私信")) steps.push("小红书：先复制私信到使用台；知识库重点补风格案例、预算区间和到店预约话术。");
  if (channelNames.includes("淘宝 / 天猫 / 京东")) steps.push("电商平台必须先接订单、物流和售后工单，再处理退款赔偿类问题。");

  return steps;
}

async function runConsole() {
  const platformName = channels.find((item) => item.id === state.activePlatform)?.name || "当前渠道";
  const message = $("#consoleMessage").value;
  prepareConversationRun(message);
  setModelStatus("#consoleStatus", "is-loading", "正在调用后端大模型...");
  setButtonBusy("#consoleRun", true, "处理中...");
  try {
    const result = await getAgentResult({ platform: state.activePlatform, message, statusSelector: "#consoleStatus" });
    await renderConsoleResult(result, platformName);
  } finally {
    setButtonBusy("#consoleRun", false, "让智能体处理");
  }
}

function prepareConversationRun(message) {
  $("#consoleCustomerBubble").textContent = message || "客户还没有输入消息。";
  $("#consoleReply").textContent = "";
  $("#agentThinking").hidden = false;
  $("#consoleRisk").textContent = "处理中";
  $("#consoleRisk").className = "risk-pill is-processing";
  $("#consoleIntent").textContent = "正在识别客户意图";
  $("#consoleAction").textContent = "正在匹配门店知识库";
  $("#consoleHandoff").textContent = "正在判断是否需要老板介入";
  setTimelinePhase("platform");
}

async function renderConsoleResult(result, platformName) {
  $("#agentThinking").hidden = true;
  $("#consoleRisk").textContent = result.risk;
  $("#consoleRisk").className = `risk-pill ${riskClass(result.risk)}`;
  $("#consoleIntent").textContent = `${platformName} · ${result.intent}`;
  $("#consoleAction").textContent = result.action;
  $("#consoleHandoff").textContent = result.handoff;
  $("#previewReply").textContent = result.reply;
  state.lastResult = result;
  setTimelinePhase("reply");
  await typeText("#consoleReply", result.reply, 16);
  updateAll();
}

function setTimelinePhase(activePhase) {
  const order = ["platform", "knowledge", "risk", "reply"];
  const activeIndex = order.indexOf(activePhase);
  document.querySelectorAll("#consoleTimeline span").forEach((item) => {
    const phaseIndex = order.indexOf(item.dataset.phase);
    item.classList.toggle("is-done", phaseIndex < activeIndex);
    item.classList.toggle("is-active", phaseIndex === activeIndex);
  });
}

async function getAgentResult({ platform, message, statusSelector }) {
  const localResult = analyzeMessage(message);
  try {
    setTimelinePhase("knowledge");
    const response = await fetch("/api/customer-service-agent", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(buildAgentPayload(platform, message))
    });
    setTimelinePhase("risk");
    const data = await response.json().catch(() => ({}));
    if (response.ok && data.ok && data.result) {
      setModelStatus(statusSelector, "is-live", "已调用大模型：" + (data.model || "DeepSeek"));
      return data.result;
    }
    setModelStatus(statusSelector, "is-fallback", "后端暂未完成大模型调用，已用本地规则兜底：" + (data.message || data.code || response.status));
    return localResult;
  } catch (error) {
    setModelStatus(statusSelector, "is-error", "接口连接失败，已用本地规则兜底：" + error.message);
    return localResult;
  }
}

function buildAgentPayload(platform, message) {
  const config = buildConfig();
  return {
    platform,
    message,
    store: config.store,
    products: config.products,
    rules: {
      riskWords: config.riskWords,
      serviceRules: config.serviceRules,
      questionBank: config.questionBank,
      outputFormat: config.outputFormat
    }
  };
}

function setModelStatus(selector, className, message) {
  const node = $(selector);
  if (!node) return;
  node.className = `model-status ${className}`;
  node.textContent = message;
}

function setButtonBusy(selector, busy, label) {
  const button = $(selector);
  if (!button) return;
  button.disabled = busy;
  button.textContent = label;
}

async function typeText(selector, text, speed = 18) {
  const node = $(selector);
  if (!node) return;
  node.textContent = "";
  for (const char of text) {
    node.textContent += char;
    await new Promise((resolve) => setTimeout(resolve, speed));
  }
}

async function copyConsoleReply() {
  const text = $("#consoleReply").textContent;
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    const temp = document.createElement("textarea");
    temp.value = text;
    document.body.appendChild(temp);
    temp.select();
    document.execCommand("copy");
    temp.remove();
  }
  showToast("回复已复制，可以发给客户");
}

function selectedChannelNames() {
  return channels.filter((channel) => state.selectedChannels.has(channel.id)).map((channel) => channel.name);
}

function splitText(value) {
  return value.split(/[、,\n]/).map((item) => item.trim()).filter(Boolean);
}

function riskClass(risk) {
  if (risk === "高风险") return "risk-high";
  if (risk === "中风险") return "risk-medium";
  return "risk-low";
}

function showToast(message) {
  const toast = $("#toast");
  toast.textContent = message;
  toast.classList.add("is-visible");
  window.setTimeout(() => toast.classList.remove("is-visible"), 1500);
}

init();
