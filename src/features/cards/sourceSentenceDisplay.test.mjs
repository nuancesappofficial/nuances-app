import assert from 'node:assert/strict';
import test from 'node:test';
import { buildSourceAndTranslationText } from './sourceSentenceDisplay.ts';

const SOURCE = 'She spreads her workload evenly, so she sits it calm and well rested.';
const ZH = '她平均分配工作量，所以能冷靜、精神飽滿地應考。';
const build = (translation, source = SOURCE) =>
  buildSourceAndTranslationText(translation, source);

test('AI copies the source: it is shown once, above the translation', () => {
  const quoted = SOURCE.replace('sits', '“sits”');
  assert.equal(build(`${quoted}\n${ZH}`), `${SOURCE}\n\n${ZH}`);
});

test('AI returns only the translation: the source is still shown', () => {
  assert.equal(build(ZH), `${SOURCE}\n\n${ZH}`);
});

const REWRITTEN = 'She spreads her workload evenly, so she takes the exam calm and well rested.';

test('AI rewrites the source on its own line: only the stored source is shown', () => {
  assert.equal(build(`${REWRITTEN}\n${ZH}`), `${SOURCE}\n\n${ZH}`);
});

test('a rewritten source glued to the translation is removed (how saved cards store it)', () => {
  assert.equal(build(`${SOURCE}\n${REWRITTEN} ${ZH}`), `${SOURCE}\n\n${ZH}`);
  assert.equal(build(`${SOURCE}\n${REWRITTEN} 「她」很冷靜。`), `${SOURCE}\n\n「她」很冷靜。`);
  const es = 'Distribuye su trabajo de forma uniforme y llega tranquila al examen.';
  assert.equal(build(`${SOURCE}\n${REWRITTEN} ${es}`), `${SOURCE}\n\n${es}`);
});

test('a CJK source rewritten by the AI is shown once', () => {
  const ja = '彼女は落ち着いて試験を受けることができた。';
  const rewritten = '彼女は落ち着いて試験を受けることが出来た。';
  const en = 'She was able to take the exam calmly.';
  assert.equal(build(`${ja}\n${rewritten} ${en}`, ja), `${ja}\n\n${en}`);
});

test('a translation that starts with a source-language name is kept whole', () => {
  const source = 'Instagram changed how people share photos with friends.';
  const zh = 'Instagram 改變了人們和朋友分享照片的方式。';
  assert.equal(build(`${source}\n${zh}`, source), `${source}\n\n${zh}`);
});

test('a same-language paraphrase is kept whole', () => {
  const paraphrase = 'She spreads her workload evenly, so she takes the exam calm and well rested.';
  assert.equal(build(`${SOURCE}\n${paraphrase}`), `${SOURCE}\n\n${paraphrase}`);
});

test('a source with line breaks is shown whole and once', () => {
  assert.equal(
    build('I know.\nYou were a natural.\n我知道，你很有天分。', 'I know.\nYou were a natural.'),
    'I know. You were a natural.\n\n我知道，你很有天分。'
  );
});

test('missing pieces never leave a dash or an empty line', () => {
  assert.equal(build(SOURCE), SOURCE);
  assert.equal(build('-'), SOURCE);
  assert.equal(build(ZH, ''), ZH);
  assert.equal(build('', ''), '-');
});
