'use strict';

function maskPiiText(raw) {
  let text = String(raw || '');
  let redactedCount = 0;

  const replace = (regex, token) => {
    text = text.replace(regex, () => {
      redactedCount += 1;
      return token;
    });
  };

  replace(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g, '[EMAIL]');
  replace(/(?<!\d)(?:\+?84|0)(?:[\s.-]?\d){8,10}(?!\d)/g, '[SĐT]');
  replace(/(?<!\d)\d{12}(?!\d)/g, '[CCCD]');
  replace(/(?<!\d)\d{9,16}(?!\d)/g, '[SỐ_TK]');

  return { maskedText: text, redactedCount };
}

function extractFaqRuleBased(text) {
  const lines = String(text || '').split(/\r?\n/).map(l => l.trim()).filter(Boolean);
  const faqs = [];
  const insights = [];
  const painRe = /(?:^|[^\p{L}\p{N}])(khó|đau|lo|sợ|đắt|chậm|chưa rõ|thắc mắc|bảo hành|giá|bao nhiêu|như thế nào|có được không)(?=$|[^\p{L}\p{N}])/iu;

  for (let i = 0; i < lines.length; i += 1) {
    const clean = lines[i].replace(/^\[\d{2}:\d{2}\]\s*/, '').replace(/^[^:]{1,30}:\s*/, '');
    if (clean.includes('?')) {
      const next = lines[i + 1] ? lines[i + 1].replace(/^\[\d{2}:\d{2}\]\s*/, '').replace(/^[^:]{1,30}:\s*/, '') : '';
      faqs.push({ q: clean, a: next || '(Bổ sung câu trả lời chuẩn)' });
    }
    if (painRe.test(clean) && insights.length < 6) {
      insights.push(clean.slice(0, 180));
    }
  }
  return { faqs: faqs.slice(0, 8), insights: [...new Set(insights)].slice(0, 6) };
}

function buildShortScriptRuleBased(text, topic = '') {
  const { faqs, insights } = extractFaqRuleBased(text);
  const hook = topic
    ? `Nhiều anh/chị hỏi về ${topic} — đây là câu trả lời nhanh nhất!`
    : (faqs[0] ? faqs[0].q : 'Rất nhiều khách hàng gặp đúng băn khoăn này trước khi chọn giải pháp.');
  const body = insights.length
    ? insights.slice(0, 3).map(s => `- ${s}`).join('\n')
    : '- Nêu đúng vấn đề khách hay hỏi trong cuộc gọi.\n- Giải thích ngắn gọn cách xử lý thực tế.';
  return [
    'HOOK (0–3s):',
    hook,
    '',
    'NỘI DUNG CHÍNH (3–40s):',
    body,
    '',
    'CTA (40–50s):',
    'Nhắn tin trực tiếp để bên em tư vấn đúng trường hợp của anh/chị nhé.',
  ].join('\n');
}

module.exports = { maskPiiText, extractFaqRuleBased, buildShortScriptRuleBased };
