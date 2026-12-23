// Sincroniza com um arquivo no Google Drive da pessoa, por meio do script em drive/. Sem código de conexão, nada é enviado.
const sync = (() => {
  const LIGACAO = 'cada-centavo:drive';
  const tempo = (e, k) => e.tempos[k] ?? (k in e.dados ? 1 : 0);
  /** Registro a registro, vale a mudança mais recente. Um tempo sem dado é uma exclusão. */
  function junta(a, b) {
    const r = { dados: {}, tempos: {} };
    for (const k of new Set([a, b].flatMap(e => [...Object.keys(e.dados), ...Object.keys(e.tempos)]))) {
      const v = tempo(b, k) > tempo(a, k) ? b : a;
      r.tempos[k] = tempo(v, k);
      if (k in v.dados) r.dados[k] = v.dados[k];
    }
    return r;
  }
  const ordem = o => JSON.stringify(Object.entries(o).sort(([a], [b]) => a < b ? -1 : 1));
  const igual = (a, b) => ordem(a.dados) === ordem(b.dados) && ordem(a.tempos) === ordem(b.tempos);

  function ligacao(codigo) {
    const m = String(codigo).trim().match(/^(https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec)#([\w-]{32,})$/);
    return m && { url: m[1], chave: m[2] };
  }
  async function pede(l, corpo) {
    // Texto puro evita a checagem prévia de CORS, que o Apps Script não responde.
    const r = await fetch(l.url, { method: 'POST', body: JSON.stringify({ chave: l.chave, ...corpo }), signal: AbortSignal.timeout(30000) });
    const j = await r.json();
    if (j.erro) throw new Error(j.erro);
    return j;
  }
  function inicia(armazem, mostra) {
    let espera, rodando = false, denovo = false, aplicando = false;
    const ler = () => { try { return ligacao(localStorage.getItem(LIGACAO) || ''); } catch { return null; } };
    async function roda() {
      const l = ler(); if (!l) return;
      if (rodando) { denovo = true; return; }
      rodando = true; clearTimeout(espera);
      try {
        for (let i = 0; ; i++) {
          const { rev, texto } = await pede(l, {}), remoto = texto ? JSON.parse(texto) : { dados: {}, tempos: {} };
          if (texto && remoto.app !== 'cada-centavo') throw new Error('formato');
          const local = armazem.estado(), tudo = junta(local, remoto);
          if (!igual(tudo, local)) { aplicando = true; try { armazem.aplica(tudo); } finally { aplicando = false; } }
          if (igual(tudo, remoto) || !(await pede(l, { rev, texto: JSON.stringify({ app: 'cada-centavo', ...tudo }) })).conflito) break;
          if (i === 3) throw new Error('conflito');
        }
        mostra('ok');
      } catch (e) { mostra(e.message === 'chave' ? 'chave' : 'falhou'); }
      rodando = false;
      if (denovo) { denovo = false; agenda(); }
    }
    const agenda = () => { clearTimeout(espera); espera = setTimeout(roda, 2000); };
    armazem.ouve(() => { if (!aplicando) agenda(); });
    document.addEventListener('visibilitychange', roda);
    addEventListener('online', roda);
    // Com o app aberto, traz sozinho o que mudou em outro aparelho.
    setInterval(() => { if (!document.hidden) roda(); }, 60000);
    roda();
    return {
      ligado: () => !!ler(),
      liga: codigo => { if (!ligacao(codigo)) return false; localStorage.setItem(LIGACAO, codigo.trim()); roda(); return true; },
      desliga: () => { clearTimeout(espera); localStorage.removeItem(LIGACAO); }
    };
  }
  return { junta, ligacao, inicia };
})();
