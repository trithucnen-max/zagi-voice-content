'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const backend = require('../backend/index.js');
const { maskPiiText, extractFaqRuleBased } = require('../backend/helpers.js');

const ROOT = path.resolve(__dirname, '..');
const manifest = JSON.parse(fs.readFileSync(path.join(ROOT, 'zagi-plugin.json'), 'utf8'));

test('manifest matches backend nodes and routes', () => {
  assert.equal(manifest.apiVersion, 1);
  assert.ok(manifest.permissions.includes('workflow:nodes'));
  for (const n of manifest.contributes.workflowNodes) {
    assert.equal(typeof backend.nodes[n.type], 'function', `missing node ${n.type}`);
  }
  for (const r of manifest.contributes.routes) {
    const key = `${r.method} ${r.path}`;
    assert.equal(typeof backend.routes[key], 'function', `missing route ${key}`);
  }
});

test('UI has no inline scripts or window.confirm/alert', () => {
  for (const file of ['ui/page.html', 'ui/chat-panel.html', 'ui/page.js', 'ui/chat-panel.js']) {
    const src = fs.readFileSync(path.join(ROOT, file), 'utf8');
    assert.ok(!/<script(?![^>]*src=)/i.test(src), `inline script in ${file}`);
    assert.ok(!/\bwindow\.(confirm|alert|prompt)\s*\(/.test(src), `blocked modal in ${file}`);
  }
});

test('maskPiiText scrubs phone, email, CCCD and bank numbers', () => {
  const { maskedText, redactedCount } = maskPiiText('Gọi 0987 654 321, email a@b.vn, CCCD 012345678901');
  assert.ok(!maskedText.includes('0987'));
  assert.ok(!maskedText.includes('a@b.vn'));
  assert.ok(!maskedText.includes('012345678901'));
  assert.equal(redactedCount, 3);
});

test('extractFaqRuleBased finds customer questions and insights', () => {
  const res = extractFaqRuleBased('[00:01] Khách: Gối cổ này bảo hành bao lâu?\n[00:05] NV: Bảo hành chính hãng 2 năm ạ.');
  assert.equal(res.faqs.length, 1);
  assert.ok(res.faqs[0].q.includes('bảo hành'));
  assert.ok(res.insights.length >= 1);
});
