import assert from 'node:assert/strict';
import test from 'node:test';
import {
  formatUnreadBadgeCount,
  getNotificationTypeMeta,
  sanitizeNotificationTargetUrl,
} from './notificationUtils.js';

test('formatUnreadBadgeCount caps at 99+ and hides zero', () => {
  assert.equal(formatUnreadBadgeCount(0), '');
  assert.equal(formatUnreadBadgeCount(-2), '');
  assert.equal(formatUnreadBadgeCount(5), '5');
  assert.equal(formatUnreadBadgeCount(120), '99+');
});

test('getNotificationTypeMeta maps known types and falls back cleanly', () => {
  assert.equal(getNotificationTypeMeta('NEW_PROBLEM').label, 'New Problem');
  assert.equal(getNotificationTypeMeta('NEW_SUBJECT').label, 'New Subject');
  assert.equal(getNotificationTypeMeta('UNKNOWN').label, 'Update');
});

test('sanitizeNotificationTargetUrl permits only safe single-slash relative in-app paths', () => {
  assert.equal(sanitizeNotificationTargetUrl('/notifications'), '/notifications');
  assert.equal(sanitizeNotificationTargetUrl('/workspace/problem-name'), '/workspace/problem-name');
  assert.equal(sanitizeNotificationTargetUrl(' /profile '), '/profile');

  assert.equal(sanitizeNotificationTargetUrl('//example.com'), null);
  assert.equal(sanitizeNotificationTargetUrl(' //example.com'), null);
  assert.equal(sanitizeNotificationTargetUrl('https://evil.example'), null);
  assert.equal(sanitizeNotificationTargetUrl(''), null);
  assert.equal(sanitizeNotificationTargetUrl('   '), null);
  assert.equal(sanitizeNotificationTargetUrl(null), null);
});
