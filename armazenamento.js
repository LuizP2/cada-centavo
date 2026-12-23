// Guarda tudo no próprio navegador (localStorage). O envio opcional ao Drive fica em sync.js.
const armazem = (() => {
  const CHAVE = 'cada-centavo:v1', VISTOS = 'cada-centavo:vistos', TEMPOS = 'cada-centavo:tempos';
  const ouvintes = new Set();
  const ler = () => JSON.parse(localStorage.getItem(CHAVE) || '{}');
  const tempos = () => JSON.parse(localStorage.getItem(TEMPOS) || '{}');
  const carimba = ks => { const t = tempos(), n = Date.now(); for (const k of ks) t[k] = n; localStorage.setItem(TEMPOS, JSON.stringify(t)); };
  const gravar = dados => {
    const antes = ler(), mudou = Object.keys({ ...antes, ...dados }).filter(k => JSON.stringify(antes[k]) !== JSON.stringify(dados[k]));
    localStorage.setItem(CHAVE, JSON.stringify(dados)); carimba(mudou); avisar();
  };
  const avisar = () => ouvintes.forEach(f => f());
  const copia = x => JSON.parse(JSON.stringify(x));
  const objeto = x => x && typeof x === 'object' && !Array.isArray(x);
  const mescla = (a, b) => { for (const k in b) a[k] = objeto(a[k]) && objeto(b[k]) ? mescla(a[k], b[k]) : b[k]; return a; };
  const novoId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 10);
  const metadata = { fromCache: false };
  const foto = (caminho, d) => ({ id: caminho.split('/').pop(), exists: caminho in d, data: () => d[caminho] && copia(d[caminho]), metadata });
  const escuta = (ver, f) => { const g = () => f(ver()); ouvintes.add(g); setTimeout(g); return () => ouvintes.delete(g); };

  function doc(caminho) {
    const ver = () => foto(caminho, ler());
    return {
      id: caminho.split('/').pop(),
      get: async () => ver(),
      set: async dados => { const d = ler(); d[caminho] = copia(dados); gravar(d); },
      update: async dados => { const d = ler(); d[caminho] = mescla(d[caminho] || {}, copia(dados)); gravar(d); },
      delete: async () => { const d = ler(); delete d[caminho]; gravar(d); },
      onSnapshot: f => escuta(ver, f)
    };
  }
  function collection(base) {
    const ver = () => { const d = ler(); return { docs: Object.keys(d).filter(k => k.startsWith(base + '/')).map(k => foto(k, d)), metadata }; };
    return { doc: id => doc(base + '/' + (id || novoId())), get: async () => ver(), onSnapshot: f => escuta(ver, f) };
  }
  async function salvarArquivo({ filename, data }) {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(data); a.download = filename;
    document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 60000);
  }
  // Confere o formato do backup antes de trocar os dados: o arquivo pode vir de qualquer lugar.
  function restaurar(texto) {
    const b = JSON.parse(texto);
    if (b?.app !== 'cada-centavo' || !objeto(b.dados)) throw new Error('formato');
    const inteiro = n => Number.isSafeInteger(n) && n >= 0, mes = s => /^\d{4}-(0[1-9]|1[0-2])$/.test(s);
    for (const [k, v] of Object.entries(b.dados)) {
      if (!objeto(v)) throw new Error('formato');
      if (k === 'data/users/local/config') continue;
      const p = k.match(/^data\/users\/local\/lists\/(fixos|m-\d{4}-\d{2})\/[\w-]+$/);
      if (!p || typeof v.d !== 'string' || typeof v.c !== 'string' || !['g', 'e', 's'].includes(v.t) || !inteiro(v.t === 's' ? Math.abs(v.v) : v.v)) throw new Error('formato');
      if (p[1] === 'fixos' ? !(mes(v.ini) && inteiro(v.dia) && (v.fim == null || mes(v.fim)) && [v.n, v.p, v.a].every(x => x == null || inteiro(x))) : !/^\d{4}-\d{2}-\d{2}$/.test(v.dt)) throw new Error('formato');
    }
    gravar(b.dados);
    localStorage.removeItem(VISTOS); carimba(['vistos']);
  }
  // No celular abre o menu Compartilhar (Google Drive etc.). O Chrome não compartilha .json, por isso .txt.
  async function backup() {
    const nome = 'cada-centavo-backup-' + new Date().toLocaleDateString('sv');
    const texto = JSON.stringify({ app: 'cada-centavo', versao: 1, dados: ler() });
    const files = [new File([texto], nome + '.txt', { type: 'text/plain' })];
    if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files })) {
      try { return await navigator.share({ files }); } catch (e) { if (e.name === 'AbortError') return; }
    }
    return salvarArquivo({ filename: nome + '.json', data: new Blob([texto], { type: 'application/json' }) });
  }
  addEventListener('storage', e => { if (e.key === CHAVE) avisar(); });

  return {
    backup, restaurar,
    // Grava tudo de uma vez; valor null apaga.
    lote: ops => { const d = ler(); for (const [k, v] of ops) if (v) d[k] = copia(v); else delete d[k]; gravar(d); },
    lancamentos: () => Object.entries(ler()).filter(([k]) => k.includes('/lists/m-')).map(([k, v]) => ({ ...v, id: k.split('/').pop() })),
    // Linhas de extrato já tratadas: o que foi excluído não volta na próxima importação.
    vistos: () => new Set(JSON.parse(localStorage.getItem(VISTOS) || '[]')),
    guardaVistos: s => { localStorage.setItem(VISTOS, JSON.stringify([...s])); carimba(['vistos']); },
    // Para a sincronização: tudo o que há aqui e quando cada registro mudou.
    ouve: f => ouvintes.add(f),
    estado: () => { const v = localStorage.getItem(VISTOS); return { dados: { ...ler(), ...(v ? { vistos: JSON.parse(v) } : {}) }, tempos: tempos() }; },
    aplica: ({ dados: { vistos, ...d }, tempos: t }) => {
      localStorage.setItem(CHAVE, JSON.stringify(d));
      if (vistos) localStorage.setItem(VISTOS, JSON.stringify(vistos)); else localStorage.removeItem(VISTOS);
      localStorage.setItem(TEMPOS, JSON.stringify(t)); avisar();
    },
    async use(nome) {
      if (nome === 'user') return { id: async () => 'local' };
      if (nome === 'downloads') return { save: salvarArquivo };
      try { localStorage.setItem('cc-teste', '1'); localStorage.removeItem('cc-teste'); } catch { return null; }
      navigator.storage?.persist?.().catch(() => {});
      return { doc, collection };
    }
  };
})();
