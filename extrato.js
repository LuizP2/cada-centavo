// Lê extratos (OFX/CSV) e decide o que é novo. Sem tela e sem armazenamento.
const extrato = (() => {
  const norm = s => String(s).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
  const p2 = n => String(n).padStart(2, '0');
  const chave = s => norm(s).replace(/[^a-z]+/g, ' ').trim().replace(/^(?:pag|pg|mp|dl|ec|pix)\s+(?=\S)/, '');
  const dias = (a, b) => Math.abs(Date.parse(a) - Date.parse(b)) / 864e5;
  const mesMais = (m, n) => { const [y, k] = m.split('-').map(Number), i = y * 12 + k - 1 + n; return Math.floor(i / 12) + '-' + p2(i % 12 + 1); };

  function texto(bytes) {
    try { return new TextDecoder('utf-8', { fatal: true }).decode(bytes); } catch { return new TextDecoder('windows-1252').decode(bytes); }
  }
  function data(s) {
    let m = s.match(/^(\d{4})-?(\d{2})-?(\d{2})/), a;
    if (m) a = [m[1], m[2], m[3]];
    else if (m = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4}|\d{2})(?!\d)/)) a = [m[3].length === 2 ? '20' + m[3] : m[3], p2(m[2]), p2(m[1])];
    else return null;
    const d = new Date(Date.UTC(+a[0], a[1] - 1, +a[2]));
    return d.getUTCMonth() === a[1] - 1 && d.getUTCDate() === +a[2] ? a.join('-') : null;
  }
  function centavos(s) {
    s = s.replace(/r\$|\s|−/gi, c => c === '−' ? '-' : '');
    if (s.includes(',') && s.lastIndexOf(',') > s.lastIndexOf('.')) s = s.replace(/\./g, '').replace(',', '.'); else s = s.replace(/,/g, '');
    return /^[+-]?\d+(\.\d+)?$/.test(s) ? Math.round(parseFloat(s) * 100) : NaN;
  }
  // "Transferência enviada pelo Pix - Fulano - CPF - banco" vira "Fulano"; colunas de cartão "LOJA   CIDADE" viram "LOJA".
  function nome(s) {
    s = s.replace(/&amp;/g, '&').replace(/"/g, '').trim();
    const r = s.replace(/^(?:compra (?:no|de|com|via)?\s*(?:cart[aã]o de )?(?:d[eé]bito|cr[eé]dito|cart[aã]o|nupay)|transfer[eê]ncia (?:enviada|recebida)(?: pelo pix)?(?: via open banking)?|pix (?:enviado|recebido)|pagamento (?:de boleto )?efetuado)\s*(?:interno|via nupay)?\s*[-:]?\s*/i, '')
      .replace(/^cp\s*:\s*\d+\s*-\s*/i, '');
    return ((r || s).split(/\s{2,}/)[0].split(' - ')[0].trim() || s).slice(0, 80);
  }
  // f: pagamento de fatura; i: dinheiro que só mudou de lugar.
  function tipoDe(n, cartao) {
    if (/fatura/.test(n) || cartao && /pagamento (recebido|on ?line)|^pagamento\b/.test(n)) return cartao ? 'i' : 'f';
    return !/rendimento/.test(n) && /\baplicacao\b|\bresgate\b|credito liberado|mesma titularidade|entre contas|\bporquinho\b/.test(n) ? 'i' : '';
  }
  // Caixinha do Nubank: aplicar é guardar, resgatar é tirar.
  const caixinha = s => /\b(aplicacao|resgate)\b.*\b(rdb|caixinha)\b/.test(norm(s));
  const linha = (dt, c, tipo, desc, cartao) => !dt || !c ? null : !cartao && caixinha(tipo + ' ' + desc) ? { dt, v: -c, t: 's', d: c < 0 ? 'Guardado na caixinha' : 'Tirado da caixinha', k: '' } : { dt, v: Math.abs(c), t: (cartao ? c < 0 : c > 0) ? 'e' : 'g', d: nome(desc || tipo) || 'Sem descrição', k: tipoDe(norm(tipo + ' ' + desc), cartao) };

  function ofx(s) {
    return s.split(/<STMTTRN>/i).slice(1).map(b => {
      const g = n => (b.match(new RegExp('<' + n + '>([^<\\r\\n]*)', 'i')) || [, ''])[1].trim();
      return linha(data(g('DTPOSTED')), centavos(g('TRNAMT')), '', g('MEMO') || g('NAME'), false);
    }).filter(Boolean);
  }
  function campos(l, sep) {
    const o = ['']; let q = false;
    for (const c of l) if (c === '"') q = !q; else if (c === sep && !q) o.push(''); else o[o.length - 1] += c;
    return o.map(x => x.trim());
  }
  const NOMES = ['descricao', 'title', 'description', 'lancamento', 'historico'];
  function csv(s) {
    const ls = s.replace(/^﻿/, '').split(/\r?\n/).filter(l => l.trim());
    for (let i = 0; i < ls.length; i++) for (const sep of [';', ',', '\t']) {
      const h = campos(norm(ls[i]), sep), iD = h.findIndex(x => x.startsWith('data') || x === 'date'), iV = h.findIndex(x => /^(valor|amount)\b/.test(x)), n = NOMES.find(x => h.includes(x));
      if (iD < 0 || iV < 0 || !n) continue;
      const iN = h.indexOf(n), iH = n === 'historico' ? -1 : h.indexOf('historico');
      // Faturas de cartão (Nubank: title; Inter: lançamento + tipo) trazem compra com valor positivo.
      const cartao = n === 'title' || n === 'lancamento' && h.includes('tipo');
      return ls.slice(i + 1).map(l => { const f = campos(l, sep); return f.length > Math.max(iD, iV, iN, iH) ? linha(data(f[iD]), centavos(f[iV]), iH < 0 ? '' : f[iH], f[iN], cartao) : null; }).filter(Boolean);
    }
    return [];
  }
  const ler = s => /<STMTTRN>/i.test(s) ? ofx(s) : csv(s);

  // O banco escreve o mesmo lugar de vários jeitos. Com um nome só, os gastos se somam.
  const APELIDOS = [[/\buber/i, 'Uber'], [/^(?:dl ?\*? ?)?99 ?(?:app|ride|tecnologia|pop)/i, '99'], [/ifood club/i, 'iFood Club'], [/anthropic|claude/i, 'Claude'], [/crunchyro/i, 'Crunchyroll'], [/capcut/i, 'CapCut'], [/google.*(?:one|g1)/i, 'Google One']];
  const apelido = d => (APELIDOS.find(([r]) => r.test(d)) || [0, d.replace(/\s*(?:rio de janeir|o de janeir|de janeir|janeir)\s*bra$/i, '').trim() || d])[1];

  const parecido = (a, b) => { a = chave(a); b = chave(b); return Math.min(a.length, b.length) >= 4 && (a.includes(b) || b.includes(a)); };

  const mesmaPessoa = (d, n) => { d = chave(d); n = chave(n || ''); return n.length >= 8 && d.length >= 8 && (d.includes(n) || n.startsWith(d)); };
  /** Transferência entre contas da própria pessoa não é gasto nem entrada. Para quem guarda junto (cx), a partir de um valor, é dinheiro guardado. */
  const minhas = (linhas, eu, cx) => linhas.map(l => mesmaPessoa(l.d, eu) ? { ...l, k: 'i' }
    : cx?.min > 0 && l.t === 'g' && l.v >= cx.min && mesmaPessoa(l.d, cx.nome) ? { ...l, t: 's', d: 'Caixinha com ' + l.d.split(' ')[0] } : l);

  /** Pix no crédito aparece como dinheiro que entra e sai da conta, e volta dentro da fatura. Contando a fatura, a saída sobraria em dobro. */
  function comFatura(linhas) {
    const pix = linhas.filter(l => l.k === 'i' && l.t === 'e' && /pix no credito/.test(norm(l.d)));
    return linhas.filter(l => {
      if (l.k) return l.k === 'f';
      const i = l.t === 'g' ? pix.findIndex(p => p.dt === l.dt && p.v === l.v) : -1;
      if (i >= 0) pix.splice(i, 1);
      return i < 0;
    });
  }

  /** Cada lançamento já guardado anula no máximo uma linha, então duas compras iguais no mesmo dia continuam sendo duas. */
  function planeja({ linhas, guardados, fixos, vistos, vale, raiz, categoria, regras }) {
    const conta = {}, livres = guardados.map(x => ({ x, usado: false })), chaves = [], temFx = new Set(guardados.filter(x => String(x.id).startsWith('fx-')).map(x => x.dt.slice(0, 7) + x.id));
    const todas = linhas.map(l => { const b = ['x', l.dt, l.t, l.v, norm(l.d)].join('|'), n = conta[b] = (conta[b] || 0) + 1, k = b + '|' + n; chaves.push(k); return { l, k, novo: true }; });
    const casa = (l, folga) => {
      const g = livres.filter(g => !g.usado && g.x.v === l.v && g.x.t === l.t && (folga ? g.x.o !== 'x' && dias(g.x.dt, l.dt) <= 3 : g.x.dt === l.dt)).sort((a, b) => dias(a.x.dt, l.dt) - dias(b.x.dt, l.dt))[0];
      if (g) g.usado = true; return !!g;
    };
    for (const i of todas) if (vistos.has(i.k)) { casa(i.l) || casa(i.l, true); i.novo = false; }
    for (const folga of [false, true]) for (const i of todas) if (i.novo && casa(i.l, folga)) i.novo = false;
    const novos = todas.filter(i => i.novo).flatMap(({ l }) => {
      const m = l.dt.slice(0, 7), dia = +l.dt.slice(8), livre = f => vale(f, m) && f.t === l.t && !temFx.has(m + 'fx-' + raiz(f));
      const fixa = (f, v) => { temFx.add(m + 'fx-' + raiz(f)); return { d: f.d, v, t: l.t, c: f.c, dt: l.dt, o: 'x', id: 'fx-' + raiz(f), fx: raiz(f) }; };
      // Duas contas fixas do mesmo lugar pagas de uma vez: a menor fica com o valor previsto, a maior com o resto.
      const par = fixos.filter(f => livre(f) && parecido(f.d, l.d)).sort((a, b) => a.v - b.v);
      if (par.length === 2 && Math.abs(par[0].v + par[1].v - l.v) <= l.v * .1) return [fixa(par[0], par[0].v), fixa(par[1], l.v - par[0].v)];
      const f = fixos.find(f => livre(f) && (parecido(f.d, l.d) && l.v >= f.v / 2 && l.v <= f.v * 2 || l.v === f.v && Math.abs(dia - f.dia) <= 5));
      return [f ? fixa(f, l.v) : { d: apelido(l.d), v: l.v, t: l.t, c: categoria(l.d, l.t, regras)[0], dt: l.dt, o: 'x' }];
    });
    return { novos, chaves, repetidos: todas.filter(i => !i.novo).length };
  }

  /** Uma vez por mês nos 3 últimos meses, com valor e dia parecidos. O que veio na fatura fica de fora: voltaria na próxima e contaria em dobro. */
  function recorrentes(docs, fixos, vistos, mesAtual) {
    const g = {};
    for (const x of docs) if (!x.fx && !x.pula && !/\bfatura\b/i.test(x.d) && (x.t === 'g' || x.t === 'e') && chave(x.d).length >= 3) (g[x.t + '|' + chave(x.d)] ||= []).push(x);
    const vao = a => Math.max(...a) - Math.min(...a), out = [];
    for (const [k, l] of Object.entries(g)) {
      l.sort((a, b) => a.dt.localeCompare(b.dt));
      const u = l[l.length - 1], ult = u.dt.slice(0, 7);
      if (ult < mesMais(mesAtual, -1) || ult > mesAtual || vistos.has('r|' + k) || fixos.some(f => f.t === u.t && parecido(f.d, u.d))) continue;
      const tres = [0, -1, -2].map(n => l.filter(x => x.dt.startsWith(mesMais(ult, n))));
      if (tres.some(a => a.length !== 1)) continue;
      const xs = tres.flat(), ds = xs.map(x => +x.dt.slice(8));
      if (xs.some(x => Math.abs(x.v - u.v) > u.v * .3) || Math.min(vao(ds), vao(ds.map(d => (d + 15) % 31))) > 6) continue;
      out.push({ k: 'r|' + k, d: u.d, v: u.v, t: u.t, c: u.c, dia: +u.dt.slice(8), ini: mesMais(ult, 1) });
    }
    return out.sort((a, b) => b.v - a.v);
  }
  return { texto, ler, minhas, comFatura, planeja, recorrentes, apelido };
})();
