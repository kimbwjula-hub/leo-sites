import { codigo, confere } from '../../lib/pix.js';
import { Erro, json, sorteia, sha, igual, hashSenha, hoje, limite, limpo, texto, imagem } from '../../lib/base.js';

const COOKIE = '__Host-videos', DURA = 90 * 864e5, FOTO = 18e5, MINI = 12e4, VIDEO = 1e9, PARTE = 8 * 1048576;
const dataOk = d => /^\d{4}-\d\d-\d\d$/.test(d || '') && new Date(d + 'T00:00:00Z').toJSON()?.slice(0, 10) === d;
const bytes = d => Uint8Array.from(atob(d), c => c.charCodeAt(0));
const cliente = async (x, id) => { const c = Number.isInteger(id) && await x.db.prepare('SELECT * FROM clientes WHERE id=?').bind(id).first(); if (!c) throw new Erro('Cliente não encontrado.', 404); return c; };

function dados(b) {
  const nome = limpo(b.nome, 60), wa = String(b.wa ?? '').replace(/\D/g, '').replace(/^55(?=\d{10,11}$)/, '');
  const insta = limpo(b.insta, 120).replace(/^https?:\/\/(www\.)?instagram\.com\//i, '').replace(/^@/, '').replace(/[/?].*$/, '').toLowerCase();
  if (nome.length < 2) throw new Erro('Escreva o nome da empresa.');
  if (wa && !/^[1-9]\d{9,10}$/.test(wa)) throw new Erro('Escreva o WhatsApp com o DDD. Exemplo: (77) 90000-0000');
  if (insta && !/^[a-z0-9._]{1,30}$/.test(insta)) throw new Erro('Confira o Instagram. Exemplo: @empresa');
  return [nome, wa, insta, limpo(b.cidade, 60), limpo(b.ramo, 60)];
}
function plano(b) {
  const videos = Number(b.videos), preco = Math.round(Number(b.preco) * 100) / 100;
  if (!Number.isInteger(videos) || videos < 1 || videos > 200) throw new Erro('Diga quantos vídeos por mês.');
  if (b.preco === '' || b.preco == null || !(preco >= 0 && preco <= 100000)) throw new Erro('Confira o valor da assinatura.');
  if (!dataOk(b.vence)) throw new Erro('Escolha a data do próximo pagamento.');
  return [videos, preco, b.vence, +b.vence.slice(8)];
}
const lePix = async x => JSON.parse((await x.db.prepare("SELECT v FROM ajustes WHERE k='pix'").first())?.v ?? 'null');
function endereco(v) { let u; try { u = new URL(String(v ?? '').trim()); } catch {} if (!u || !/^https?:$/.test(u.protocol) || u.href.length > 1500) throw new Erro('Cole o link inteiro, começando com https://'); return u; }
/* O mês do cliente vai de um pagamento ao outro. Os vídeos contam pelo vencimento em que foram entregues. */
async function lista(x) {
  const { results } = await x.db.prepare('SELECT c.*, (SELECT COUNT(*) FROM entregas e WHERE e.cliente=c.id AND e.ciclo=c.vence) feitos, (SELECT COUNT(*) FROM arquivos a WHERE a.cliente=c.id AND a.tipo NOT IN (\'logo\',\'entrega\')) mat, (SELECT COUNT(*) FROM entregas e WHERE e.cliente=c.id AND e.estado=\'ajuste\') pedidos FROM clientes c ORDER BY c.nome COLLATE NOCASE').all();
  return { hoje: hoje(), video: !!x.env.ARQ, pix: !!await lePix(x), l: results.map(({ dia, criado, ...c }) => c) };
}
async function ficha(x, id) {
  const c = await cliente(x, id), [e, a, p] = await x.db.batch([
    x.db.prepare('SELECT id,nome,criado,ciclo,legenda,arquivo,url,estado,pedido FROM entregas WHERE cliente=? ORDER BY id DESC LIMIT 300').bind(id),
    x.db.prepare("SELECT id,tipo,nome,CASE WHEN tipo='link' THEN dado END url FROM arquivos WHERE cliente=? AND tipo NOT IN ('logo','entrega') ORDER BY criado DESC,id").bind(id),
    x.db.prepare('SELECT ciclo,novo,valor,criado FROM pagamentos WHERE cliente=? ORDER BY id DESC LIMIT 6').bind(id)]);
  const m = await x.db.prepare('SELECT v FROM ajustes WHERE k=?').bind('marca-' + id).first();
  return { ...await lista(x), id, marca: JSON.parse(m?.v ?? 'null'), entregas: e.results, mat: a.results, pagos: p.results };
}
const mais1 = (d, dia) => { const [a, m] = d.split('-').map(Number), u = new Date(Date.UTC(a, m + 1, 0)).getUTCDate(); return new Date(Date.UTC(a, m, Math.min(dia, u))).toISOString().slice(0, 10); };
async function some(x, l) { if (x.env.ARQ) for (const a of l) if (a.tipo !== 'link' && (a.guardado ?? 1)) await x.env.ARQ.delete(a.id); }
async function logo(x, id, d) {
  const i = imagem(d, 9e5), k = sorteia(), v = await x.db.prepare('SELECT logo FROM clientes WHERE id=?').bind(id).first();
  await x.db.batch([x.db.prepare("INSERT INTO arquivos (id,cliente,tipo,mime,dado,criado) VALUES (?,?,'logo',?,?,?)").bind(k, id, i.mime, i.dado, Date.now()), x.db.prepare('UPDATE clientes SET logo=? WHERE id=?').bind(k, id), x.db.prepare('DELETE FROM arquivos WHERE id=?').bind(v?.logo ?? '')]);
}
async function sessao(x) {
  const t = sorteia(32);
  await x.db.batch([x.db.prepare('DELETE FROM sessoes WHERE expira<?').bind(Date.now()), x.db.prepare('INSERT INTO sessoes VALUES (?,?)').bind(await sha(t), Date.now() + DURA)]);
  return json({ ok: 1 }, 200, { 'set-cookie': `${COOKIE}=${t}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${DURA / 1e3}` });
}

const publico = {
  async 'POST entrar'(x) {
    await limite(x.db, 'log-' + x.ip, 8, 900); await limite(x.db, 'log', 40, 900);
    const s = await x.db.prepare('SELECT * FROM senha').first();
    if (!s?.hash || !igual(await hashSenha(String(x.b.senha ?? '').slice(0, 200), s.sal), s.hash)) throw new Erro('Senha errada. Tente de novo.', 401);
    return sessao(x);
  },
  async 'POST criar-senha'(x) {
    const senha = String(x.b.senha ?? ''); await limite(x.db, 'log-' + x.ip, 8, 900);
    if (senha.length < 8 || senha.length > 200) throw new Erro('A senha precisa ter 8 letras ou números, no mínimo.');
    const sal = sorteia(), u = await x.db.prepare('UPDATE senha SET sal=?,hash=?,convite=NULL WHERE convite=? AND convite_expira>?').bind(sal, await hashSenha(senha, sal), await sha(String(x.b.convite ?? '')), Date.now()).run();
    if (!u.meta.changes) throw new Erro('Este link já foi usado ou venceu.', 403);
    await x.db.prepare('DELETE FROM sessoes').run(); return sessao(x);
  }
};
const privado = {
  'GET clientes': x => lista(x),
  'GET cliente': x => ficha(x, Number(x.url.searchParams.get('id'))),
  async 'POST sair'(x) { await x.db.prepare('DELETE FROM sessoes WHERE hash=?').bind(x.ses).run(); return json({}, 200, { 'set-cookie': `${COOKIE}=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0` }); },
  async 'POST criar'(x) {
    const d = dados(x.b), p = plano(x.b); if (x.b.logo) imagem(x.b.logo, 9e5);
    const c = await x.db.prepare('INSERT INTO clientes (nome,wa,insta,cidade,ramo,info,videos,preco,vence,dia,criado,chave) VALUES (?,?,?,?,?,?,?,?,?,?,?,?) RETURNING id').bind(...d, texto(x.b.info, 4000), ...p, Date.now(), sorteia()).first();
    if (x.b.logo) await logo(x, c.id, x.b.logo);
    return ficha(x, c.id);
  },
  async 'POST dados'(x) { const c = await cliente(x, x.b.id), d = dados(x.b); if (x.b.logo) imagem(x.b.logo, 9e5); await x.db.prepare('UPDATE clientes SET nome=?,wa=?,insta=?,cidade=?,ramo=? WHERE id=?').bind(...d, c.id).run(); if (x.b.logo) await logo(x, c.id, x.b.logo); return ficha(x, c.id); },
  async 'POST info'(x) { const c = await cliente(x, x.b.id); await x.db.prepare('UPDATE clientes SET info=? WHERE id=?').bind(texto(x.b.info, 4000), c.id).run(); return ficha(x, c.id); },
  async 'POST plano'(x) {
    const c = await cliente(x, x.b.id), [v, p, vence, dia] = plano(x.b);
    if (vence !== c.vence && await x.db.prepare('SELECT 1 FROM pagamentos WHERE cliente=? AND ciclo>=?').bind(c.id, vence).first()) throw new Erro('Esse mês já foi pago. Escolha uma data depois.');
    await x.db.batch([x.db.prepare('UPDATE clientes SET videos=?,preco=?,vence=?,dia=? WHERE id=?').bind(v, p, vence, vence === c.vence ? c.dia : dia, c.id), x.db.prepare('UPDATE entregas SET ciclo=? WHERE cliente=? AND ciclo=?').bind(vence, c.id, c.vence)]);
    return ficha(x, c.id);
  },
  /* Manda um vídeo novo ou muda um que já foi. Vídeo trocado volta para o cliente aprovar. */
  async 'POST entregar'(x) {
    const c = await cliente(x, x.b.id), nome = limpo(x.b.nome, 80), leg = texto(x.b.legenda, 3000);
    const v = x.b.entrega ? await x.db.prepare('SELECT * FROM entregas WHERE id=? AND cliente=?').bind(Number(x.b.entrega) || 0, c.id).first() : null;
    if (x.b.entrega && !v) throw new Erro('Vídeo não encontrado.', 404);
    let arq = null, url = null;
    if (x.b.arquivo) { arq = (await x.db.prepare("SELECT id FROM arquivos WHERE id=? AND cliente=? AND tipo='entrega'").bind(String(x.b.arquivo), c.id).first())?.id; if (!arq) throw new Erro('O vídeo não chegou inteiro. Envie de novo.'); }
    else if (x.b.url) url = endereco(x.b.url).href;
    if (!arq && !url) { if (!v) throw new Erro('Escolha o vídeo ou cole o link dele.'); arq = v.arquivo; url = v.url; }
    if (!v) { await x.db.prepare('INSERT INTO entregas (cliente,ciclo,nome,criado,legenda,arquivo,url) VALUES (?,?,?,?,?,?,?)').bind(c.id, c.vence, nome, Date.now(), leg, arq, url).run(); return ficha(x, c.id); }
    const outro = arq !== v.arquivo || url !== v.url, volta = outro || v.estado === 'ajuste';
    await x.db.prepare('UPDATE entregas SET nome=?,legenda=?,arquivo=?,url=?,estado=?,pedido=? WHERE id=?').bind(nome, leg, arq, url, volta ? 'novo' : v.estado, volta ? '' : v.pedido, v.id).run();
    if (v.arquivo && v.arquivo !== arq) await tiraArq(x, v.arquivo);
    return ficha(x, c.id);
  },
  async 'POST tirar-entrega'(x) {
    const c = await cliente(x, x.b.id), v = await x.db.prepare('DELETE FROM entregas WHERE id=? AND cliente=? RETURNING arquivo').bind(Number(x.b.entrega) || 0, c.id).first();
    if (v?.arquivo) await tiraArq(x, v.arquivo); return ficha(x, c.id);
  },
  /* cores e frase usadas nos vídeos prontos deste cliente */
  async 'POST marca'(x) {
    const c = await cliente(x, x.b.id), m = { cor1: String(x.b.cor1 ?? ''), cor2: String(x.b.cor2 ?? ''), frase: limpo(x.b.frase, 60) }; if (![m.cor1, m.cor2].every(v => /^#[0-9a-f]{6}$/i.test(v))) throw new Erro('Escolha as cores de novo.');
    await x.db.prepare('INSERT INTO ajustes VALUES (?1,?2) ON CONFLICT(k) DO UPDATE SET v=?2').bind('marca-' + c.id, JSON.stringify(m)).run(); return { ok: 1 };
  },
  'GET pix': async x => ({ pix: await lePix(x) }),
  async 'POST pix'(x) { const p = confere(x.b); await x.db.prepare("INSERT INTO ajustes VALUES ('pix',?1) ON CONFLICT(k) DO UPDATE SET v=?1").bind(JSON.stringify(p)).run(); return { pix: p }; },
  /* Vídeo sobe em partes: passa do limite de 100 MB e, se a internet cair, repete só o pedaço. */
  async 'POST video-inicio'(x) {
    if (!x.env.ARQ) throw new Erro('O envio de vídeo ainda não foi ligado. Cole o link dele.', 503);
    const c = await cliente(x, x.b.id), tipo = x.b.tipo === 'entrega' ? 'entrega' : 'video', mime = String(x.b.mime ?? ''), n = Number(x.b.tam);
    if (!/^video\/[a-z0-9.+-]{1,40}$/.test(mime) || tipo === 'entrega' && !/\/(mp4|quicktime|webm)$/.test(mime)) throw new Erro('Esse formato não serve. Mande o vídeo em MP4.');
    if (!(n > 0 && n <= VIDEO)) throw new Erro('O vídeo pode ter até 1 GB. Se for maior, cole o link dele.', 413);
    const velho = Date.now() - 864e5, { results: solto } = await x.db.prepare("SELECT id FROM arquivos WHERE cliente=? AND tipo='entrega' AND criado<? AND id NOT IN (SELECT arquivo FROM entregas WHERE arquivo IS NOT NULL)").bind(c.id, velho).all();
    for (const a of solto) await tiraArq(x, a.id);
    const k = sorteia(), m = await x.env.ARQ.createMultipartUpload(k, { httpMetadata: { contentType: mime } });
    await x.db.batch([x.db.prepare('DELETE FROM envios WHERE criado<?').bind(velho), x.db.prepare('INSERT INTO envios VALUES (?,?,?,?,?,?,?)').bind(k, c.id, tipo, m.uploadId, limpo(x.b.nome, 80), mime, Date.now())]);
    return { k, parte: PARTE };
  },
  async 'POST video-fim'(x) {
    const e = await envio(x, x.b.k), p = Array.isArray(x.b.partes) ? x.b.partes.map((t, i) => ({ partNumber: i + 1, etag: String(t) })) : [];
    let o; try { o = await x.env.ARQ.resumeMultipartUpload(e.id, e.up).complete(p); } catch { throw new Erro('O vídeo não chegou inteiro. Envie de novo.'); }
    if (o.size > VIDEO) { await x.env.ARQ.delete(e.id); throw new Erro('O vídeo pode ter até 1 GB.', 413); }
    await x.db.batch([x.db.prepare('INSERT INTO arquivos (id,cliente,tipo,nome,mime,criado) VALUES (?,?,?,?,?,?)').bind(e.id, e.cliente, e.tipo, e.nome, e.mime, Date.now()), x.db.prepare('DELETE FROM envios WHERE id=?').bind(e.id)]);
    return { arquivo: e.id };
  },
  /* Recebeu: começa o mês novo. O que faltou entregar pode somar no próximo. */
  async 'POST recebi'(x) {
    const c = await cliente(x, x.b.id); if (x.b.vence !== c.vence) throw new Erro('Esse pagamento já foi marcado.', 409);
    const f = (await x.db.prepare('SELECT COUNT(*) n FROM entregas WHERE cliente=? AND ciclo=?').bind(c.id, c.vence).first()).n, novo = mais1(c.vence, c.dia), sobra = x.b.somar ? Math.max(0, c.videos + c.sobra - f) : 0;
    await x.db.batch([x.db.prepare('INSERT INTO pagamentos (cliente,ciclo,novo,valor,sobra,criado) VALUES (?,?,?,?,?,?)').bind(c.id, c.vence, novo, c.preco, c.sobra, Date.now()), x.db.prepare('UPDATE clientes SET vence=?,sobra=?,ativa=1 WHERE id=? AND vence=?').bind(novo, sobra, c.id, c.vence)]);
    return ficha(x, c.id);
  },
  async 'POST desfazer-pagamento'(x) {
    const c = await cliente(x, x.b.id), p = await x.db.prepare('SELECT * FROM pagamentos WHERE cliente=? ORDER BY id DESC LIMIT 1').bind(c.id).first();
    if (!p || p.novo !== c.vence) throw new Erro('Não dá mais para desfazer esse pagamento.', 409);
    if (await x.db.prepare('SELECT 1 FROM entregas WHERE cliente=? AND ciclo=?').bind(c.id, c.vence).first()) throw new Erro('Já tem vídeo entregue neste mês novo. Tire ele antes de desfazer.', 409);
    await x.db.batch([x.db.prepare('DELETE FROM pagamentos WHERE id=?').bind(p.id), x.db.prepare('UPDATE clientes SET vence=?,sobra=? WHERE id=?').bind(p.ciclo, p.sobra, c.id)]);
    return ficha(x, c.id);
  },
  async 'POST ativa'(x) { const c = await cliente(x, x.b.id); await x.db.prepare('UPDATE clientes SET ativa=? WHERE id=?').bind(x.b.ativa ? 1 : 0, c.id).run(); return ficha(x, c.id); },
  async 'POST foto'(x) {
    const c = await cliente(x, x.b.id), f = imagem(x.b.dado, FOTO), m = imagem(x.b.mini, MINI), k = sorteia();
    if ((await x.db.prepare('SELECT COUNT(*) n FROM arquivos WHERE cliente=?').bind(c.id).first()).n >= 300) throw new Erro('Esse cliente já tem 300 arquivos.');
    if (x.env.ARQ) await x.env.ARQ.put(k, bytes(f.dado), { httpMetadata: { contentType: f.mime } });
    await x.db.prepare("INSERT INTO arquivos (id,cliente,tipo,nome,mime,mini,dado,criado) VALUES (?,?,'foto',?,?,?,?,?)").bind(k, c.id, limpo(x.b.nome, 80), f.mime, m.dado, x.env.ARQ ? null : f.dado, Date.now()).run();
    return { id: k };
  },
  async 'POST link'(x) {
    const c = await cliente(x, x.b.id), u = endereco(x.b.url);
    await x.db.prepare("INSERT INTO arquivos (id,cliente,tipo,nome,dado,criado) VALUES (?,?,'link',?,?,?)").bind(sorteia(), c.id, limpo(x.b.nome, 80) || u.hostname.replace(/^www\./, ''), u.href, Date.now()).run();
    return ficha(x, c.id);
  },
  async 'POST tirar-material'(x) {
    const c = await cliente(x, x.b.id), a = await x.db.prepare("SELECT id,tipo,dado IS NULL guardado FROM arquivos WHERE id=? AND cliente=? AND tipo NOT IN ('logo','entrega')").bind(String(x.b.arquivo ?? ''), c.id).first();
    if (a) { await some(x, [a]); await x.db.prepare('DELETE FROM arquivos WHERE id=?').bind(a.id).run(); } return ficha(x, c.id);
  },
  async 'POST apagar'(x) {
    const c = await cliente(x, x.b.id); if (limpo(x.b.nome, 60).toLowerCase() !== c.nome.toLowerCase()) throw new Erro('Escreva o nome igual está no cadastro.');
    await some(x, (await x.db.prepare('SELECT id,tipo,dado IS NULL guardado FROM arquivos WHERE cliente=?').bind(c.id).all()).results);
    await x.db.batch([...['arquivos', 'entregas', 'pagamentos', 'envios'].map(t => x.db.prepare(`DELETE FROM ${t} WHERE cliente=?`).bind(c.id)), x.db.prepare('DELETE FROM ajustes WHERE k=?').bind('marca-' + c.id), x.db.prepare('DELETE FROM clientes WHERE id=?').bind(c.id)]);
    return lista(x);
  }
};
const tiraArq = async (x, id) => { if (x.env.ARQ) await x.env.ARQ.delete(id); await x.db.prepare("DELETE FROM arquivos WHERE id=? AND tipo='entrega'").bind(id).run(); };
const envio = async (x, k) => { const e = x.env.ARQ && await x.db.prepare('SELECT * FROM envios WHERE id=?').bind(String(k ?? '')).first(); if (!e) throw new Erro('Esse envio venceu. Comece de novo.', 404); return e; };
async function parte(x) {
  const e = await envio(x, x.url.searchParams.get('k')), n = Number(x.url.searchParams.get('n')), d = await x.req.arrayBuffer();
  if (!Number.isInteger(n) || n < 1 || n > VIDEO / PARTE + 1 || !d.byteLength || d.byteLength > PARTE) throw new Erro('Pedido inválido.');
  return { etag: (await x.env.ARQ.resumeMultipartUpload(e.id, e.up).uploadPart(n, d)).etag };
}

/* ---------- área do cliente: entra só com o link dele, vê só o que é dele ---------- */
async function area(x, cam) {
  const c = /^[0-9a-f]{32}$/.test(cam[1] || '') && await x.db.prepare('SELECT * FROM clientes WHERE chave=?').bind(cam[1]).first(); if (!c) throw new Erro('Este link não funciona mais. Peça um novo.', 404);
  if (x.req.method === 'GET' && cam[2] === 'arquivo') {
    if (cam[3] !== c.logo && !await x.db.prepare('SELECT 1 FROM entregas WHERE cliente=? AND arquivo=?').bind(c.id, cam[3] ?? '').first()) throw new Erro('Arquivo não encontrado.', 404);
    return arquivo(x, cam[3]);
  }
  if (x.req.method === 'POST' && (cam[2] === 'aprovar' || cam[2] === 'ajuste')) {
    await limite(x.db, 'cli-' + c.id, 60, 3600); const ped = cam[2] === 'ajuste' ? texto(x.b.pedido, 1000) : '';
    if (cam[2] === 'ajuste' && ped.length < 3) throw new Erro('Escreva o que você quer mudar.');
    const u = await x.db.prepare('UPDATE entregas SET estado=?,pedido=? WHERE id=? AND cliente=?').bind(ped ? 'ajuste' : 'aprovado', ped, Number(x.b.video) || 0, c.id).run(); if (!u.meta.changes) throw new Erro('Este vídeo não está mais aqui.', 404);
  } else if (x.req.method !== 'GET' || cam.length !== 2) throw new Erro('Não encontrado.', 404);
  const { results: v } = await x.db.prepare('SELECT id,nome,legenda,arquivo,url,estado,pedido,criado FROM entregas WHERE cliente=? AND (arquivo IS NOT NULL OR url IS NOT NULL) ORDER BY id DESC LIMIT 300').bind(c.id).all(), p = c.ativa && c.preco > 0 && await lePix(x);
  return { nome: c.nome, logo: c.logo, hoje: hoje(), videos: v, pix: p ? { codigo: codigo(p, c.preco), valor: c.preco, vence: c.vence, nome: p.nome } : null };
}
async function arquivo(x, id, mini) {
  const a = /^[0-9a-f]{32}$/.test(id) && await x.db.prepare(`SELECT tipo,nome,mime,${mini ? 'mini' : 'dado'} d FROM arquivos WHERE id=? AND tipo<>'link'`).bind(id).first(); if (!a) return json({ erro: 'Arquivo não encontrado.' }, 404);
  const h = { 'content-type': a.mime, 'cache-control': 'private, max-age=31536000, immutable', 'x-content-type-options': 'nosniff' };
  if (x.url.searchParams.has('baixar')) h['content-disposition'] = `attachment; filename="${(a.nome || a.tipo).normalize('NFD').replace(/[^\w.-]+/g, '-').replace(/\.[a-z0-9]+$/i, '')}.${{ 'image/png': 'png', 'image/jpeg': 'jpg', 'video/quicktime': 'mov', 'video/webm': 'webm' }[a.mime] || 'mp4'}"`;
  if (mini && a.d) h['content-type'] = 'image/jpeg'; if (a.d) return new Response(bytes(a.d), { headers: h });
  if (!x.env.ARQ || mini) return json({ erro: 'Arquivo não encontrado.' }, 404);
  const o = await x.env.ARQ.get(id, { range: x.req.headers }); if (!o) return json({ erro: 'Arquivo não encontrado.' }, 404);
  h['accept-ranges'] = 'bytes'; const r = x.req.headers.has('range') && o.range; if (r) { const i = r.offset ?? o.size - r.suffix, n = r.length ?? o.size - i; h['content-range'] = `bytes ${i}-${i + n - 1}/${o.size}`; }
  return new Response(o.body, { status: r ? 206 : 200, headers: h });
}
export async function onRequest({ request: req, env, params }) {
  const url = new URL(req.url), cam = [].concat(params.path || []), rota = req.method + ' ' + cam.join('/');
  try {
    const x = { req, env, url, db: env.DB, b: {}, ip: (await sha('ip' + (req.headers.get('cf-connecting-ip') || ''))).slice(0, 24) };
    const arq = req.method === 'GET' && (cam[0] === 'arquivo' || cam[0] === 'mini') && cam.length === 2, pub = Object.hasOwn(publico, rota);
    if (req.method !== 'GET' && req.headers.get('origin') !== url.origin) throw new Erro('Origem inválida.', 403);
    if (cam[0] === 'c') { if (req.method === 'POST') x.b = await req.json().catch(() => null) || {}; const r = await area(x, cam); return r instanceof Response ? r : json(r); }
    if (!pub) {
      const t = (req.headers.get('cookie') || '').match(new RegExp('(?:^|; )' + COOKIE + '=([0-9a-f]{64})'))?.[1], h = t && await sha(t);
      if (!h || !await env.DB.prepare('SELECT 1 FROM sessoes WHERE hash=? AND expira>?').bind(h, Date.now()).first()) return json({ erro: 'Entre com a sua senha.', sair: 1 }, 401);
      x.ses = h;
    }
    if (arq) return await arquivo(x, cam[1], cam[0] === 'mini');
    if (rota === 'POST video-parte') return json(await parte(x));
    if (!pub && !Object.hasOwn(privado, rota)) return json({ erro: 'Não encontrado.' }, 404);
    if (req.method === 'POST') { x.b = await req.json().catch(() => null); if (!x.b || typeof x.b !== 'object') throw new Erro('Pedido inválido.'); }
    const r = await (pub ? publico : privado)[rota](x);
    return r instanceof Response ? r : json(r);
  } catch (e) {
    if (e instanceof Erro) return json({ erro: e.message }, e.status);
    console.error(rota, e.stack || e); return json({ erro: 'Algo deu errado. Tente de novo.' }, 500);
  }
}
