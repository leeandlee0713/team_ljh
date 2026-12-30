import { prompt } from './core.mjs';
export const local = ['127.0.0.1', 'localhost'].includes(location.hostname) && location.port === '47139';
export const modes = {
  browser: '브라우저 AI',
  mixed: '두 모델 교차 토론',
  manual: '채팅방 연결',
  codex: 'PC Codex',
  example: '예시',
};
let worker;
export function stop() {
  if (worker) {
    worker.terminate();
    worker = null;
  }
}
export function ask(room, who, summary, signal, progress) {
  const text = prompt(room, who, '', summary);
  if (room.mode === 'codex') {
    if (!local) throw Error('PC 실행기로 연 사이트에서만 Codex에 연결됩니다.');
    return fetch('./respond', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Team-LJH': 'coach' },
      body: JSON.stringify({ text }),
      signal,
    }).then(async (res) => {
      const data = await res.json();
      if (!res.ok) throw Error(data.error);
      return data.text;
    });
  }
  if (room.mode !== 'browser') throw Error('토론 방식을 선택해 주세요.');
  if (!navigator.gpu)
    throw Error(
      'WebGPU를 사용할 수 없습니다. 데스크톱 Chrome·Edge에서 하드웨어 가속을 켜거나 채팅방 연결을 선택하세요.',
    );
  return new Promise((resolve, reject) => {
    if (!worker) worker = new Worker(new URL('./inference.mjs', import.meta.url), { type: 'module' });
    const cancel = () => {
      stop();
      reject(new DOMException('중단', 'AbortError'));
    };
    signal.addEventListener('abort', cancel, { once: true });
    function finish(error, reply) {
      signal.removeEventListener('abort', cancel);
      if (error) {
        stop();
        reject(Error(error));
      } else resolve(reply);
    }
    worker.onerror = () => finish('AI 실행 모듈을 읽지 못했습니다. 새로고침 후 다시 시도하세요.');
    worker.onmessage = ({ data }) => {
      if (data.progress) return progress(data.progress);
      finish(data.error, data.reply);
    };
    worker.postMessage({ ...compact(room, who, summary), summary });
  });
}

// Small local models need concrete alternatives, separate from observations.
const cues = [
  [
    '첫 압박을 건 상대 둘이 중앙을 막으면 골키퍼를 거쳐 반대편 센터백으로 돌리기',
    '두 공격수가 벌어지면 그 사이에서 수비형 미드필더가 옆으로 몸을 열어 받기',
    '등 뒤에 상대가 붙으면 돌아서지 않고 원터치로 옆에 내주기',
    '상대 공격수 한 명이 골키퍼로 뛰어나오는 상황과 기다리는 상황 비교',
  ],
  [
    '상대가 자기 골문 쪽을 보고 공을 받으면 가까운 선수가 압박하고 다음 선수는 중앙 패스 차단',
    '상대가 앞을 보고 있고 중앙을 막을 동료가 늦으면 따라가지 말고 골문 쪽으로 복귀',
    '공을 빼앗은 상대의 첫 터치 방향과 우리 수비수 뒤에서 뛰는 선수 확인',
    '공을 잃은 직후와 3초 뒤를 비교해 상대가 중앙을 통과하기 전에 두 번째 수비수가 도착했는지 확인',
  ],
  [
    '상대 풀백을 향해 우리 윙어가 안에서 밖으로 접근해 중앙 패스 차단',
    '우리 미드필더가 측면으로 쏠리면 상대의 중앙 침투를 누가 따라갈지 결정',
    '먼 쪽 수비수가 얼마나 안으로 좁혔는지와 상대 반대편 윙어 위치 확인',
    '상대가 중앙과 측면 중 어느 쪽으로 첫 패스를 하는지 두 상황을 비교',
  ],
  [
    '공을 되찾았을 때 전방 동료가 앞을 보고 받으면 빠르게 전진',
    '전방 동료가 등졌고 뒤에 상대가 붙었으면 옆에서 지원해 다시 받기',
    '공을 뺏기 전 패스할 동료가 어느 쪽으로 움직이는지 확인',
    '상대가 달려들 때와 뒤로 물러설 때 첫 패스의 차이 비교',
  ],
  [
    '코너킥 때 상대가 전방에 남겨 둔 공격수와 중앙 통로를 함께 관리',
    '수비수 둘이 첫 공으로 동시에 뛰어나가면 뒤 공간에 남는 위험',
    '상대가 걷어낸 순간 두 번째 공을 먼저 받을 선수 확인',
    '상대가 첫 공을 따내 측면으로 역습할 때 중앙으로 복귀하는 순서 연습',
  ],
  [
    '선수에게 가능한 두 가지 선택을 먼저 묻기',
    '코치가 매번 멈춰 세우면 선수가 직접 판단할 기회가 줄어드는 문제',
    '선수가 선택 직전 고개를 돌려 무엇을 확인했는지 질문',
    '같은 상황을 다시 시도하게 한 후 자기 말로 선택 이유를 설명하게 하기',
  ],
];
function compact(r, who, summary) {
  const history = r.turns
    .slice(summary ? -9 : -1)
    .map((t) => (r.crew.find((c) => c.id === t.by)?.name || '감독') + ' — ' + t.text.slice(0, 210))
    .join('\n');
  const question = [
    r.title,
    r.turns
      .filter((t) => t.by === -1)
      .at(-1)
      ?.text.slice(0, 300),
    r.context.slice(0, 330),
    r.style.slice(0, 170),
    ...(r.principles || []),
  ]
    .filter(Boolean)
    .join('\n');
  if (summary)
    return {
      system:
        '한국어 축구 코치 회의록을 작성한다. 합의되지 않은 의견은 제안으로 적는다. 주어진 대화 외의 내용을 만들지 않는다.',
      text:
        question +
        '\n' +
        history +
        '\n토론을 한국어 JSON 객체로 요약하세요. 각 값은 간단한 한 문장입니다. 필드 이름은 핵심 원칙, 적용 신호, 구체적인 행동, 반론과 예외, 현장에서 확인할 질문입니다.',
    };
  const coach = r.crew.find((c) => c.id === who),
    end = r.crew[0].id === who && history && r.turns.at(-1).by !== -1;
  const task = end
    ? '논의를 마치면서 어떤 경우에 다른 선택을 할지 결정해 주세요.'
    : history
      ? '앞선 의견을 보완하거나 반박해 주세요.'
      : '선수 한 명이 해야 할 행동과 그 이유를 말하세요.';
  const related = [
    /빌드업|압박|투톱|후방|전진|전개/,
    /압박|잃|탈취|역습|전환/,
    /풀백|측면|윙어|커버/,
    /전환|전진|되찾|탈취|패스/,
    /코너|세트피스/,
    /유소년|지도|수업|코칭/,
  ];
  const idea = related[r.phase].test(r.title) ? cues[r.phase][who] : null;
  return {
    previous: r.turns.slice(-3).map((t) => t.text.slice(0, 360)),
    retry:
      question +
      '\n이 상황에서 ' +
      (idea || coach.lens) +
      '에 관해 전과 다른 구체적인 행동을 한 문장으로 제안하세요.',
    system:
      '당신은 축구팀의 ' +
      coach.role +
      '입니다. ' +
      coach.lens +
      ' 코치 회의에서 동료에게 공손하게 말합니다. 짧고 쉬운 한국어 두 문장으로 대답합니다. 이름, 설명문, 소제목은 쓰지 않습니다. 실제로 보지 못한 장면은 가정으로 말합니다.',
    text:
      '감독 질문 — ' +
      question +
      '\n' +
      history +
      '\n' +
      task +
      (idea
        ? '\n논의할 전술 후보 — ' +
          (end ? cues[r.phase].slice(0, 2).join(' 또는 ') : idea) +
          '\n질문에 맞는 전술만 골라 구체적으로 설명해 주세요.'
        : ''),
  };
}
