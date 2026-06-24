import test from 'node:test';
import assert from 'node:assert/strict';
import { decidePlatformDelivery } from '../lib/platform-adapters.mjs';

test('disabled platform blocks inbound messages', () => {
  const decision = decidePlatformDelivery({ enabled: false }, { risk: '低风险' });
  assert.equal(decision.status, 'blocked');
  assert.equal(decision.deliveryMode, 'mock');
});

test('require confirmation keeps generated replies pending', () => {
  const decision = decidePlatformDelivery({ enabled: true, autoReply: true, requireConfirmation: true }, { risk: '低风险' });
  assert.equal(decision.status, 'pending_confirmation');
});

test('auto replies only low risk when confirmation is not required', () => {
  assert.equal(decidePlatformDelivery({ enabled: true, autoReply: true, requireConfirmation: false }, { risk: '低风险' }).status, 'auto_replied');
  assert.equal(decidePlatformDelivery({ enabled: true, autoReply: true, requireConfirmation: false }, { risk: '高风险' }).status, 'pending_confirmation');
});
