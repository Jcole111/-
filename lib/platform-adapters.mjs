export function decidePlatformDelivery(platformConfig = {}, modelResult = {}) {
  if (!platformConfig.enabled) {
    return { status: 'blocked', deliveryMode: 'mock', reason: '平台未启用' };
  }
  const risk = modelResult.risk || '中风险';
  const highRisk = risk.includes('高') || risk.includes('中');
  if (platformConfig.requireConfirmation || highRisk || !platformConfig.autoReply) {
    return { status: 'pending_confirmation', deliveryMode: 'mock', reason: highRisk ? '中高风险需要人工确认' : '已设置人工确认' };
  }
  return { status: 'auto_replied', deliveryMode: 'mock', reason: '模拟自动回复，真实平台发送需官方接口权限' };
}

export function normalizeInboundPayload(payload = {}) {
  return {
    platform: payload.platform || 'manual',
    customerName: payload.customerName || payload.customer_name || '客户',
    message: payload.message || payload.customerMessage || '',
    externalMessageId: payload.externalMessageId || payload.external_message_id || `mock-${Date.now()}`,
    rawPayload: payload
  };
}

export const supportedPlatforms = [
  { id: 'xiaohongshu', name: '小红书', realIntegrationStatus: 'requires_official_approval' },
  { id: 'douyin', name: '抖音', realIntegrationStatus: 'requires_official_approval' },
  { id: 'wechat', name: '微信 / 企业微信', realIntegrationStatus: 'future_adapter' }
];
