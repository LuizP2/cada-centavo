// node --test
const test = require('node:test'), assert = require('node:assert'), fs = require('node:fs');
const ex = new Function(fs.readFileSync(__dirname + '/extrato.js', 'utf8') + ';return extrato')();
const vale = (f, m) => f.ini <= m && (!f.fim || m <= f.fim), raiz = f => f.raiz || f.id;
const planeja = o => ex.planeja({ guardados: [], fixos: [], vistos: new Set(), vale, raiz, categoria: () => ['Outros gastos'], regras: {}, ...o });
const v = l => l.map(x => [x.dt, x.t, x.v, x.d, x.k]);

test('conta do Inter com preâmbulo', () => assert.deepEqual(v(ex.ler(' Extrato Conta Corrente\nConta ;123\nSaldo ;9,99\n\nData Lançamento;Histórico;Descrição;Valor;Saldo\n05/11/2026;Compra no débito;IFOOD *LANCHE;-48,90;1.000,00\n06/10/2026;Pix recebido;Maria Souza;1.200,00;2.200,00\n08/11/2026;Pagamento efetuado;Fatura cartão Inter;-500,00;1,00\n09/11/2026;Resgate;Global;50,00;1,00\n10/11/2026;IOF;;-1,23;1,00')), [
  ['2026-11-05', 'g', 4890, 'IFOOD *LANCHE', ''], ['2026-10-06', 'e', 120000, 'Maria Souza', ''], ['2026-11-08', 'g', 50000, 'Fatura cartão Inter', 'f'], ['2026-11-09', 'e', 5000, 'Global', 'i'], ['2026-11-10', 'g', 123, 'IOF', '']]));
test('conta e cartão do Nubank', () => {
  assert.deepEqual(v(ex.ler('Data,Valor,Identificador,Descrição\n01/11/2026,-30.50,a1,Transferência enviada pelo Pix - JOAO SILVA - •••.1 - BANCO\n02/11/2026,-1200.00,a2,Compra no débito - PADARIA')), [['2026-11-01', 'g', 3050, 'JOAO SILVA', ''], ['2026-11-02', 'g', 120000, 'PADARIA', '']]);
  assert.deepEqual(v(ex.ler('date,title,amount\n2026-11-05,"Uber, viagem",23.40\n2026-11-06,Pagamento recebido,-500.00')), [['2026-11-05', 'g', 2340, 'Uber, viagem', ''], ['2026-11-06', 'e', 50000, 'Pagamento recebido', 'i']]);
});
test('Pix via Open Banking mostra o nome da pessoa', () => assert.deepEqual(v(ex.ler('Data,Valor,Identificador,Descrição\n18/11/2026,63.00,a,Transferência recebida pelo Pix via Open Banking - ANA LIMA - •••.1 - BANCO INTER (0077) Agência: 1')), [['2026-11-18', 'e', 6300, 'ANA LIMA', '']]));
test('fatura do Inter', () => assert.deepEqual(v(ex.ler('"Data","Lançamento","Categoria","Tipo","Valor"\n"05/11/2026","NETFLIX.COM   SAO PAULO  BRA","LAZER","Compra à vista","R$ 1.045,90"')), [['2026-11-05', 'g', 104590, 'NETFLIX.COM', '']]));
test('OFX e lixo', () => {
  assert.deepEqual(v(ex.ler('<OFX><STMTTRN><DTPOSTED>20261105120000[-3:BRT]<TRNAMT>-48.90<MEMO>IFOOD</STMTTRN><STMTTRN><DTPOSTED>20260906</DTPOSTED><TRNAMT>200.00</TRNAMT><NAME>Pix Joao</NAME></STMTTRN>')), [['2026-11-05', 'g', 4890, 'IFOOD', ''], ['2026-09-06', 'e', 20000, 'Pix Joao', '']]);
  assert.deepEqual(ex.ler('oi\nmundo'), []);
  assert.deepEqual(ex.ler('Data;Descrição;Valor\n31/02/2026;x;-1,00'), []);
});
test('não duplica, e compras iguais no mesmo dia continuam duas', () => {
  const linhas = ex.ler('Data;Descrição;Valor\n05/11/2026;Café;-5,00\n05/11/2026;Café;-5,00'), a = planeja({ linhas });
  assert.equal(a.novos.length, 2);
  assert.equal(planeja({ linhas, vistos: new Set(a.chaves) }).novos.length, 0, 'excluído não volta');
  assert.equal(planeja({ linhas, guardados: [{ ...a.novos[0], id: 'a' }] }).novos.length, 1);
});
test('anotado à mão e depois no extrato é a mesma compra', () => {
  const linhas = ex.ler('Data;Descrição;Valor\n06/11/2026;IFD*X;-48,90'), g = { id: 'a', d: 'Lanche', v: 4890, t: 'g', c: 'X', dt: '2026-11-05' };
  assert.equal(planeja({ linhas, guardados: [g] }).novos.length, 0);
  assert.equal(planeja({ linhas, guardados: [{ ...g, o: 'x' }] }).novos.length, 1, 'duas linhas de extrato em dias diferentes são duas compras');
});
test('transferência para a própria pessoa fica de fora', () => {
  const ls = ex.ler('Data;Descrição;Valor\n05/11/2026;Ana Maria De Souza;-50,00\n05/11/2026;Ana Maria;9,00\n05/11/2026;Ana;-1,00\n05/11/2026;Jose De Souza;-2,00');
  assert.deepEqual(ex.minhas(ls, 'Ana Maria de Souza').map(l => l.k), ['i', 'i', '', '']);
  assert.deepEqual(ex.minhas(ls, '').map(l => l.k), ['', '', '', '']);
});
test('compra que veio na fatura não vira conta fixa', () => {
  const g = d => ['2026-09-29', '2026-10-30', '2026-11-27'].map(dt => ({ d, v: 11000, t: 'g', c: 'Assinaturas', dt }));
  assert.equal(ex.recorrentes(g('Plano (fatura)'), [], new Set(), '2026-12').length, 0);
  assert.equal(ex.recorrentes(g('Plano'), [], new Set(), '2026-12').length, 1);
});
test('duas contas fixas do mesmo lugar, pagas separadas ou juntas', () => {
  const fx = (id, d, v) => ({ id, d, v, t: 'g', c: 'Casa e contas', dia: 10, ini: '2027-06' }), fixos = [fx('a', 'Predio 2', 70000), fx('b', 'Predio 2 (2/3)', 190000)];
  const p = vs => ex.planeja({ linhas: vs.map(v => ({ dt: '2027-06-10', t: 'g', v, d: 'PREDIO 2 EMP SPE', k: '' })), guardados: [], fixos, vistos: new Set(), vale: () => true, raiz: f => f.id, categoria: () => ['Outros gastos'], regras: {} });
  assert.deepEqual(p([70000, 192000]).novos.map(x => [x.fx, x.v]), [['a', 70000], ['b', 192000]]);
  assert.deepEqual(p([262000]).novos.map(x => [x.fx, x.v]), [['a', 70000], ['b', 192000]]);
  assert.equal(p([262000]).repetidos, 0);
});
test('o mesmo lugar recebe um nome só', () => {
  assert.deepEqual(['Uber Uber *trip Help.usp', 'DL*UberRides', '99APP *99App', 'DL*99 RIDE', 'Posto Azul Rio De Janeirbra', 'Padaria 99'].map(ex.apelido), ['Uber', 'Uber', '99', '99', 'Posto Azul', 'Padaria 99']);
});
test('contando a fatura, o Pix no crédito não conta duas vezes', () => {
  const l = (t, v, d, k) => ({ dt: '2026-11-12', t, v, d, k });
  assert.deepEqual(ex.comFatura([l('e', 500, 'Pix No Crédito', 'i'), l('g', 500, 'Loja', ''), l('g', 500, 'Padaria', ''), l('g', 9000, 'Pagamento Fatura', 'f')]).map(x => x.d), ['Padaria', 'Pagamento Fatura']);
});
test('caixinha do Nubank e de quem guarda junto', () => {
  const ls = ex.ler('Data,Valor,Identificador,Descrição\n18/11/2026,-500.15,a,Aplicação RDB\n19/11/2026,88.00,b,Resgate RDB\n19/11/2026,-88.00,c,Transferência enviada pelo Pix - Bia Lima Rocha - •••.1 - NU\n20/11/2026,-1200.00,d,Transferência enviada pelo Pix - Bia Lima Rocha - •••.1 - NU');
  assert.deepEqual(v(ex.minhas(ls, '', { nome: 'BIA LIMA ROCHA', min: 100000 })), [
    ['2026-11-18', 's', 50015, 'Guardado na caixinha', ''], ['2026-11-19', 's', -8800, 'Tirado da caixinha', ''], ['2026-11-19', 'g', 8800, 'Bia Lima Rocha', ''], ['2026-11-20', 's', 120000, 'Caixinha com Bia', '']]);
});
test('conta fixa paga substitui a prevista', () => {
  const [n] = planeja({ linhas: ex.ler('Data;Descrição;Valor\n12/11/2026;NETFLIX.COM;-44,90'), fixos: [{ id: 'q1', d: 'Netflix', v: 3990, t: 'g', c: 'Assinaturas', dia: 10, ini: '2026-01' }] }).novos;
  assert.deepEqual([n.id, n.fx, n.v, n.dt], ['fx-q1', 'q1', 4490, '2026-11-12']);
});
test('detecta conta que se repete', () => {
  const mk = (d, vs) => vs.map(([dt, v]) => ({ d, v, t: 'g', c: 'X', dt }));
  const docs = [...mk('LUZ SA', [['2026-10-10', 20000], ['2026-11-12', 23000], ['2026-12-11', 21000]]), ...mk('Aluguel', [['2026-09-30', 90000], ['2026-10-31', 90000], ['2026-11-30', 90000]]), ...mk('Mercado', [['2026-10-01', 100], ['2026-11-20', 9000], ['2026-12-05', 500]])];
  assert.deepEqual(ex.recorrentes(docs, [], new Set(), '2026-12').map(r => [r.d, r.v, r.dia, r.ini]), [['Aluguel', 90000, 30, '2026-12'], ['LUZ SA', 21000, 11, '2027-01']]);
  assert.equal(ex.recorrentes(docs, [{ d: 'Aluguel', t: 'g' }], new Set(['r|g|luz sa']), '2026-12').length, 0);
});
