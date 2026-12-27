import assert from 'node:assert/strict';
import test from 'node:test';
import {
  DEV_DEFAULT_API_BASE_URL,
  resolveApiBaseUrl,
  validateApiBaseUrl,
} from './apiConfig.js';

test('resolveApiBaseUrl allows localhost default in development only', () => {
  assert.equal(resolveApiBaseUrl({ rawUrl: '', isDev: true }), DEV_DEFAULT_API_BASE_URL);
  assert.equal(resolveApiBaseUrl({ rawUrl: undefined, isDev: true }), DEV_DEFAULT_API_BASE_URL);
});

test('resolveApiBaseUrl fails fast in production when VITE_API_BASE_URL is missing or blank', () => {
  assert.throws(() => resolveApiBaseUrl({ rawUrl: undefined, isDev: false }), /VITE_API_BASE_URL/);
  assert.throws(() => resolveApiBaseUrl({ rawUrl: '   ', isDev: false }), /VITE_API_BASE_URL/);
});

test('validateApiBaseUrl normalizes valid absolute http/https URLs and strips trailing slashes', () => {
  assert.equal(
    validateApiBaseUrl('https://codearena-api.northflank.app/'),
    'https://codearena-api.northflank.app',
  );
  assert.equal(
    validateApiBaseUrl('  https://api.example.com/v1///  '),
    'https://api.example.com/v1',
  );
  assert.equal(validateApiBaseUrl('http://localhost:8080/'), 'http://localhost:8080');
});

test('validateApiBaseUrl rejects relative, non-HTTP(S), credentialed, and query/hash URLs', () => {
  assert.throws(() => validateApiBaseUrl('/api'), /absolute/i);
  assert.throws(() => validateApiBaseUrl('ftp://api.example.com'), /http:\/\/ and https:\/\//i);
  assert.throws(() => validateApiBaseUrl('javascript:alert(1)'), /http:\/\/ and https:\/\//i);
  assert.throws(() => validateApiBaseUrl('https://user:pass@api.example.com'), /credentials/i);
  assert.throws(() => validateApiBaseUrl('https://api.example.com?debug=1'), /query/i);
  assert.throws(() => validateApiBaseUrl('https://api.example.com#section'), /query|hash/i);
});
