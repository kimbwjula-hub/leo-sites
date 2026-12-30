import { Erro, json, sorteia, sha, igual, hashSenha, limite, limpo, texto, imagem } from '../../lib/base.js';

const COOKIE = '__Host-start', DURA = 60 * 864e5;
/* envio = texto e fotos mandados juntos; só aparece no site o que o dono marcar (envio 0 = foto de oferta) */
async function envios(db, soSite) {
  const { results } = await db.prepare(`SELECT e.id,e.texto,e.site,e.criado,(SELECT json_group_array(f.id) FROM fotos f WHERE f.envio=e.id) fotos FROM envios e ${soSite ? 'WHERE e.site=1' : ''} ORDER BY e.id DESC LIMIT 200`).all();
  return { envios: results.map(e => ({ ...e, fotos: JSON.parse(e.fotos) })).filter(e => !soSite || e.fotos.length) };
}
const foto = (db, envio, d) => { const f = imagem(d, 17e5), id = sorteia(); if (f.mime !== 'image/jpeg') throw new Erro('Essa imagem não serviu. Tente outra.'); return db.prepare('INSERT INTO fotos (id,envio,dado) VALUES (?,?,?)').bind(id, envio, f.dado).run().then(() => id); };
async function sessao(x) {
  const t = sorteia(32);
  await x.db.batch([x.db.prepare('DELETE FROM sessoes WHERE expira<?').bind(Date.now()), x.db.prepare('INSERT INTO sessoes VALUES (?,?)').bind(await sha(t), Date.now() + DURA)]);
  return json({ ok: 1 }, 200, { 'set-cookie': `${COOKIE}=${t}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${DURA / 1e3}` });
}
const publico = {
  async 'GET ofertas'(x) { const v = await x.db.prepare("SELECT v FROM guarda WHERE k='ofertas'").first(); return v ? JSON.parse(v.v) : { items: null }; },
  'GET fotos': x => envios(x.db, 1),
  async 'POST entrar'(x) {
    await limite(x.db, 'log-' + x.ip, 8, 900); await limite(x.db, 'log', 40, 900); const s = await x.db.prepare('SELECT * FROM senha').first();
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
  'GET envios': x => envios(x.db),
  async 'POST sair'(x) { await x.db.prepare('DELETE FROM sessoes WHERE hash=?').bind(x.ses).run(); return json({}, 200, { 'set-cookie': `${COOKIE}=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0` }); },
  async 'POST envio'(x) { return x.db.prepare('INSERT INTO envios (texto,criado) VALUES (?,?) RETURNING id').bind(texto(x.b.texto, 2000), Date.now()).first(); },
  async 'POST foto'(x) {
    const e = Number(x.b.envio) || 0; if (e && !await x.db.prepare('SELECT 1 FROM envios WHERE id=?').bind(e).first()) throw new Erro('Tente enviar de novo.', 404);
    if ((await x.db.prepare('SELECT COUNT(*) n FROM fotos').first()).n >= 400) throw new Erro('Já tem 400 fotos. Remova algumas antigas.');
    return { url: '/i/' + await foto(x.db, e, x.b.dado) };
  },
  async 'POST mostrar'(x) { await x.db.prepare('UPDATE envios SET site=? WHERE id=?').bind(x.b.site ? 1 : 0, Number(x.b.id) || 0).run(); return envios(x.db); },
  async 'POST remover'(x) { const i = Number(x.b.id) || -1; await x.db.batch([x.db.prepare('DELETE FROM fotos WHERE envio=?').bind(i), x.db.prepare('DELETE FROM envios WHERE id=?').bind(i)]); return envios(x.db); },
  async 'POST ofertas'(x) {
    if (!Array.isArray(x.b.items) || x.b.items.length > 40) throw new Erro('Lista inválida.');
    const items = x.b.items.map(o => ({ id: limpo(o.id || sorteia(), 40), cat: limpo(o.cat, 40), name: limpo(o.name, 60), desc: limpo(o.desc, 120), price: limpo(o.price, 30), parc: limpo(o.parc, 40), img: /^(img\/[\w.-]+|\/i\/[0-9a-f]{32})$/.test(o.img) ? o.img : 'img/k1.jpg', hot: !!o.hot }));
    await x.db.prepare("INSERT INTO guarda VALUES ('ofertas',?1) ON CONFLICT(k) DO UPDATE SET v=?1").bind(JSON.stringify({ items })).run(); return { items };
  }
};
export async function onRequest({ request: req, env, params }) {
  const url = new URL(req.url), rota = req.method + ' ' + [].concat(params.path || []).join('/');
  try {
    const x = { req, db: env.DB, b: {}, ip: (await sha('ip' + (req.headers.get('cf-connecting-ip') || ''))).slice(0, 24) }, pub = Object.hasOwn(publico, rota);
    if (req.method !== 'GET' && req.headers.get('origin') !== url.origin) throw new Erro('Origem inválida.', 403);
    if (!pub && !Object.hasOwn(privado, rota)) return json({ erro: 'Não encontrado.' }, 404);
    if (!pub) {
      const t = (req.headers.get('cookie') || '').match(new RegExp('(?:^|; )' + COOKIE + '=([0-9a-f]{64})'))?.[1], h = t && await sha(t);
      if (!h || !await env.DB.prepare('SELECT 1 FROM sessoes WHERE hash=? AND expira>?').bind(h, Date.now()).first()) return json({ erro: 'Entre com a senha.', sair: 1 }, 401);
      x.ses = h;
    }
    if (req.method === 'POST') { x.b = await req.json().catch(() => null); if (!x.b || typeof x.b !== 'object') throw new Erro('Pedido inválido.'); }
    const r = await (pub ? publico : privado)[rota](x); return r instanceof Response ? r : json(r);
  } catch (e) { if (e instanceof Erro) return json({ erro: e.message }, e.status); console.error(rota, e.stack || e); return json({ erro: 'Algo deu errado. Tente de novo.' }, 500); }
}
