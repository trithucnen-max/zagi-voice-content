'use strict';
const crypto = require('node:crypto');
const { maskPiiText, extractFaqRuleBased, buildShortScriptRuleBased } = require('./helpers');
const { runAgyPrompt } = require('./aiRunner');

const jobs = new Map();

function escapeHtml(s) {
  return String(s || '').replace(/[&<>"']/g, ch => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  }[ch]));
}

const commands = {
  status() {
    return { ok: true, jobsRunning: [...jobs.values()].filter(j => j.status === 'running').length };
  },

  async listCallTranscripts(_params = {}, ctx) {
    const s = ctx && ctx.zagi && ctx.zagi.settings && typeof ctx.zagi.settings.getAll === 'function'
      ? (await ctx.zagi.settings.getAll()) || {}
      : {};
    const baseUrl = String(s.zagiApiUrl || 'http://127.0.0.1:9900').replace(/\/+$/, '');
    const apiKey = String(s.zagiApiKey || '').trim();
    if (!apiKey) {
      throw new Error('Chưa nhập Zagi API Key (zgk_...) trong phần Cài đặt của plugin Zagi Voice → Content.');
    }
    const url = `${baseUrl}/api/v1/plugins/io.github.trithucnen-max.call-transcriber/recordings`;
    const res = await globalThis.fetch(url, {
      headers: { Authorization: `Bearer ${apiKey}` },
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data.error || data.message || `Không đồng bộ được từ Call Transcriber (HTTP ${res.status}).`);
    }
    const list = Array.isArray(data.recordings) ? data.recordings : (Array.isArray(data.items) ? data.items : (Array.isArray(data) ? data : []));
    const items = list
      .filter(r => r && (r.transcript || r.summary))
      .map(r => ({
        id: String(r.filePath || r.id || r.displayName || ''),
        displayName: String(r.displayName || r.fileName || r.filePath || 'Cuộc gọi'),
        transcript: String(r.transcript || ''),
        summary: String(r.summary || ''),
        durationSec: Number(r.durationSec) || 0,
        filePath: String(r.filePath || ''),
      }));
    return { ok: true, items, count: items.length };
  },

  maskPii(params = {}) {
    return maskPiiText(params.text || '');
  },

  async extractFaq(params = {}) {
    const raw = String(params.text || '').trim();
    if (!raw) throw new Error('Vui lòng dán nội dung bản chép lời cuộc gọi.');
    const text = params.maskPii === false ? raw : maskPiiText(raw).maskedText;
    if (params.useAi === true) {
      const prompt = [
        'Trích xuất JSON thuần (không markdown ```) từ cuộc gọi sau theo dạng {"faqs":[{"q":"...","a":"..."}],"insights":["..."]}.',
        'Giữ tiếng Việt tự nhiên, ngắn gọn, không bịa thông tin ngoài cuộc gọi.',
        '',
        text.slice(0, 8000),
      ].join('\n');
      try {
        const out = await runAgyPrompt(prompt);
        const jsonStr = out.replace(/^```json?\s*|\s*```$/g, '').trim();
        const parsed = JSON.parse(jsonStr);
        if (Array.isArray(parsed.faqs) || Array.isArray(parsed.insights)) {
          return {
            faqs: Array.isArray(parsed.faqs) ? parsed.faqs : [],
            insights: Array.isArray(parsed.insights) ? parsed.insights : [],
            engine: 'ai',
          };
        }
      } catch { /* fallback to rule-based */ }
    }
    return { ...extractFaqRuleBased(text), engine: 'rule' };
  },

  async draftShortScript(params = {}) {
    const raw = String(params.text || '').trim();
    if (!raw) throw new Error('Vui lòng dán nội dung bản chép lời cuộc gọi.');
    const text = params.maskPii === false ? raw : maskPiiText(raw).maskedText;
    const topic = String(params.topic || '').trim();
    if (params.useAi === true) {
      const prompt = [
        'Viết kịch bản video ngắn 30–50 giây (TikTok/Reels/Shorts) bằng tiếng Việt tự nhiên dựa trên cuộc gọi sau.',
        'Bố cục rõ 3 phần: HOOK (0–3s), NỘI DUNG CHÍNH (3–40s), CTA (40–50s).',
        topic ? `Chủ đề nhấn mạnh: ${topic}` : '',
        '',
        text.slice(0, 8000),
      ].filter(Boolean).join('\n');
      try {
        const script = await runAgyPrompt(prompt);
        return { script, engine: 'ai' };
      } catch { /* fallback to rule-based */ }
    }
    return { script: buildShortScriptRuleBased(text, topic), engine: 'rule' };
  },

  startJob(params = {}) {
    const jobId = `vc_${crypto.randomBytes(6).toString('hex')}`;
    const action = params.action === 'script' ? 'script' : 'faq';
    jobs.set(jobId, { status: 'running' });
    const run = action === 'script'
      ? commands.draftShortScript({ ...params, useAi: true })
      : commands.extractFaq({ ...params, useAi: true });
    run.then(
      res => jobs.set(jobId, { status: 'done', result: res }),
      err => jobs.set(jobId, { status: 'error', error: String(err && err.message || err) }),
    );
    return { jobId };
  },

  getJob(params = {}) {
    const j = jobs.get(String(params.jobId || ''));
    if (!j) return { status: 'missing' };
    if (j.status !== 'running') jobs.delete(String(params.jobId || ''));
    return j;
  },

  async saveToErpNote(params = {}, ctx) {
    const title = String(params.title || 'Nội dung từ cuộc gọi').trim().slice(0, 180);
    const body = String(params.content || '').trim();
    if (!body) throw new Error('Không có nội dung để lưu.');
    const html = `<h3>${escapeHtml(title)}</h3><p>${escapeHtml(body).replace(/\n/g, '<br/>')}</p>`;
    const res = await ctx.zagi.call('createErpNote', { title, content: html });
    return { ok: true, noteId: String((res && res.id) || '') };
  },
};

const nodes = {
  'voice-content.maskPii': async cfg => commands.maskPii(cfg || {}),
  'voice-content.extractFaq': async cfg => commands.extractFaq(cfg || {}),
  'voice-content.draftShortScript': async cfg => commands.draftShortScript(cfg || {}),
};

const routes = {
  'GET /status': async () => commands.status(),
  'POST /mask-pii': async req => commands.maskPii((req && req.body) || {}),
  'POST /extract-faq': async req => commands.extractFaq((req && req.body) || {}),
  'POST /draft-script': async req => commands.draftShortScript((req && req.body) || {}),
};

module.exports = { async activate() {}, commands, nodes, routes };
