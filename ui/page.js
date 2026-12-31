'use strict';
(function () {
  const { copySafe, escapeHtml } = window.VoiceContentUI;
  const $ = id => document.getElementById(id);
  let lastOutput = '';
  let lastTitle = 'Nội dung từ cuộc gọi';

  function call(cmd, params) {
    return window.zagi.backend.call(cmd, params || {});
  }

  function show(text, title) {
    lastOutput = String(text || '');
    if (title) lastTitle = title;
    $('output').textContent = lastOutput || 'Chưa có kết quả.';
    $('output').classList.remove('muted');
  }

  async function runJob(action) {
    const text = $('srcText').value.trim();
    if (!text) { $('status').textContent = 'Vui lòng dán nội dung cuộc gọi.'; return; }
    $('status').textContent = 'Đang xử lý…';
    const maskPii = $('chkMask').checked;
    const topic = $('topicInput').value.trim();
    try {
      const { jobId } = await call('startJob', { action, text, maskPii, topic });
      for (let i = 0; i < 40; i++) {
        await new Promise(r => setTimeout(r, 1500));
        const j = await call('getJob', { jobId });
        if (j.status === 'done') {
          formatResult(action, j.result);
          $('status').textContent = `Xong (${j.result.engine}).`;
          return;
        }
        if (j.status === 'error') break;
      }
    } catch {}
    const fallback = action === 'script'
      ? await call('draftShortScript', { text, maskPii, topic, useAi: false })
      : await call('extractFaq', { text, maskPii, useAi: false });
    formatResult(action, fallback);
    $('status').textContent = `Xong (${fallback.engine}).`;
  }

  function formatResult(action, res) {
    if (action === 'script') {
      show(res.script || '', 'Kịch bản video ngắn từ cuộc gọi');
      return;
    }
    const faqs = (res.faqs || []).map((f, i) => `${i + 1}. Hỏi: ${f.q}\n   Đáp: ${f.a}`).join('\n\n');
    const insights = (res.insights || []).map(x => `- ${x}`).join('\n');
    show(`FAQ KHÁCH HÀNG:\n${faqs || '(chưa có)'}\n\nINSIGHT / ĐIỂM ĐAU:\n${insights || '(chưa có)'}`, 'FAQ & Insight từ cuộc gọi');
  }

  let syncedCalls = [];

  window.zagi.ready(() => {
    $('btnSyncCalls').onclick = async () => {
      $('status').textContent = 'Đang đồng bộ từ Call Transcriber…';
      try {
        const res = await call('listCallTranscripts');
        syncedCalls = Array.isArray(res.items) ? res.items : [];
        const sel = $('callSelect');
        if (!syncedCalls.length) {
          sel.style.display = 'none';
          $('status').textContent = 'Chưa có bản chép lời nào bên Call Transcriber.';
          return;
        }
        sel.innerHTML = '<option value="">-- Chọn bản chép lời đã đồng bộ --</option>'
          + syncedCalls.map((c, i) => `<option value="${i}">${escapeHtml(c.displayName)}${c.durationSec ? ` (${Math.round(c.durationSec)}s)` : ''}</option>`).join('');
        sel.style.display = 'block';
        $('status').textContent = `Đã đồng bộ ${syncedCalls.length} bản chép lời.`;
      } catch (e) {
        $('status').textContent = e.message || String(e);
      }
    };
    $('callSelect').onchange = () => {
      const idx = $('callSelect').value;
      if (idx === '') return;
      const item = syncedCalls[Number(idx)];
      if (!item) return;
      $('srcText').value = item.transcript || item.summary || '';
      lastTitle = `Nội dung từ cuộc gọi: ${item.displayName}`;
      $('status').textContent = `Đã nạp bản chép lời: ${item.displayName}`;
    };
    $('btnMask').onclick = async () => {
      const res = await call('maskPii', { text: $('srcText').value });
      $('srcText').value = res.maskedText;
      $('status').textContent = `Đã ẩn ${res.redactedCount} thông tin nhạy cảm.`;
    };
    $('btnFaq').onclick = () => runJob('faq');
    $('btnScript').onclick = () => runJob('script');
    $('btnCopy').onclick = async () => {
      if (await copySafe(lastOutput)) $('status').textContent = 'Đã copy!';
    };
    $('btnSaveNote').onclick = async () => {
      if (!lastOutput) return;
      try {
        await call('saveToErpNote', { title: lastTitle, content: lastOutput });
        $('status').textContent = 'Đã lưu vào ERP Note!';
      } catch (e) {
        $('status').textContent = e.message || String(e);
      }
    };
  });
})();
