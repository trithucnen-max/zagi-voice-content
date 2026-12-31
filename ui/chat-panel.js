'use strict';
(function () {
  window.zagi.ready(() => {
    document.getElementById('pRun').onclick = async () => {
      const text = document.getElementById('pText').value.trim();
      if (!text) return;
      const res = await window.zagi.backend.call('extractFaq', { text, maskPii: true, useAi: false });
      document.getElementById('pOut').textContent = (res.faqs || []).map(f => `• ${f.q}`).join('\n') || 'Không thấy câu hỏi rõ ràng.';
    };
  });
})();
