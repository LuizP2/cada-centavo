// Guarda o arquivo do Cada centavo no Drive de quem instala. Rode configurar() uma vez e publique como app da Web.
const props = PropertiesService.getScriptProperties();

function configurar() {
  if (!props.getProperty('ARQUIVO')) {
    const f = Drive.Files.create({ name: 'cada-centavo.json', mimeType: 'text/plain' }, Utilities.newBlob('', 'text/plain'));
    props.setProperties({ ARQUIVO: f.id, REV: '0', CHAVE: (Utilities.getUuid() + Utilities.getUuid()).replace(/-/g, '') });
  }
  console.log('#' + props.getProperty('CHAVE'));
}

function doPost(e) {
  const sai = o => ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
  let p;
  try { p = JSON.parse(e.postData.contents); } catch (_) { return sai({ erro: 'formato' }); }
  const chave = props.getProperty('CHAVE');
  if (!chave || p.chave !== chave) return sai({ erro: 'chave' });
  const trava = LockService.getScriptLock();
  trava.waitLock(20000);
  try {
    const id = props.getProperty('ARQUIVO'), rev = Number(props.getProperty('REV'));
    if (typeof p.texto !== 'string') return sai({ rev, texto: rev ? leTexto(id) : '' });
    if (p.rev !== rev) return sai({ conflito: true });
    Drive.Files.update({}, id, Utilities.newBlob(p.texto.replace(/[^\x00-\x7f]/g, c => '\\u' + c.charCodeAt(0).toString(16).padStart(4, '0')), 'text/plain'));
    props.setProperty('REV', String(rev + 1));
    return sai({ rev: rev + 1 });
  } finally { trava.releaseLock(); }
}

// DriveApp exigiria acesso ao Drive inteiro; este serviço funciona só com o arquivo criado aqui.
// Ele já devolve o JSON interpretado e erra acentos, por isso a gravação usa só ASCII.
function leTexto(id) {
  const r = Drive.Files.get(id, { alt: 'media' });
  return r ? (typeof r === 'string' ? r : JSON.stringify(r)) : '';
}
