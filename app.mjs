import { reviewFlags } from './core.mjs';
import {
  blank,
  speakerMode,
  phases,
  suggest,
  labels,
  createRoom,
  valid,
  demo,
  now,
  id,
  prompt,
  parseNotes,
  savePage,
} from './core.mjs';
import { icon as I, face, portraits, diagram } from './visual.mjs';
import { ask, local, modes } from './engine.mjs';
const $ = (s) => document.querySelector(s),
  main = $('#main'),
  modal = $('#modal'),
  key = 'team_ljh:v1';
const esc = (v) =>
  String(v ?? '').replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
  );
const date = (t) => new Date(t).toLocaleDateString('ko-KR', { month: 'long', day: 'numeric' });
const bt = (a, t, cl = 'btn', label = '') =>
  `<button type="button" class="${cl}" data-do="${a}" ${label ? 'aria-label="' + esc(label) + '" title="' + esc(label) + '"' : ''}>${t}</button>`;
const find = (k, x) => db[k].find((r) => r.id === x);
const pick = (items, current) =>
  items.map((s, i) => `<option value="${i}" ${i === current ? 'selected' : ''}>${s}</option>`).join('');
let db = blank(),
  fault = false,
  warning = '',
  filter = -1,
  query = '',
  active = null,
  timer,
  draft = { title: '', phase: 0, context: '' },
  chosen = local ? 'codex' : 'browser';
try {
  const data = localStorage.getItem(key);
  if (data) {
    const parsed = JSON.parse(data);
    if (!valid(parsed)) throw Error();
    db = parsed;
  }
} catch {
  fault = true;
}
function flash(msg) {
  const t = $('#toast');
  (modal.open ? modal : document.body).append(t);
  t.textContent = msg;
  t.hidden = false;
  clearTimeout(timer);
  timer = setTimeout(() => (t.hidden = true), 3400);
}
function save() {
  try {
    if (fault || !valid(db)) throw Error();
    localStorage.setItem(key, JSON.stringify(db));
    return true;
  } catch {
    warning = '저장하지 못했습니다. 설정에서 백업을 내려받으세요.';
    flash(warning);
    return false;
  }
}
function show(h, html, wide = false) {
  if (modal.contains($('#toast'))) document.body.append($('#toast'));
  modal.className = wide ? 'wide' : '';
  modal.innerHTML = `<div class="pophead"><h2>${h}</h2>${bt('close', I('X'), 'square', '닫기')}</div><div class="popbody">${html}</div>`;
  if (!modal.open) modal.showModal();
  modal.scrollTop = 0;
}
modal.addEventListener('close', () => {
  if (modal.contains($('#toast'))) document.body.append($('#toast'));
});
modal.addEventListener('click', (e) => {
  if (e.target === modal) modal.close();
});
function route() {
  const [section = 'home', idx] = location.hash.slice(1).split('/');
  return [section || 'home', idx];
}
function go(x) {
  if (location.hash === '#' + x) render();
  else location.hash = x;
}
window.addEventListener('hashchange', () => {
  modal.close();
  query = '';
  filter = -1;
  render();
  window.scrollTo(0, 0);
});
const nav = [
  ['home', '회의실', 'MessagesSquare'],
  ['rooms', '토론 기록', 'History'],
  ['book', '축구 교재', 'BookOpen'],
  ['model', '게임모델', 'Waypoints'],
];
function render() {
  const [k, x] = route();
  const current = k === 'demo' ? 'rooms' : k;
  $('#header').innerHTML = `<div class="wrap top">
 <a class="brand" href="#home"><img src="./mark.svg" width="32" height="32" alt="">TEAM LJH</a>
 <nav>${nav.map(([a, t, i]) => `<a href="#${a}" ${a === current ? 'aria-current="page"' : ''}>${I(i, 18)}${t}</a>`).join('')}</nav>
 <div class="tools">${bt('crew', I('Users', 18) + ' 코치진', 'pill')}${bt('settings', I('Settings2', 21), 'square', '설정 및 백업')}</div></div>`;
  const r = nav.some((n) => n[0] === k && k !== 'home') && x ? find(k, x) : null;
  main.innerHTML =
    (fault
      ? '<div class="notice">저장본을 확인할 수 없습니다. 원본을 보호하기 위해 덮어쓰기를 중지했습니다. 설정에서 원본을 내려받으세요.</div>'
      : '') +
    (warning ? `<div class="notice">${esc(warning)}</div>` : '') +
    (active && r !== active.room
      ? `<a class="notice" href="#rooms/${active.room.id}">${I('Activity', 18)} 토론 진행 중 · ${esc(active.room.title)} ${I('ArrowRight', 16)}</a>`
      : '') +
    (k === 'demo'
      ? discussion(demo)
      : r
        ? k === 'rooms'
          ? discussion(r)
          : article(k, r)
        : k === 'home' || !nav.some((n) => n[0] === k)
          ? home()
          : library(k));
}
function listRow(r, k) {
  const sample = r === demo;
  return `<a class="listrow" href="#${sample ? 'demo' : k + '/' + r.id}">${diagram(r.phase)}
 <div class="grow"><div class="meta">${sample ? '<em>예시</em>' : ''}${phases[r.phase]}<i></i>${k === 'rooms' ? r.turns.length + '개 발언' : k === 'book' ? '교재' : '채택한 원칙'}${!sample && db.book.some((b) => b.room === r.id) ? '<i></i>교재 수록' : ''}</div><h3>${esc(r.title)}</h3></div>
 ${sample ? '' : `<time>${date(r.updated)}</time>`}${I('ChevronRight', 18)}</a>`;
}
function home() {
  const crew = db.selected.map((n) => db.staff[n]);
  const sections = [
    ['BookOpen', '축구 교재', 'book'],
    ['Waypoints', '게임모델', 'model'],
  ];
  return `<section class="board">
 <div class="intro"><div class="eyebrow"><span></span>FOOTBALL COLORS &nbsp; / &nbsp; DEEP</div>
 <h1>코치 회의실</h1>
 <p>주제를 던지고, 코치진과 나만의 경기 원칙을 만들어 보세요.</p></div>
 <form id="compose" class="compose">
 <div class="composeTop"><select aria-label="경기 국면" id="phase">${pick(phases, draft.phase)}</select>
 ${bt('context', I('Plus', 15) + (draft.context ? '상황 수정' : '상황 추가'), 'subtle')}</div>
 <textarea id="topic" required maxlength="300" rows="2" placeholder="${esc(suggest[draft.phase][0])}" aria-label="토론 주제">${esc(draft.title)}</textarea>
 <div class="composeBottom">
 ${bt('crew', portraits(crew) + `<span>${crew.length}명</span>` + I('ChevronDown', 15), 'crewbtn', '참여 코치 선택')}
 <button type="submit" class="btn primary">토론 시작 ${I('ArrowRight', 18)}</button></div>
 </form></section>
 <div class="suggest"><b>${I('Lightbulb', 18)}추천 주제</b>${['투톱 압박 탈출', '재압박 중단 시점', '측면 압박과 커버', '공 탈취 후 첫 패스', '코너킥 역습 대비', '유소년 코칭'].map((t, i) => bt('seed:' + i, t, 'chip')).join('')}</div>
 <div class="homegrid"><section class="panel"><div class="row heading"><h2>최근 토론</h2><a class="more" href="#rooms">전체 보기 ${I('ChevronRight', 15)}</a></div>
 ${[...db.rooms.slice(0, 3), ...(db.rooms.length < 3 ? [demo] : [])].map((r) => listRow(r, 'rooms')).join('')}
 ${db.rooms.length ? '' : `<div class="hint">예시에서 코치진의 대화와 회의 정리 방식을 확인해 보세요.</div>`}</section>
 <section class="panel"><div class="row heading"><h2>나의 기록</h2>${bt('settings', I('Database', 15) + ' 관리', 'more')}</div>
 ${sections.map(([i, t, k]) => `<a class="metric ${k}" href="#${k}"><span class="stamp">${I(i, 21)}</span>${t}<b>${db[k].length}<small>${k === 'book' ? '장' : '개'}</small></b>${I('ChevronRight', 17)}</a>`).join('')}</section></div>`;
}
function library(k) {
  const title = nav.find((n) => n[0] === k)[1];
  return `<section class="page"><div class="row"><h1>${title}</h1><div class="actions">${db[k].length ? bt('collection', I('Download', 18), 'square', '전체 문서 저장') : ''}${k === 'rooms' ? '<a class="btn primary" href="#home">새 토론</a>' : bt('new:' + k, I('Plus', 17) + (k === 'book' ? '새 장' : '원칙 추가'), 'btn primary')}</div></div>
 ${k === 'model' ? `<div class="vision"><div class="row"><b>나의 축구 철학</b>${bt('vision', I('Pencil', 16) + ' 편집', 'more')}</div><p class="lines">${esc(db.style || '우리 팀이 어떤 축구를 할지 한 문장으로 정해 보세요.')}</p></div>` : ''}
 <label class="search">${I('Search', 18)}<input id="search" type="search" placeholder="제목과 내용 검색" value="${esc(query)}"></label>
 <div class="filters">${['전체', ...phases].map((t, i) => bt('filter:' + (i - 1), t, 'chip' + (filter === i - 1 ? ' on' : ''))).join('')}</div>
 <section class="panel results">${results(k)}</section></section>`;
}
function results(k) {
  const q = query.toLowerCase();
  const source = k === 'rooms' ? [...db.rooms, demo] : db[k];
  const items = source.filter(
    (r) =>
      (filter === -1 || r.phase === filter) &&
      [r.title, r.body, r.context, ...r.notes, ...(r.turns || []).map((t) => t.text)]
        .join(' ')
        .toLowerCase()
        .includes(q),
  );
  if (!items.length)
    return `<div class="empty">${I(k === 'model' ? 'Waypoints' : 'BookOpen', 29)}<p>${query || filter !== -1 ? '일치하는 기록이 없습니다.' : k === 'book' ? '토론을 정리한 뒤 교재에 한 장씩 추가하세요.' : '검토한 원칙을 직접 채택하면 이곳에 모입니다.'}</p>${query || filter !== -1 ? bt('reset', '전체 보기') : '<a href="#home" class="btn">회의실로</a>'}</div>`;
  if (k === 'rooms' || filter !== -1) return items.map((r) => listRow(r, k)).join('');
  return phases
    .map((p, i) => {
      const rows = items.filter((r) => r.phase === i);
      return rows.length
        ? `<h3 class="chapter">${p} <span>${rows.length}</span></h3>${rows.map((r) => listRow(r, k)).join('')}`
        : '';
    })
    .join('');
}
const dl = (notes) => labels.map((l, i) => `<dt>${l}</dt><dd>${esc(notes[i] || '미정')}</dd>`).join('');
function article(k, r) {
  const related = k === 'model' && find('book', r.book),
    source = find('rooms', r.room);
  return `<article class="page narrow">
 <a class="back" href="#${k}">${I('ArrowLeft', 17)} ${k === 'book' ? '축구 교재' : '게임모델'}</a>
 <div class="paper panel"><div class="row"><div class="meta">${phases[r.phase]}<i></i>${date(r.updated)} 수정</div>
 <div class="actions">${bt('edit', I('Pencil', 16) + ' 편집', 'more') + bt('delete', I('Trash2', 17), 'square', '삭제')}</div></div>
 <h1>${esc(r.title)}</h1>${r.body ? `<p class="lines">${esc(r.body)}</p>` : ''}<dl>${dl(r.notes)}</dl>
 <div class="actions">${k === 'book' ? adopt(r) : ''}${bt('reopen', '다시 토론') + bt('md', I('Download', 16) + ' 문서 저장')}${r.versions.length ? bt('history', '수정 이력 ' + r.versions.length) : ''}</div>
 ${related ? `<a class="ref" href="#book/${related.id}">교재 · ${esc(related.title)} ${I('ArrowUpRight', 16)}</a>` : ''}
 ${source ? `<a class="ref" href="#rooms/${source.id}">원문 토론 · ${esc(source.title)} ${I('ArrowUpRight', 16)}</a>` : ''}</div></article>`;
}
function adopt(r) {
  const prev = db.model.find((x) => x.book === r.id);
  return prev
    ? `<a class="btn primary" href="#model/${prev.id}">채택한 원칙 보기</a>`
    : bt('adopt', '게임모델로 채택', 'btn primary');
}
function discussion(r) {
  const sample = r === demo,
    busy = active?.room === r,
    chapter = db.book.find((b) => b.room === r.id);
  const byid = (n) => r.crew.find((c) => c.id === n);
  return `<div class="page meeting">
 <a class="back" href="#rooms">${I('ArrowLeft', 17)} 토론 기록</a>
 <div class="row"><div class="meta">${phases[r.phase]}<i></i>${modes[r.mode]}<i></i>${r.crew.length}명</div>
 <div class="actions">${sample ? '' : bt('switch', '방식 변경', 'more') + bt('md', I('Download', 18), 'square', '회의록 저장') + bt('delete', I('Trash2', 17), 'square', '토론 삭제')}</div></div>
 <h1>${esc(r.title)}</h1><p class="context lines">${esc(r.context)}</p>${r.principles?.length ? '<details class="context"><summary>참고한 게임모델 원칙</summary>' + r.principles.map((t) => '<p>' + esc(t) + '</p>').join('') + '</details>' : ''}
 <div class="split"><section class="panel feed">
 <div class="row heading"><h2>코치진 대화</h2>${portraits(r.crew)}</div>
 ${r.turns.map((t) => `<div class="turn">${t.by === -1 ? '<span class="boss">' + I('UserRound') + '</span>' : face(t.by, 42)}<div><b>${esc(byid(t.by)?.name || '감독')}</b><small>${esc(byid(t.by)?.role || '질문')} · ${esc(t.source)}</small><p class="lines">${esc(t.text)}</p>${t.by !== -1 && reviewFlags(r, t.text) ? '<small class="flag">' + reviewFlags(r, t.text) + '</small>' : ''}</div></div>`).join('')}
 ${r.turns.length || busy ? '' : '<p class="empty">첫 의견을 기다리고 있습니다.</p>'}
 ${busy ? `<div class="working"><span></span><b id="progress">${esc(active.status)}</b>${bt('stop', '중단', 'btn')}</div>` : ''}
 ${
   sample
     ? bt('reopen', '이 주제로 토론하기', 'btn primary')
     : busy
       ? ''
       : `<form id="follow"><textarea id="question" maxlength="600" placeholder="감독의 추가 질문 또는 반론을 적어보세요" rows="2" aria-label="추가 질문"></textarea>
 <div class="actions">${bt('manual', '발언 추가')}<button class="btn primary">${r.mode === 'manual' ? '질문 등록' : r.turns.length ? '토론 이어가기' : '토론 시작'} ${I('Send', 16)}</button></div></form>`
 }
 </section>
 <aside class="panel summary"><div class="row heading"><h2>회의 정리</h2>${sample ? '' : bt('notes', I('Pencil', 16) + ' 편집', 'more')}</div>
 ${!sample && r.notes.some(Boolean) ? '<p class="hint">AI의 제안입니다. 반례와 실제 경기 근거를 확인한 뒤 채택하세요.</p>' : ''}
 ${r.notes.some(Boolean) ? `<dl>${dl(r.notes)}</dl>` : '<p class="hint">토론을 마치면 쟁점과 적용 조건을 정리합니다. 채택 여부는 감독이 결정합니다.</p>'}
 ${
   sample
     ? '<p class="hint">가상 토론입니다. 내 기록에는 포함되지 않습니다.</p>'
     : busy
       ? ''
       : `<div class="actions">${r.turns.length ? (r.mode === 'manual' ? bt('externalSummary', '요약 요청') : bt('summarize', r.notes.some(Boolean) ? '다시 정리' : 'AI로 정리')) : ''}
 ${chapter ? `<a class="btn primary" href="#book/${chapter.id}">교재 보기</a>` : bt('chapter', I('BookOpen', 16) + ' 교재에 추가', 'btn primary')}</div>`
 }
 </aside></div></div>`;
}

function form(title, content, submit, handler, wide = false) {
  show(
    title,
    `<form id="dialogForm">${content}<div class="foot">${bt('close', '취소')}<button class="btn primary" type="submit">${submit}</button></div></form>`,
    wide,
  );
  $('#dialogForm').onsubmit = (e) => {
    e.preventDefault();
    handler(new FormData(e.currentTarget), e.currentTarget);
  };
}
const input = (label, name, v = '', rows = 0, required = false, max = 5000) =>
  `<label class="field"><span>${label}</span>${rows ? `<textarea name="${name}" rows="${rows}" maxlength="${max}" ${required ? 'required' : ''}>${esc(v)}</textarea>` : `<input name="${name}" value="${esc(v)}" maxlength="${max}" ${required ? 'required' : ''}>`}</label>`;
const noteFields = (r, model = false) =>
  labels.map((l, i) => input(l, 'n' + i, r?.notes[i], 2, model && i === 0)).join('');
const notesFrom = (f) => labels.map((_, i) => f.get('n' + i).trim());
function editPage(k, p = {}, source = null) {
  const isModel = k === 'model',
    copy = source || p;
  const title = p.id ? '내용 수정' : isModel ? '게임모델에 원칙 채택' : '교재에 새 장 추가';
  const r = route()[0];
  const fromBook = r === 'book' && source;
  form(
    title,
    input(isModel ? '원칙 이름' : '장 제목', 'title', copy.title || '', 0, true, 300) +
      `<label class="field"><span>국면</span><select name="phase">${pick(phases, copy.phase ?? 0)}</select></label>` +
      input(
        isModel ? '채택 이유와 감독 메모' : '본문 · 개념, 맥락, 근거와 사례',
        'body',
        copy.body || copy.context || '',
        4,
        false,
        20000,
      ) +
      noteFields(copy.notes ? copy : null, isModel) +
      (source
        ? '<p class="hint">현재 내용을 복사하고 원문 링크를 남깁니다. 이후 수정은 따로 보관됩니다.</p>'
        : ''),
    isModel && !p.id ? '원칙 채택' : '저장',
    (f) => {
      const title = f.get('title').trim(),
        body = f.get('body').trim(),
        notes = notesFrom(f);
      if (!title || (isModel && !notes[0]) || (!isModel && !body && !notes.some(Boolean)))
        return flash('제목과 내용을 입력하세요.');
      const saved = savePage(db, k, {
        id: p.id,
        title,
        body,
        notes,
        phase: Number(f.get('phase')),
        room: p.room || source?.room || (!fromBook && source?.id) || '',
        book: p.book || (fromBook ? source.id : ''),
      });
      save();
      modal.close();
      go(k + '/' + saved.id);
    },
    true,
  );
}
function crewSetup() {
  form(
    '참여 코치 선택',
    `<p class="help">두 명 이상 선택하세요. 각 역할의 이름과 관점을 바꿀 수 있습니다.</p>
 ${db.staff.map((c) => `<div class="crewline"><label><input type="checkbox" name="crew" value="${c.id}" ${db.selected.includes(c.id) ? 'checked' : ''}>${face(c.id, 38)}<span>${esc(c.name)}<small>${esc(c.role)}</small></span></label>${bt('person:' + c.id, I('Pencil', 16), 'square', c.name + ' 편집')}</div>`).join('')}`,
    '선택 완료',
    (f) => {
      const next = f.getAll('crew').map(Number);
      if (next.length < 2) return flash('최소 두 명을 선택하세요.');
      db.selected = next;
      save();
      modal.close();
      render();
    },
  );
}
function modeSelect(r) {
  const choices = [...(local ? ['codex', 'mixed'] : []), 'browser', 'manual'];
  let option = r?.mode || chosen;
  if (!choices.includes(option)) option = chosen;
  const desc = {
    mixed:
      '첫 코치는 PC Codex, 다음 코치는 브라우저의 Qwen3.5 2B로 번갈아 답합니다. 정리는 Codex가 맡습니다. 아래 두 방식의 사용량과 전송 범위가 적용됩니다.',
    codex:
      '이 PC에서 로그인한 Codex에 주제와 앞선 대화를 전달합니다. 코치마다 새 요청을 보내며 계정 사용량이 차감될 수 있습니다.',
    browser:
      '이 기기에서 Qwen3.5 2B가 코치별로 답합니다. 첫 실행에 1GB 이상을 내려받습니다. WebGPU 지원과 충분한 여유 공간이 필요합니다.',
    manual: '이전 발언을 포함한 질문을 복사해 다른 AI 채팅방에 보내세요. 답변을 붙여 넣어 토론을 이어갑니다.',
  };
  const principles = r ? [] : db.model.filter((p) => p.phase === draft.phase || p.phase === 5).slice(0, 3);
  form(
    '토론 방식',
    choices
      .map(
        (m) =>
          `<label class="choice"><input type="radio" name="mode" value="${m}" ${m === option ? 'checked' : ''}><span><b>${modes[m]}</b><p>${desc[m]}</p></span></label>`,
      )
      .join('') +
      (principles.length
        ? '<label class="use-model"><input type="checkbox" name="use"> 같은 국면의 최근 원칙 ' +
          principles.length +
          '개를 토론에 포함</label>'
        : '') +
      '<p class="hint">브라우저 AI와 PC Codex 단독 모드는 한 모델이 역할을 나눠 답합니다. 선수 실명과 민감한 정보를 입력하지 마세요.</p>',
    r ? '방식 변경' : '시작하기',
    (f) => {
      chosen = f.get('mode');
      modal.close();
      if (r) {
        r.mode = chosen;
        touch(r);
        render();
        return;
      }
      const room = createRoom(db, draft.title, draft.phase, draft.context, chosen);
      if (f.has('use')) room.principles = principles.map((p) => p.notes[0].slice(0, 120));
      db.rooms.unshift(room);
      save();
      draft = { title: '', phase: 0, context: '' };
      history.pushState(null, '', '#rooms/' + room.id);
      render();
      window.scrollTo(0, 0);
      if (chosen === 'manual') manual(room);
      else run(room);
    },
  );
}
function touch(r) {
  r.updated = now();
  db.rooms.sort((a, b) => b.updated.localeCompare(a.updated));
  save();
}
function manual(r) {
  const last = r.turns.at(-1)?.by;
  const order = [...r.crew, { id: -1, name: '감독', role: '내 의견' }];
  const index = (r.crew.findIndex((c) => c.id === last) + 1) % r.crew.length;
  form(
    '발언 추가',
    `<label class="field"><span>발언자</span><select name="who">${order.map((c, i) => `<option value="${c.id}" ${index === i ? 'selected' : ''}>${esc(c.name)} · ${esc(c.role)}</option>`).join('')}</select></label>
 <div id="relay"><p class="help">질문을 복사해 해당 AI에 보내고, 답변을 아래에 붙여 넣으세요. 다른 채팅방을 자동으로 읽지 않습니다.</p>
 <details><summary>전달할 질문 미리 보기</summary><textarea id="relayText" aria-label="전달할 질문" readonly rows="7"></textarea></details>
 ${bt('copy', I('Copy', 16) + ' 질문 복사')}${input('출처 · 모델 또는 채팅방 이름', 'source', '', 0, false, 60)}</div>${input('발언 내용', 'answer', '', 5, true, 8000)}`,
    '대화에 추가',
    (f) => {
      const text = f.get('answer').trim();
      if (!text) return;
      const by = Number(f.get('who'));
      r.turns.push({
        by,
        text,
        source: by === -1 ? '직접 입력' : f.get('source').trim() || '외부 답변',
        at: now(),
      });
      touch(r);
      modal.close();
      render();
      toLast();
    },
  );
  const sel = $('[name="who"]');
  sel.onchange = () => {
    const n = Number(sel.value);
    $('#relay').hidden = n === -1;
    if (n !== -1) $('#relayText').value = prompt(r, n);
  };
  sel.onchange();
}
function toLast() {
  main.querySelector('.working, #follow')?.scrollIntoView({ block: 'nearest' });
}
async function run(r, summary = false) {
  if (active) return flash('진행 중인 토론이 있습니다.');
  if (['codex', 'mixed'].includes(r.mode) && !local) return modeSelect(r);
  if (!['codex', 'browser', 'mixed'].includes(r.mode)) return manual(r);
  const job = { room: r, status: '준비 중', ctrl: new AbortController() };
  active = job;
  const paint = () => {
    if (route()[1] === r.id) {
      render();
      if (!summary) toLast();
    }
  };
  let failure = '';
  try {
    const speakers = summary ? [null] : [...r.crew, r.crew[0]];
    for (const [idx, c] of speakers.entries()) {
      job.ctrl.signal.throwIfAborted();
      const prefix = c ? c.name + ' · ' + (idx + 1) + '/' + speakers.length : '회의 정리';
      job.status = prefix;
      paint();
      const mode = speakerMode(r, c?.id);
      const reply = await ask({ ...r, mode }, c?.id, summary, job.ctrl.signal, (p) => {
        job.status = prefix + ' · ' + p;
        const el = $('#progress');
        if (el) el.textContent = job.status;
      });
      job.ctrl.signal.throwIfAborted();
      if (summary) r.notes = parseNotes(reply);
      else
        r.turns.push({ by: c.id, text: reply, source: mode === 'browser' ? 'Qwen3.5 2B' : 'Codex', at: now() });
      touch(r);
    }
  } catch (e) {
    if (!job.ctrl.signal.aborted) failure = e.message || '요청에 실패했습니다.';
  } finally {
    active = null;
    render();
    if (route()[1] === r.id && !summary) toLast();
  }
  if (failure)
    show(
      '토론을 잠시 멈췄습니다',
      `<p>${esc(failure)}</p><p class="hint">받은 발언은 유지됩니다. 토론 방식을 바꿔서 이어갈 수 있습니다.</p>${bt('close', '확인', 'btn primary')}`,
    );
  else if (!summary && !job.ctrl.signal.aborted && !r.notes.some(Boolean)) await run(r, true);
}
function download(filename, body, type) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([body], { type }));
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}
function doc(r) {
  const parts = ['# ' + r.title, phases[r.phase], r.body || r.context || ''];
  if (r.turns)
    parts.push(
      ...r.turns.map(
        (t) =>
          '**' + (r.crew.find((c) => c.id === t.by)?.name || '감독') + '** · ' + t.source + '\n\n' + t.text,
      ),
    );
  parts.push(...r.notes.map((v, i) => '## ' + labels[i] + '\n\n' + (v || '미정')));
  return parts.join('\n\n');
}
function settings() {
  show(
    '설정 및 백업',
    `<div class="prose"><h3>개인 보관함</h3><p>토론 ${db.rooms.length}건 · 교재 ${db.book.length}장 · 게임모델 ${db.model.length}개</p>
 <p>이 브라우저에만 저장합니다. 브라우저 데이터 삭제, 시크릿 창 종료, 기기 변경 전에 백업하세요. 같은 출처의 사이트가 저장소를 공유하며 백업 파일은 암호화되지 않습니다.</p></div>
 <div class="actions">${bt('backup', I('Download', 16) + ' 백업 저장', 'btn primary') + bt('restore', I('Upload', 16) + ' 복원')}<input type="file" hidden id="file" accept=".json,application/json"></div>
 <div class="prose"><h3>코치진과 토론하기</h3><p>브라우저 AI는 이 기기에서 모델을 실행합니다. 채팅방 연결은 원하는 모델의 답변을 직접 옮깁니다. PC 실행기를 사용하면 로그인된 Codex로 토론할 수도 있습니다.</p>
 <p>AI 발언은 역할극이며 경기에서 확인된 사실과 다를 수 있습니다. 게임모델로 채택하기 전에 근거를 확인하세요.</p></div>
 <a class="ref" href="https://github.com/leeandlee0713/team_ljh#readme" target="_blank" rel="noopener noreferrer">PC 실행 방법과 사용 안내 ${I('ExternalLink', 15)}</a>`,
  );
  $('#file').onchange = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    try {
      if (file.size > 12e6) throw Error();
      const next = JSON.parse(await file.text());
      if (!valid(next)) throw Error();
      if (active) return flash('토론을 먼저 중단하세요.');
      if (
        !confirm(
          '백업의 토론 ' +
            next.rooms.length +
            '건, 교재 ' +
            next.book.length +
            '장, 원칙 ' +
            next.model.length +
            '개로 현재 내용을 교체합니다. 기존 기록은 먼저 백업하세요. 계속할까요?',
        )
      )
        return;
      localStorage.setItem(key, JSON.stringify(next));
      db = next;
      warning = '';
      fault = false;
      draft = { title: '', phase: 0, context: '' };
      modal.close();
      go('home');
      flash('복원을 완료했습니다.');
    } catch {
      flash('복원하지 못했습니다. 파일 형식과 여유 공간을 확인하세요.');
    }
  };
}

main.addEventListener('input', (e) => {
  const field = e.target;
  if (field.id === 'search') {
    query = field.value;
    $('.results').innerHTML = results(route()[0]);
  }
  if (field.id === 'topic') draft.title = field.value;
  if (field.id === 'phase') {
    draft.phase = Number(field.value);
    $('#topic').placeholder = suggest[draft.phase][0];
  }
});
main.addEventListener('submit', (e) => {
  e.preventDefault();
  if (active) return flash('다른 토론이 진행 중입니다.');
  if (e.target.id === 'compose') {
    draft.title = $('#topic').value.trim();
    draft.phase = Number($('#phase').value);
    if (!draft.title) {
      $('#topic').focus();
      return flash('토론 주제를 입력하세요.');
    }
    modeSelect();
  }
  if (e.target.id === 'follow') {
    const r = find('rooms', route()[1]),
      text = $('#question').value.trim();
    if (text) {
      r.turns.push({ by: -1, text, source: '직접 입력', at: now() });
      touch(r);
      render();
    }
    if (r.mode === 'manual') manual(r);
    else run(r);
  }
});
document.addEventListener('click', async (e) => {
  const hit = e.target.closest('[data-do]');
  if (!hit) return;
  const [a, n] = hit.dataset.do.split(':'),
    i = Number(n),
    [k, x] = route(),
    r = k === 'demo' ? demo : x && find(k, x);
  if (
    active &&
    active.room === r &&
    !['stop', 'md', 'settings', 'backup', 'close', 'restore', 'crew', 'person'].includes(a)
  )
    return flash('토론을 먼저 중단하세요.');
  switch (a) {
    case 'close':
      modal.close();
      break;
    case 'settings':
      settings();
      break;
    case 'crew':
      crewSetup();
      break;
    case 'person': {
      const c = db.staff[i],
        selected = new FormData($('#dialogForm')).getAll('crew').map(Number);
      form(
        '코치 편집',
        input('이름', 'name', c.name, 0, true, 24) +
          input('담당 역할', 'role', c.role, 0, true, 25) +
          input('토론에서 맡을 관점', 'lens', c.lens, 4, true, 300) +
          '<p class="hint">새 토론부터 적용됩니다.</p>',
        '저장',
        (f) => {
          const fields = Object.fromEntries(f);
          if (Object.values(fields).some((v) => !v.trim())) return flash('빈칸을 채워주세요.');
          Object.assign(c, fields);
          save();
          crewSetup();
          document.querySelectorAll('[name="crew"]').forEach((b) => (b.checked = selected.includes(+b.value)));
          render();
        },
      );
      break;
    }
    case 'context':
      form(
        '경기 상황',
        input('우리 팀과 상대의 대형, 공 위치, 관찰 근거 등', 'context', draft.context, 6, false, 700),
        '적용',
        (f) => {
          draft.context = f.get('context');
          modal.close();
          render();
        },
      );
      break;
    case 'seed':
      draft.title = suggest[i][0];
      draft.phase = suggest[i][1];
      render();
      $('#topic').focus();
      break;
    case 'reset':
      query = '';
      filter = -1;
      render();
      break;
    case 'filter':
      filter = i;
      render();
      document.querySelector('.filters .on')?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
      break;
    case 'vision':
      form(
        '나의 축구 철학',
        input('새 토론에서 코치진이 참고할 방향', 'style', db.style, 5, false, 350),
        '저장',
        (f) => {
          db.style = f.get('style').trim();
          save();
          modal.close();
          render();
        },
      );
      break;
    case 'new':
      editPage(n);
      break;
    case 'edit':
      editPage(k, r);
      break;
    case 'adopt':
      editPage('model', {}, r);
      break;
    case 'chapter':
      editPage('book', {}, r);
      break;
    case 'history':
      show(
        '수정 이력',
        r.versions
          .map(
            (v, j) =>
              `<details class="version"><summary>${new Date(v.updated).toLocaleString('ko-KR')} · ${esc(v.title)}</summary><p class="lines">${esc(v.body)}</p><dl>${dl(v.notes)}</dl>${bt('rollback:' + j, '이 버전으로 복원')}</details>`,
          )
          .join(''),
      );
      break;
    case 'rollback':
      if (confirm('선택한 버전을 복원할까요? 현재 내용도 이력에 남습니다.')) {
        savePage(db, k, r.versions[i]);
        save();
        modal.close();
        render();
      }
      break;
    case 'delete':
      if (confirm('이 기록을 삭제할까요? 연결된 다른 기록은 남지만 원문 링크는 사라집니다.')) {
        db[k] = db[k].filter((v) => v !== r);
        save();
        go(k);
      }
      break;
    case 'reopen':
      draft = {
        title: r.title,
        phase: r.phase,
        context: [r.context || r.body, ...(r === demo ? [] : r.notes)].filter(Boolean).join('\n').slice(0, 700),
      };
      go('home');
      break;
    case 'collection': {
      const pages = k === 'rooms' ? db.rooms : phases.flatMap((_, i) => db[k].filter((p) => p.phase === i));
      const head = '# ' + nav.find((item) => item[0] === k)[1] + (k === 'model' ? '\n\n' + db.style : '');
      download(
        'team_ljh-' + k + '.md',
        head + '\n\n' + pages.map((p, i) => doc(p).replace(/^# /, '## ' + (i + 1) + '. ')).join('\n\n---\n\n'),
        'text/markdown;charset=utf-8',
      );
      break;
    }
    case 'md':
      download('team_ljh-' + r.id + '.md', doc(r), 'text/markdown;charset=utf-8');
      break;
    case 'backup':
      download(
        'team_ljh-' + now().slice(0, 10) + '.json',
        fault ? localStorage.getItem(key) : JSON.stringify(db, null, 2),
        'application/json',
      );
      break;
    case 'restore':
      $('#file').click();
      break;
    case 'manual':
      manual(r);
      break;
    case 'copy':
      try {
        await navigator.clipboard.writeText($('#relayText').value);
        hit.textContent = '복사 완료';
      } catch {
        $('#relayText').parentElement.open = true;
        $('#relayText').select();
        document.execCommand('copy');
      }
      break;
    case 'switch':
      modeSelect(r);
      break;
    case 'stop':
      active?.ctrl.abort();
      break;
    case 'externalSummary':
      form(
        '다른 AI에게 회의 정리 요청',
        '<p class="help">요청을 복사해 기록을 맡길 AI에 보내고 답변을 붙여 넣으세요. 기존 정리를 교체합니다.</p><details><summary>전달할 질문 미리 보기</summary><textarea id="relayText" readonly rows="7">' +
          esc(prompt(r, null, '', true)) +
          '</textarea></details>' +
          bt('copy', I('Copy', 16) + ' 질문 복사') +
          input('다섯 항목의 답변', 'answer', '', 6, true),
        '항목별로 적용',
        (f) => {
          try {
            r.notes = parseNotes(f.get('answer'));
            touch(r);
            modal.close();
            render();
          } catch (e) {
            flash(e.message);
          }
        },
      );
      break;
    case 'summarize':
      if (
        !r.notes.some(Boolean) ||
        confirm('현재 회의 정리를 새 요약으로 바꿀까요? 교재와 게임모델은 유지됩니다.')
      )
        run(r, true);
      break;
    case 'notes':
      form('회의 정리', noteFields(r), '저장', (f) => {
        r.notes = notesFrom(f);
        touch(r);
        modal.close();
        render();
      });
      break;
  }
});
window.addEventListener('beforeunload', (e) => {
  if (active || warning) {
    e.preventDefault();
    e.returnValue = true;
  }
});
window.addEventListener('storage', (e) => {
  if (e.key === key) {
    fault = true;
    warning = '다른 탭에서 기록이 변경됐습니다. 새로고침 전에 현재 내용을 별도로 백업하세요.';
    flash(warning);
  }
});
render();
