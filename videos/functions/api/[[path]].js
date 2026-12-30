import { Erro, json, sorteia, sha, igual, hashSenha, hoje, limite, limpo, texto, imagem } from '../../lib/base.js';

const COOKIE = '__Host-videos', DURA = 90 * 864e5, FOTO = 18e5, MINI = 12e4, VIDEO = 95e6;
const dataOk = d => /^\d{4}-\d\d-\d\d$/.test(d || '') && new Date(d + 'T00:00:00Z').toJSON()?.slice(0, 10) === d;
const bytes = d => Uint8Array.from(atob(d), c => c.charCodeAt(0));
const cliente = async (x, id) => { const c = Number.isInteger(id) && await x.db.prepare('SELECT * FROM clientes WHERE id=?').bind(id).first(); if (!c) throw new Erro('Cliente não encontrado.', 404); return c; };

function dados(b) {
  const nome = limpo(b.nome, 60), wa = String(b.wa ?? '').replace(/\D/g, '').replace(/^55(?=\d{10,11}$)/, '');
  const insta = limpo(b.insta, 120).replace(/^https?:\/\/(www\.)?instagram\.com\//i, '').replace(/^@/, '').replace(/[/?].*$/, '').toLowerCase();
  if (nome.length < 2) throw new Erro('Escreva o nome da empresa.');
  if (wa && !/^[1-9]\d{9,10}$/.test(wa)) throw new Erro('Escreva o WhatsApp com o DDD. Exemplo: (77) 90000-0000');
  if (insta && !/^[a-z0-9._]{1,30}$/.test(insta)) throw new Erro('Confira o Instagram. Exemplo: @empresa');
  return [nome, wa, insta, limpo(b.cidade, 60)];
}
function plano(b) {
  const videos = Number(b.videos), preco = Math.round(Number(b.preco) * 100) / 100;
  if (!Number.isInteger(videos) || videos < 1 || videos > 200) throw new Erro('Diga quantos vídeos por mês.');
  if (b.preco === '' || b.preco == null || !(preco >= 0 && preco <= 100000)) throw new Erro('Confira o valor da assinatura.');
  if (!dataOk(b.vence)) throw new Erro('Escolha a data do próximo pagamento.');
  return [videos, preco, b.vence, +b.vence.slice(8)];
}
/* O mês do cliente vai de um pagamento ao outro. Os vídeos contam pelo vencimento em que foram entregues. */
async function lista(x) {
  const { results } = await x.db.prepare('SELECT c.*, (SELECT COUNT(*) FROM entregas e WHERE e.cliente=c.id AND e.ciclo=c.vence) feitos, (SELECT COUNT(*) FROM arquivos a WHERE a.cliente=c.id AND a.tipo<>\'logo\') mat FROM clientes c ORDER BY c.nome COLLATE NOCASE').all();
  return { hoje: hoje(), video: !!x.env.ARQ, l: results.map(({ dia, criado, ...c }) => c) };
}
async function ficha(x, id) {
  const c = await cliente(x, id), [e, a, p] = await x.db.batch([
    x.db.prepare('SELECT id,nome,criado FROM entregas WHERE cliente=? AND ciclo=? ORDER BY id DESC').bind(id, c.vence),
    x.db.prepare("SELECT id,tipo,nome,CASE WHEN tipo='link' THEN dado END url FROM arquivos WHERE cliente=? AND tipo<>'logo' ORDER BY criado DESC,id").bind(id),
    x.db.prepare('SELECT ciclo,novo,valor,criado FROM pagamentos WHERE cliente=? ORDER BY id DESC LIMIT 6').bind(id)]);
  return { ...await lista(x), id, entregas: e.results, mat: a.results, pagos: p.results };
}
const mais1 = (d, dia) => { const [a, m] = d.split('-').map(Number), u = new Date(Date.UTC(a, m + 1, 0)).getUTCDate(); return new Date(Date.UTC(a, m, Math.min(dia, u))).toISOString().slice(0, 10); };
async function some(x, l) { if (x.env.ARQ) for (const a of l) if (a.tipo === 'video' || a.guardado) await x.env.ARQ.delete(a.id); }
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
    const c = await x.db.prepare('INSERT INTO clientes (nome,wa,insta,cidade,info,videos,preco,vence,dia,criado) VALUES (?,?,?,?,?,?,?,?,?,?) RETURNING id').bind(...d, texto(x.b.info, 4000), ...p, Date.now()).first();
    if (x.b.logo) await logo(x, c.id, x.b.logo);
    return ficha(x, c.id);
  },
  async 'POST dados'(x) { const c = await cliente(x, x.b.id), d = dados(x.b); if (x.b.logo) imagem(x.b.logo, 9e5); await x.db.prepare('UPDATE clientes SET nome=?,wa=?,insta=?,cidade=? WHERE id=?').bind(...d, c.id).run(); if (x.b.logo) await logo(x, c.id, x.b.logo); return ficha(x, c.id); },
  async 'POST info'(x) { const c = await cliente(x, x.b.id); await x.db.prepare('UPDATE clientes SET info=? WHERE id=?').bind(texto(x.b.info, 4000), c.id).run(); return ficha(x, c.id); },
  async 'POST plano'(x) {
    const c = await cliente(x, x.b.id), [v, p, vence, dia] = plano(x.b);
    if (vence !== c.vence && await x.db.prepare('SELECT 1 FROM pagamentos WHERE cliente=? AND ciclo>=?').bind(c.id, vence).first()) throw new Erro('Esse mês já foi pago. Escolha uma data depois.');
    await x.db.batch([x.db.prepare('UPDATE clientes SET videos=?,preco=?,vence=?,dia=? WHERE id=?').bind(v, p, vence, vence === c.vence ? c.dia : dia, c.id), x.db.prepare('UPDATE entregas SET ciclo=? WHERE cliente=? AND ciclo=?').bind(vence, c.id, c.vence)]);
    return ficha(x, c.id);
  },
  async 'POST entregar'(x) { const c = await cliente(x, x.b.id); await x.db.prepare('INSERT INTO entregas (cliente,ciclo,nome,criado) VALUES (?,?,?,?)').bind(c.id, c.vence, limpo(x.b.nome, 80), Date.now()).run(); return ficha(x, c.id); },
  async 'POST tirar-entrega'(x) { const c = await cliente(x, x.b.id); await x.db.prepare('DELETE FROM entregas WHERE id=? AND cliente=? AND ciclo=?').bind(Number(x.b.entrega) || 0, c.id, c.vence).run(); return ficha(x, c.id); },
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
    const c = await cliente(x, x.b.id); let u; try { u = new URL(String(x.b.url ?? '').trim()); } catch {}
    if (!u || !/^https?:$/.test(u.protocol) || u.href.length > 1500) throw new Erro('Cole o link inteiro, começando com https://');
    await x.db.prepare("INSERT INTO arquivos (id,cliente,tipo,nome,dado,criado) VALUES (?,?,'link',?,?,?)").bind(sorteia(), c.id, limpo(x.b.nome, 80) || u.hostname.replace(/^www\./, ''), u.href, Date.now()).run();
    return ficha(x, c.id);
  },
  async 'POST tirar-material'(x) {
    const c = await cliente(x, x.b.id), a = await x.db.prepare("SELECT id,tipo,dado IS NULL guardado FROM arquivos WHERE id=? AND cliente=? AND tipo<>'logo'").bind(String(x.b.arquivo ?? ''), c.id).first();
    if (a) { await some(x, [a]); await x.db.prepare('DELETE FROM arquivos WHERE id=?').bind(a.id).run(); } return ficha(x, c.id);
  },
  async 'POST apagar'(x) {
    const c = await cliente(x, x.b.id); if (limpo(x.b.nome, 60).toLowerCase() !== c.nome.toLowerCase()) throw new Erro('Escreva o nome igual está no cadastro.');
    await some(x, (await x.db.prepare('SELECT id,tipo,dado IS NULL guardado FROM arquivos WHERE cliente=?').bind(c.id).all()).results);
    await x.db.batch([...['arquivos', 'entregas', 'pagamentos'].map(t => x.db.prepare(`DELETE FROM ${t} WHERE cliente=?`).bind(c.id)), x.db.prepare('DELETE FROM clientes WHERE id=?').bind(c.id)]);
    return lista(x);
  }
};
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
async function video(x) {
  if (!x.env.ARQ) throw new Erro('O envio de vídeo ainda não foi ligado. Cole o link dele.', 503);
  const c = await cliente(x, Number(x.url.searchParams.get('id'))), mime = (x.req.headers.get('content-type') || '').split(';')[0], n = Number(x.req.headers.get('content-length'));
  if (!/^video\/(mp4|quicktime|webm)$/.test(mime)) throw new Erro('Esse formato de vídeo não serve. Mande em MP4.');
  if (!n || n > VIDEO) throw new Erro('O vídeo pode ter até 95 MB. Se for maior, cole o link dele.', 413);
  const k = sorteia(); await x.env.ARQ.put(k, x.req.body, { httpMetadata: { contentType: mime } });
  await x.db.prepare("INSERT INTO arquivos (id,cliente,tipo,nome,mime,criado) VALUES (?,?,'video',?,?,?)").bind(k, c.id, limpo(x.url.searchParams.get('nome'), 80), mime, Date.now()).run(); return { id: k };
}

export async function onRequest({ request: req, env, params }) {
  const url = new URL(req.url), cam = [].concat(params.path || []), rota = req.method + ' ' + cam.join('/');
  try {
    const x = { req, env, url, db: env.DB, b: {}, ip: (await sha('ip' + (req.headers.get('cf-connecting-ip') || ''))).slice(0, 24) };
    const arq = req.method === 'GET' && (cam[0] === 'arquivo' || cam[0] === 'mini') && cam.length === 2, pub = Object.hasOwn(publico, rota);
    if (req.method !== 'GET' && req.headers.get('origin') !== url.origin) throw new Erro('Origem inválida.', 403);
    if (!pub) {
      const t = (req.headers.get('cookie') || '').match(new RegExp('(?:^|; )' + COOKIE + '=([0-9a-f]{64})'))?.[1], h = t && await sha(t);
      if (!h || !await env.DB.prepare('SELECT 1 FROM sessoes WHERE hash=? AND expira>?').bind(h, Date.now()).first()) return json({ erro: 'Entre com a sua senha.', sair: 1 }, 401);
      x.ses = h;
    }
    if (arq) return await arquivo(x, cam[1], cam[0] === 'mini');
    if (rota === 'POST video') return json(await video(x));
    if (!pub && !Object.hasOwn(privado, rota)) return json({ erro: 'Não encontrado.' }, 404);
    if (req.method === 'POST') { x.b = await req.json().catch(() => null); if (!x.b || typeof x.b !== 'object') throw new Erro('Pedido inválido.'); }
    const r = await (pub ? publico : privado)[rota](x);
    return r instanceof Response ? r : json(r);
  } catch (e) {
    if (e instanceof Erro) return json({ erro: e.message }, e.status);
    console.error(rota, e.stack || e); return json({ erro: 'Algo deu errado. Tente de novo.' }, 500);
  }
}
