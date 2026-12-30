import { CreateMLCEngine } from './vendor/web-llm-0.2.89.js';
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
    const result = await engine.chat.completions.create({
      messages: [
        { role: 'system', content: data.system },
        { role: 'user', content: data.text },
      ],
      max_tokens: data.summary ? 420 : 175,
      frequency_penalty: 0.45,
      temperature: data.summary ? 0.2 : 0.7,
      extra_body: { enable_thinking: false },
    });
    const reply = result.choices[0].message.content
      .replace(/<think>[\s\S]*?<\/think>/g, '')
      .replace(/\*\*|^#+\s*/gm, '')
      .trim();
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
