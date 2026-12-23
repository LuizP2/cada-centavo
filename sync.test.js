// node --test
const test = require('node:test'), assert = require('node:assert'), fs = require('node:fs');
const s = new Function(fs.readFileSync(__dirname + '/sync.js', 'utf8') + ';return sync')();
const e = (dados, tempos = {}) => ({ dados, tempos });
test('vale a mudança mais recente, dos dois lados', () => {
  const r = s.junta(e({ a: 1, b: 1 }, { a: 10, b: 10 }), e({ a: 2, b: 2, c: 3 }, { a: 20, b: 5, c: 7 }));
  assert.deepEqual(r.dados, { a: 2, b: 1, c: 3 });
});
test('exclusão se propaga e não ressuscita', () => {
  assert.deepEqual(s.junta(e({ a: 1 }, { a: 10 }), e({}, { a: 20 })).dados, {});
  assert.deepEqual(s.junta(e({}, { a: 20 }), e({ a: 1 }, { a: 10 })).dados, {});
  assert.deepEqual(s.junta(e({ a: 9 }, { a: 30 }), e({}, { a: 20 })).dados, { a: 9 });
});
test('aparelho vazio não apaga o Drive, e dado antigo sem tempo é mantido', () => {
  assert.deepEqual(s.junta(e({}), e({ a: 1 }, { a: 5 })).dados, { a: 1 });
  assert.deepEqual(s.junta(e({ a: 1 }), e({})).dados, { a: 1 });
});
test('código de conexão só aceita o Apps Script', () => {
  const k = 'a'.repeat(64);
  assert.equal(s.ligacao('https://script.google.com/macros/s/AB-c_1/exec#' + k).chave, k);
  for (const c of ['https://script.google.com.evil.com/macros/s/A/exec#' + k, 'http://script.google.com/macros/s/A/exec#' + k, 'https://script.google.com/macros/s/A/exec', '']) assert.equal(s.ligacao(c), null);
});
