import { Erro, json, sorteia, sha, igual, hashSenha, limite, limpo, cerca, jpeg, relogio } from './base.js';
import { dadosVisual, guardaVisual, ambiente, biscoito } from './barbearia.js';
import { guarda } from './reservas.js';
import { LISTA, HORARIO, fotoDe } from './estoque.js';
import { curto, curtoOk } from '../site/visual.js';
import { lerLista } from '../site/lista.js';

/* Painel de quem vende: usa a "barbearia" número 0 para guardar a senha e a entrada. */
const COOKIE = '__Host-chefe', DURA = 90 * 864e5;
const pega = async (env, id) => { const l = Number.isInteger(id) && id > 0 && await env.DB.prepare('SELECT * FROM lojas WHERE id=?').bind(id).first(); if (!l) throw new Erro('Barbearia não encontrada.', 404); return l; };
const dataOk = d => /^\d{4}-\d\d-\d\d$/.test(d || '') && !isNaN(Date.parse(d));
const faixaOk = h => Array.isArray(h) && h.length <= 2 && h.every((f, i) => Array.isArray(f) && f.length === 2 && f.every(m => Number.isInteger(m) && m >= 0 && m < 1440 && m % 30 === 0) && f[0] < f[1] && (!i || f[0] > h[i - 1][1]));
const mes = b => { const preco = Math.round(Number(b.preco) * 100) / 100; if (!(preco >= 0 && preco <= 10000)) throw new Erro('Confira a mensalidade.'); if (!dataOk(b.vence)) throw new Erro('Confira o vencimento.'); return [preco, b.vence]; };
async function slugOk(env, s, id = 0) { s = curto(s); if (!curtoOk(s)) throw new Erro('O link precisa ter de 3 a 30 letras ou números.'); if (await env.DB.prepare('SELECT 1 FROM lojas WHERE slug=? AND id<>?').bind(s, id).first()) throw new Erro('Já existe uma barbearia com esse link. Mude um pouco.', 409); return s; }

async function lista(env) {
  const { results } = await env.DB.prepare(`SELECT l.*, (SELECT hash IS NOT NULL FROM senha s WHERE s.loja=l.id) senha, (SELECT estado FROM mp_conta m WHERE m.loja=l.id) mp,
    (SELECT COUNT(*) FROM reservas r WHERE r.loja=l.id AND r.status IN ('pago','atendido','faltou') AND r.pago_em>?) n FROM lojas l ORDER BY l.nome COLLATE NOCASE`).bind(Date.now() - 30 * 864e5).all();
  return { hoje: relogio().hoje, base: env.BASE, l: results.map(l => ({ id: l.id, slug: l.slug, nome: l.nome, wa: l.wa, end: l.endereco, insta: l.insta, quad: !!l.quadrado, amostra: !!l.amostra, criado: l.criado, cor: l.cor, fundo: l.fundo, logo: l.logo ? '/api/foto/' + l.logo : '', estado: l.estado, preco: l.preco, vence: l.vence, senha: !!l.senha, mp: l.mp === 'ok', n: l.n })) };
}
async function sessao(x) {
  const t = sorteia(32), db = x.env.C;
  await db.batch([db.prepare('DELETE FROM sessoes WHERE loja=$L AND expira<?').bind(Date.now()), db.prepare('INSERT INTO sessoes (loja,hash,expira) VALUES ($L,?,?)').bind(await sha(t), Date.now() + DURA)]);
  return json({ ok: 1 }, 200, { 'set-cookie': `${COOKIE}=${t}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${DURA / 1e3}` });
}
const publico = {
  async 'POST entrar'(x) {
    const db = x.env.C; await limite(db, 'log-' + x.ip, 8, 900); await limite(db, 'log', 40, 900);
    const s = await db.prepare('SELECT * FROM senha WHERE loja=$L').first();
    if (!s?.hash || !igual(await hashSenha(String(x.b.senha ?? '').slice(0, 200), s.sal), s.hash)) throw new Erro('Senha errada. Tente de novo.', 401);
    return sessao(x);
  },
  async 'POST criar-senha'(x) {
    const db = x.env.C, senha = String(x.b.senha ?? ''); await limite(db, 'log-' + x.ip, 8, 900);
    if (senha.length < 8 || senha.length > 200) throw new Erro('A senha precisa ter 8 letras ou números, no mínimo.');
    const sal = sorteia(), u = await db.prepare('UPDATE senha SET sal=?,hash=?,convite=NULL WHERE loja=$L AND convite=? AND convite_expira>?').bind(sal, await hashSenha(senha, sal), await sha(String(x.b.convite ?? '')), Date.now()).run();
    if (!u.meta.changes) throw new Erro('Este convite já foi usado ou venceu.', 403);
    await db.prepare('DELETE FROM sessoes WHERE loja=$L').run();
    return sessao(x);
  }
};
const privado = {
  'GET lojas': x => lista(x.env),
  async 'POST sair'(x) { await x.env.C.prepare('DELETE FROM sessoes WHERE loja=$L AND hash=?').bind(x.ses).run(); return json({}, 200, { 'set-cookie': `${COOKIE}=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0` }); },
  // Cria a barbearia pronta: visual, serviços e horário. Fotos chegam uma por vez em seguida.
  async 'POST criar'(x) {
    const b = x.b, env = x.env, v = dadosVisual(b), slug = await slugOk(env, b.slug), [preco, vence] = mes(b), { itens, erros } = lerLista(b.lista);
    if (b.logo) jpeg(b.logo);
    if (erros.length) throw new Erro(`Não entendi esta linha: "${erros[0]}". Escreva o nome e o preço.`);
    if (!itens.length) throw new Erro('Coloque pelo menos um serviço com preço.');
    if (itens.length > 60) throw new Erro('São no máximo 60 itens.');
    if (!Array.isArray(b.H) || b.H.length !== 7 || !b.H.every(faixaOk) || !b.H.some(h => h.length)) throw new Erro('Confira os dias e as horas.');
    const de = Object.fromEntries(itens.map(i => [i.id, 'n' + sorteia(6)])), cat = itens.map(i => ({ ...i, id: de[i.id], ...(i.k ? { k: i.k.map(y => de[y]) } : {}), ...(fotoDe(i) ? { e: fotoDe(i) } : {}) }));
    let l; try { l = await env.DB.prepare("INSERT INTO lojas (slug,nome,wa,endereco,insta,cor,fundo,estado,preco,vence,criado) VALUES (?,?,?,?,?,?,?,'ativa',?,?,?) RETURNING *").bind(slug, v.nome, v.wa, v.endereco, v.insta, v.cor, v.fundo, preco, vence, Date.now()).first(); }
    catch (e) { if (/UNIQUE/i.test(e.message)) throw new Erro('Já existe uma barbearia com esse link. Mude um pouco.', 409); throw e; }
    const db = cerca(env.DB, l.id);
    await guarda(db, 'capa', 1); await guarda(db, 'cat', cat); await guarda(db, 'H', b.H); await guarda(db, 'AG', b.H.map(h => h.length ? 1 : 0)); await db.prepare('INSERT INTO senha (loja) VALUES ($L)').run();
    if (b.logo) await guardaVisual(ambiente(env, l), b);
    return { id: l.id };
  },
  // Amostra para mostrar ao barbeiro: só o nome é obrigatório, o resto já vem pronto.
  async 'POST amostra'(x) {
    const b = x.b, env = x.env, v = dadosVisual(b, 1), raiz = (curto(v.nome) || 'barbearia').slice(0, 26); if (b.logo) jpeg(b.logo);
    let l; for (let i = 1; !l && i < 60; i++) {
      const slug = i > 1 ? raiz + i : raiz; if (!curtoOk(slug)) continue;
      l = await env.DB.prepare("INSERT INTO lojas (slug,nome,wa,endereco,insta,cor,fundo,estado,preco,vence,criado,amostra) VALUES (?,?,?,?,?,?,?,'ativa',0,?,?,1) ON CONFLICT(slug) DO NOTHING RETURNING *").bind(slug, v.nome, v.wa, v.endereco, v.insta, v.cor, v.fundo, relogio().hoje, Date.now()).first();
    }
    if (!l) throw new Erro('Mude um pouco o nome.', 409);
    const db = cerca(env.DB, l.id);
    await guarda(db, 'capa', 1); await guarda(db, 'cat', LISTA); await guarda(db, 'H', HORARIO); await guarda(db, 'AG', HORARIO.map(h => h.length ? 1 : 0)); await guarda(db, 'formas', { pix: 1, cartao: 0, taxa: 0 });
    await db.prepare('INSERT INTO senha (loja) VALUES ($L)').run();
    if (b.logo) await guardaVisual(ambiente(env, l), b);
    return { id: l.id };
  },
  // Fechou negócio: limpa os testes e vira barbearia de verdade, com o mesmo link e o mesmo visual.
  async 'POST virar'(x) {
    const l = await pega(x.env, x.b.id); if (!l.amostra) throw new Erro('Essa já é cliente.', 409);
    const [preco, vence] = mes(x.b), wa = String(x.b.wa ?? '').replace(/\D/g, '').replace(/^55(?=\d{10,11}$)/, ''), db = cerca(x.env.DB, l.id);
    if (!/^[1-9]\d{9,10}$/.test(wa)) throw new Erro('Escreva o WhatsApp com o DDD. Exemplo: (81) 90000-0000');
    await x.env.DB.batch([...['reservas', 'pagamentos', 'horarios', 'sessoes'].map(t => db.prepare(`DELETE FROM ${t} WHERE loja=$L`)), db.prepare("DELETE FROM config WHERE loja=$L AND k='formas'"),
      x.env.DB.prepare('UPDATE lojas SET amostra=0,wa=?,preco=?,vence=? WHERE id=?').bind(wa, preco, vence, l.id)]);
    return lista(x.env);
  },
  async 'POST foto'(x) {
    const l = await pega(x.env, x.b.id), db = cerca(x.env.DB, l.id), d = jpeg(x.b.dado);
    if ((await db.prepare('SELECT COUNT(*) n FROM fotos WHERE loja=$L AND ordem<1000000').first()).n >= 20) throw new Erro('Já tem 20 fotos.');
    await db.prepare('INSERT INTO fotos (loja,id,ordem,dado) SELECT $L,?,COALESCE(MAX(ordem),0)+1,? FROM fotos WHERE loja=$L AND ordem<1000000').bind(sorteia(), d).run(); return {};
  },
  // Convite novo: serve para a primeira senha e para quem esqueceu.
  async 'POST convite'(x) {
    const l = await pega(x.env, x.b.id), t = sorteia(20); if (l.amostra) throw new Erro('Transforme em cliente antes.', 409);
    await cerca(x.env.DB, l.id).prepare('INSERT INTO senha (loja,convite,convite_expira) VALUES ($L,?1,?2) ON CONFLICT(loja) DO UPDATE SET convite=?1,convite_expira=?2').bind(await sha(t), Date.now() + 7 * 864e5).run();
    return { url: `${x.env.BASE}/${l.slug}/painel?convite=${t}` };
  },
  // Entra no painel do barbeiro sem a senha dele. Vale 12 horas.
  async 'POST abrir'(x) {
    const l = await pega(x.env, x.b.id), t = sorteia(32);
    await cerca(x.env.DB, l.id).prepare('INSERT INTO sessoes (loja,hash,expira,chefe) VALUES ($L,?,?,1)').bind(await sha(t), Date.now() + 432e5).run();
    return json({ url: `/${l.slug}/painel` }, 200, { 'set-cookie': biscoito(l.id, t) });
  },
  async 'POST link'(x) { const l = await pega(x.env, x.b.id); await x.env.DB.prepare('UPDATE lojas SET slug=? WHERE id=?').bind(await slugOk(x.env, x.b.slug, l.id), l.id).run(); return lista(x.env); },
  async 'POST mensalidade'(x) { const l = await pega(x.env, x.b.id); await x.env.DB.prepare('UPDATE lojas SET preco=?,vence=? WHERE id=?').bind(...mes(x.b), l.id).run(); return lista(x.env); },
  // Pagou o mês: joga o vencimento um mês para a frente, no mesmo dia.
  async 'POST pagou'(x) {
    const l = await pega(x.env, x.b.id), [a, m, d] = l.vence.split('-').map(Number), ult = new Date(Date.UTC(a, m + 1, 0)).getUTCDate(), dia = Math.min(l.dia || d, ult);
    await x.env.DB.prepare("UPDATE lojas SET vence=?,dia=?,estado='ativa' WHERE id=? AND vence=?").bind(new Date(Date.UTC(a, m, dia)).toISOString().slice(0, 10), l.dia || d, l.id, l.vence).run(); return lista(x.env);
  },
  async 'POST estado'(x) { const l = await pega(x.env, x.b.id); await x.env.DB.prepare('UPDATE lojas SET estado=? WHERE id=?').bind(x.b.ativa ? 'ativa' : 'bloqueada', l.id).run(); return lista(x.env); },
  async 'POST apagar'(x) {
    const l = await pega(x.env, x.b.id); if (x.b.slug !== l.slug) throw new Erro('Escreva o link da barbearia para confirmar.');
    const db = cerca(x.env.DB, l.id);
    if (!l.amostra && await db.prepare("SELECT 1 FROM reservas WHERE loja=$L AND status='pago' AND (dia='produto' OR dia>=?)").bind(relogio().hoje).first()) throw new Erro('Tem cliente que já pagou e ainda não foi atendido. Bloqueie, em vez de apagar.', 409);
    await x.env.DB.batch([...['pagamentos', 'reservas', 'horarios', 'fotos', 'config', 'sessoes', 'senha', 'mp_state', 'mp_conta'].map(t => db.prepare(`DELETE FROM ${t} WHERE loja=$L`)), x.env.DB.prepare('DELETE FROM lojas WHERE id=?').bind(l.id)]);
    return lista(x.env);
  }
};
export async function admin(x, rota) {
  x.env = { ...x.env, C: cerca(x.env.DB, 0) };
  const pub = Object.hasOwn(publico, rota), prv = Object.hasOwn(privado, rota);
  if (!pub && !prv) return json({ erro: 'Não encontrado.' }, 404);
  if (prv) {
    const t = (x.req.headers.get('cookie') || '').match(new RegExp('(?:^|; )' + COOKIE + '=([0-9a-f]{64})'))?.[1], h = t && await sha(t);
    if (!h || !await x.env.C.prepare('SELECT 1 FROM sessoes WHERE loja=$L AND hash=? AND expira>?').bind(h, Date.now()).first()) return json({ erro: 'Entre com a sua senha.', sair: 1 }, 401);
    x.ses = h;
  }
  const r = await (pub ? publico : privado)[rota](x);
  return r instanceof Response ? r : json(r);
}
