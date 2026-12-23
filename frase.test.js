// node --test
const test = require('node:test'), assert = require('node:assert'), fs = require('node:fs');
const s = fs.readFileSync(__dirname + '/index.html', 'utf8');
const interpreta = new Function(s.slice(s.indexOf('/*PARSER*/'), s.indexOf('/*FIM*/')) + ';return interpreta')();
const v = t => interpreta(t, {}, new Date(2026, 11, 23)).map(x => [x.t, x.v, x.d, x.c, x.dt]);
test('tirar da caixinha diminui o guardado, e guardar e gastar seguem iguais', () => {
  assert.deepEqual(v('tirei 1800 da caixinha ontem'), [['s', -180000, 'Tirado da caixinha', 'Reserva', '2026-12-22']]);
  assert.deepEqual(v('guardei 200 na caixinha'), [['s', 20000, 'Caixinha', 'Reserva', '2026-12-23']]);
  assert.deepEqual(v('50 no posto, 100 de gasolina, 20 de uber').map(x => x[3]), ['Abastecimento de carro', 'Abastecimento de carro', 'Transporte']);
  assert.deepEqual(v('10 na coca, 50 no almoço').map(x => x.slice(0, 3)), [['g', 1000, 'Coca'], ['g', 5000, 'Almoço']]);
});
