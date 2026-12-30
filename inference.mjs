import { CreateMLCEngine } from './vendor/web-llm-0.2.89.js';
import { labels } from './core.mjs';
const format = {
  type: 'json_object',
  schema: JSON.stringify({
    type: 'object',
    properties: Object.fromEntries(labels.map((k) => [k, { type: 'string' }])),
    required: labels,
    additionalProperties: false,
  }),
};
let engine;
self.onmessage = async ({ data }) => {
  try {
    if (!engine) {
      const adapter = await navigator.gpu?.requestAdapter();
      if (!adapter) throw Error('gpu');
      const model = 'Qwen3.5-2B-q4' + (adapter.features.has('shader-f16') ? 'f16' : 'f32') + '_1-MLC';
      engine = await CreateMLCEngine(model, {
        initProgressCallback: (r) =>
          self.postMessage({ progress: 'AI 준비 중 · ' + Math.round(r.progress * 100) + '%' }),
      });
    }
    self.postMessage({ progress: data.summary ? '쟁점 정리 중' : '답변 작성 중' });
    const generate = async (content) =>
      engine.chat.completions.create({
        messages: [
          { role: 'system', content: data.system },
          { role: 'user', content },
        ],
        max_tokens: data.summary ? 640 : 138,
        ...(data.summary ? { response_format: format } : {}),
        frequency_penalty: 0.25,
        temperature: data.summary ? 0.1 : 0.45,
        extra_body: { enable_thinking: false },
      });
    const clean = (result) =>
      result.choices[0].message.content
        .replace(/<think>[\s\S]*?<\/think>/g, '')
        .replace(/\*\*|^#+\s*/gm, '')
        .trim();
    let reply = clean(await generate(data.text));
    if (!data.summary) {
      const normalized = (s) => s.replace(/[^가-힣0-9a-z]/gi, '');
      const before = normalized((data.previous || []).join(' '));
      const fresh = (s) =>
        !/등짐|등지자|무조건|승률을 극대화|동료에게 말|이름을 쓰지|이전술|직전 발언|라는 지침/.test(s) &&
        !(normalized(s).length >= 12 && before.includes(normalized(s)));
      const unique = (s) =>
        [
          ...new Set(
            s
              .split(/(?<=[.!?])\s+|\n+/)
              .map((t) => t.trim())
              .filter(fresh),
          ),
        ]
          .slice(0, 3)
          .join(' ');
      reply = unique(reply);
      if (reply.length < 12 && data.retry) {
        const alternative = clean(await generate(data.retry));
        reply = unique(alternative) || reply;
      }
    }
    if (data.summary) {
      const payload = JSON.parse(reply);
      reply = labels.map((k) => k + '|' + String(payload[k] || '미확인').replace(/\s+/g, ' ')).join('\n');
    }
    if (!reply || !/[가-힣]/.test(reply)) throw Error('language');
    self.postMessage({ reply });
  } catch (e) {
    console.error(e.name, e.message?.slice(0, 160));
    self.postMessage({
      error:
        e.message === 'language'
          ? '한국어 응답을 확인하지 못했습니다. 다시 시도하세요.'
          : !engine
            ? 'AI를 불러오지 못했습니다. WebGPU, 저장 공간과 모델 다운로드 연결을 확인하거나 채팅방 연결을 선택하세요.'
            : '생성을 마치지 못했습니다. 글을 줄여 재시도하거나 채팅방 연결을 선택하세요.',
    });
  }
};
