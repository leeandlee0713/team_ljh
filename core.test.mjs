import { reviewFlags } from './core.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { speakerMode, blank, createRoom, valid, prompt, parseNotes, labels, savePage } from './core.mjs';
import { makeServer } from './pc.mjs';
test('coach identity, handoff, challenge and game principles reach the next prompt', () => {
  const db = blank(),
    r = createRoom(db, '높은 압박', 2, '중원', 'manual');
  r.principles = ['반대쪽을 우선 확인한다.'];
  db.staff[0].name = '수정한 이름';
  r.turns.push({ by: 0, text: '언제 멈추나요?', source: 'A' });
  const request = prompt(r, 1);
  assert.match(request, /마르코 비달 > 언제 멈추나요/);
  assert.match(request, /반대쪽을 우선 확인/);
  assert.match(request, /윤태성/);
  assert.doesNotMatch(request, /수정한 이름/);
  db.rooms.push(r);
  assert.ok(valid(db));
  assert.ok(!valid({ ...db, rooms: [r, r] }));
  assert.ok(!valid({ ...db, rooms: [{ ...r, phase: 9 }] }));
  assert.ok(!valid({ ...db, rooms: [{ ...r, id: '<script>' }] }));
  assert.ok(!valid({ ...db, selected: [0] }));
});
test('edits to adopted principles preserve source and previous editions', () => {
  const d = blank();
  const r = createRoom(d, '첫 터치', 0, '', 'browser');
  d.rooms.push(r);
  const book = savePage(d, 'book', { room: r.id, title: r.title, body: '사례', phase: 0, notes: r.notes });
  const model = savePage(d, 'model', {
    title: '유도',
    room: r.id,
    book: book.id,
    phase: 0,
    body: '정리',
    notes: ['유도', ...r.notes.slice(1)],
  });
  savePage(d, 'model', { ...model, title: '새 원칙' });
  assert.equal(d.model[0].versions[0].title, '유도');
  assert.equal(d.book[0].title, '첫 터치');
  assert.ok(valid(JSON.parse(JSON.stringify(d))));
  assert.ok(!valid({ ...d, model: [{ ...d.model[0], notes: [false] }] }));
});
test('partial or unstructured summaries cannot replace notes silently', () => {
  assert.throws(() => parseNotes('모르겠습니다.'));
  assert.deepEqual(
    parseNotes(labels.map((k, i) => k + '|문장' + i).join('\n')),
    labels.map((_, i) => '문장' + i),
  );
});
test('PC companion accepts only same-origin topic requests and serves a file allowlist', async (t) => {
  const s = makeServer(async () => '연습 답변');
  await new Promise((res) => s.listen(0, '127.0.0.1', res));
  t.after(() => s.close());
  const url = 'http://127.0.0.1:' + s.address().port;
  const headers = { origin: url, 'Content-Type': 'application/json', 'X-Team-LJH': 'coach' };
  const body = JSON.stringify({ text: prompt(createRoom(blank(), '질문', 1, '', 'codex'), 1) });
  const post = (h) => fetch(url + '/respond', { method: 'POST', headers: h, body });
  assert.equal((await post({ ...headers, origin: 'https://example.org' })).status, 403);
  assert.equal((await post({ origin: url })).status, 403);
  assert.equal((await fetch(url + '/pc.mjs')).status, 404);
  assert.equal((await fetch(url + '/')).status, 200);
  assert.equal((await (await post(headers)).json()).text, '연습 답변');
});

test('mixed mode alternates separate model engines and the chair consolidates notes', () => {
  const room = createRoom(blank(), '전환', 1, '', 'mixed');
  assert.deepEqual(
    room.crew.map((c) => speakerMode(room, c.id)),
    ['codex', 'browser', 'codex', 'browser'],
  );
  assert.equal(speakerMode(room, undefined), 'codex');
});

test('distinguishes new numerical claims from supplied timing and flags guarantees', () => {
  const r = createRoom(blank(), '재압박', 1, '공을 잃은 3초 뒤', 'browser');
  assert.equal(reviewFlags(r, '3 초 뒤 확인합니다.'), '');
  assert.match(reviewFlags(r, '10초 안에 끝냅니다.'), /수치/);
  assert.match(reviewFlags(r, '승리를 보장합니다.'), /단정/);
});
