import { Erro, json, sorteia, sha, igual, hmac, hashSenha, relogio, maisDias, limite } from '../../lib/base.js';
import { pedido, tempo, GRUPOS } from '../../lib/catalogo.js';
import { conectar, retorno, chama, conta } from '../../lib/mp.js';
import { RESERVA, DIAS, partes, SEM_CHOQUE, TC, comTaxa, cfg, guarda, pega, valeHora, naFaixa, ocupada, derruba, mudaHora, devolve, confere, registra, cancelaPendentes, limpa } from '../../lib/reservas.js';

const PROD = 'produto';
const COOKIE = '__Host-leao', ANO = 400 * 864e5; // entra uma vez só: cada visita ao painel renova o prazo
const DE_ITEM = 1e6; // na tabela de fotos, ordem a partir daqui é foto de serviço ou produto, não da capa
const limpo = (s, n) => String(s ?? '').replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, n);
const publica = r => ({ id: r.id, dia: r.dia, m: r.m, n: r.nome, t: r.tel, it: JSON.parse(r.itens), v: r.valor, du: r.dur, f: r.forma, s: r.status, exp: r.expira, cr: r.criado, pe: r.pago_em, dev: r.devolvido, mp: !!r.pago_id });

async function loja(env, quem) {
  const db = env.DB, c = relogio(), ate = maisDias(c.hoje, DIAS - 1);
  const [k, h, o, f, mp] = await Promise.all([cfg(db),
    db.prepare('SELECT dia,m,tipo FROM horarios WHERE dia BETWEEN ? AND ?').bind(c.hoje, ate).all(),
    db.prepare("SELECT id,dia,m,dur FROM reservas WHERE dia BETWEEN ? AND ? AND status IN ('pago','atendido','faltou')").bind(c.hoje, ate).all(),
    db.prepare('SELECT id,arq FROM fotos WHERE ordem<1000000 ORDER BY ordem').all(), conta(env)]);
  return { ...k, msg: quem ? k.msg : undefined, cat: k.cat.map(({ s, f, ...x }) => ({ ...x, min: tempo(x, k.cat), src: f ? '/api/foto/' + f : s ? `/img/s/${x.id}.webp` : '' })),
    precos: Object.fromEntries(k.cat.map(x => [x.id, x.p])), off: Object.fromEntries(k.cat.filter(x => x.off).map(x => [x.id, 1])), // telas abertas antes desta versão
    hoje: c.hoje, min: c.min, t: Date.now(), extra: h.results.filter(x => x.tipo === 'e').map(x => [x.dia, x.m]), bloq: h.results.filter(x => x.tipo === 'b').map(x => [x.dia, x.m]),
    ocup: quem ? undefined : o.results.flatMap(x => partes(x.m, x.dur).map(c => [x.dia, c])), fotos: f.results.map(x => ({ id: x.id, src: x.arq ? `/img/${x.arq}.webp` : `/api/foto/${x.id}` })),
    paga: mp?.estado === 'ok', pk: env.MP_PUBLIC_KEY || mp?.public_key || '' };
}
async function painel(env) {
  const db = env.DB, l = await loja(env, 'b'), mp = await conta(env);
  const { results } = await db.prepare("SELECT *, EXISTS(SELECT 1 FROM pagamentos p WHERE p.reserva=reservas.id AND p.status='pending') pend FROM reservas WHERE (dia BETWEEN ? AND ? AND status IN ('espera','pago','atendido','faltou','expirou')) OR (dia='produto' AND (status='pago' OR (status IN ('espera','atendido','expirou') AND criado>?))) ORDER BY dia,m").bind(l.hoje, maisDias(l.hoje, DIAS - 1), Date.now() - 864e5).all();
  return { ...l, B: results.map(r => ({ ...publica(r), px: !!r.pend, nv: r.status === 'pago' && !!r.pago_id && !r.visto })), mp: mp ? { nome: mp.nome, estado: mp.estado } : null, mpPronto: !!(env.MP_APP_ID && env.MP_CLIENT_SECRET) };
}

/* ---------- cliente ---------- */
const publico = {
  'GET loja': async x => { x.depois(limpa(x.env)); return loja(x.env); },
  async 'POST reservar'(x) {
    let { car, dia, m, id } = x.b; const nome = limpo(x.b.nome, 60), tel = String(x.b.tel ?? '').replace(/\D/g, ''), db = x.env.DB;
    if (nome.length < 2) throw new Erro('Escreva o seu nome.');
    if (!/^[1-9]\d9\d{8}$/.test(tel)) throw new Erro('Escreva o número com o DDD. Exemplo: (81) 90000-0000');
    if ((await conta(x.env))?.estado !== 'ok') throw new Erro('O pagamento está fora do ar. Chame a barbearia no WhatsApp.', 503);
    await limite(db, 'res-' + x.ip, 40, 3600);
    const k = await cfg(db), p = pedido(car, k.cat);
    if (!p) throw new Erro('Um dos serviços mudou. Escolha de novo.', 409);
    await limpa(x.env);
    if (p.produto) { dia = PROD; m = Date.now() * 100 + Math.floor(Math.random() * 100); } // compra só de produto: não ocupa horário
    else if (!await valeHora(db, dia, m, p.dur) || await ocupada(db, dia, m, p.dur)) throw new Erro('Esse horário não está mais livre. Escolha outro.', 409);
    const velha = await pega(db, id);
    if (velha?.status === 'espera') {
      if (velha.dia === dia && (p.produto || velha.m === m) && velha.valor === p.valor && velha.dur === p.dur && velha.itens === JSON.stringify(p.itens) && velha.expira > Date.now() + 6e4) {
        await db.prepare('UPDATE reservas SET nome=?,tel=? WHERE id=?').bind(nome, tel, velha.id).run(); return publica(await pega(db, velha.id));
      }
      const u = await db.prepare("UPDATE reservas SET status='desistiu' WHERE id=? AND status='espera'").bind(velha.id).run();
      if (u.meta.changes) await cancelaPendentes(x.env, velha.id);
    }
    const ab = await db.prepare("SELECT COUNT(*) n FROM reservas WHERE status='espera' AND tel=?").bind(tel).first(), ai = await db.prepare("SELECT COUNT(*) n FROM reservas WHERE status='espera' AND ip=?").bind(x.ip).first();
    if (ab.n >= 2 || ai.n >= 30) throw new Erro('Você já tem horários esperando pagamento. Pague um deles ou espere 10 minutos.', 429);
    const nid = sorteia(), t = Date.now();
    await (db.prepare("INSERT INTO reservas (id,dia,m,nome,tel,itens,valor,status,criado,expira,ip,dur) VALUES (?,?,?,?,?,?,?,'espera',?,?,?,?)").bind(nid, dia, m, nome, tel, JSON.stringify(p.itens), p.valor, t, t + RESERVA, x.ip, p.dur)).run();
    return publica(await pega(db, nid));
  },
  async 'POST pix'(x) {
    const r = await aberta(x), db = x.env.DB, ja = await db.prepare("SELECT * FROM pagamentos WHERE reserva=? AND forma='Pix' AND status='pending' AND qr IS NOT NULL").bind(r.id).first();
    if (ja) return { qr: ja.qr, img: ja.qr64, exp: r.expira, v: ja.valor };
    const total = comTaxa(await aceita(db, 'pix'), r.valor, 'pix');
    // O Mercado Pago só aceita Pix com 30 minutos ou mais; o sistema cancela o Pix aos 6 minutos.
    const p = await chama(x.env, 'POST', '/v1/payments', { ...base(x, r, total), payment_method_id: 'pix', date_of_expiration: new Date(Date.now() + 31 * 6e4 - 108e5).toISOString().replace('Z', '-03:00') }, 'pix-' + r.id);
    await registra(x.env, p);
    const t = p.point_of_interaction?.transaction_data;
    if (!t?.qr_code) throw new Erro('O Pix não foi gerado. Tente de novo ou use o cartão.', 502);
    return { qr: t.qr_code, img: t.qr_code_base64, exp: r.expira, v: total };
  },
  async 'POST cartao'(x) {
    const r = await aberta(x), d = x.b;
    const total = comTaxa(await aceita(x.env.DB, 'cartao'), r.valor, 'cartao');
    if ((d.total ?? r.valor) !== total) throw new Erro('O valor mudou. Confira e pague de novo.', 409, 'forma'); // nunca cobra diferente do que apareceu
    await limite(x.env.DB, 'car-' + x.ip, 12, 3600);
    if (!/^[\w-]{16,64}$/.test(d.token || '') || !/^[a-z_]{2,30}$/.test(d.payment_method_id || '')) throw new Erro('Confira os dados do cartão.');
    const doc = String(d.payer?.identification?.number || '').replace(/\D/g, ''), b = base(x, r, total);
    if (doc) b.payer.identification = { type: doc.length > 11 ? 'CNPJ' : 'CPF', number: doc };
    const p = await chama(x.env, 'POST', '/v1/payments', { ...b, token: d.token, payment_method_id: d.payment_method_id, ...(d.issuer_id ? { issuer_id: Number(d.issuer_id) } : {}), installments: 1, binary_mode: true, statement_descriptor: 'LEAO ARTE' }, 'car-' + (await sha(r.id + d.token)).slice(0, 40));
    const n = await registra(x.env, p);
    if (p.status === 'approved') { x.depois(cancelaPendentes(x.env, r.id, String(p.id))); return publica(n); }
    const pq = { cc_rejected_insufficient_amount: 'O cartão está sem limite. Tente outro cartão ou o Pix.', cc_rejected_bad_filled_security_code: 'O código de segurança está errado. Confira e tente de novo.', cc_rejected_bad_filled_date: 'A validade está errada. Confira e tente de novo.', cc_rejected_bad_filled_card_number: 'O número do cartão está errado. Confira e tente de novo.', cc_rejected_call_for_authorize: 'O banco pediu sua autorização. Ligue para o banco ou use o Pix.' };
    throw new Erro(pq[p.status_detail] || 'O cartão não foi aprovado. Tente outro cartão ou o Pix.', 402);
  },
  async 'POST meus'(x) {
    const ids = (Array.isArray(x.b.ids) ? x.b.ids : []).slice(0, 12), db = x.env.DB, l = [];
    for (const id of ids) {
      let r = await pega(db, id);
      if (r?.status === 'espera' && x.b.confere) { // caso o aviso automático atrase
        const p = await db.prepare("SELECT id FROM pagamentos WHERE reserva=? AND status='pending' ORDER BY criado DESC").bind(r.id).first();
        if (p) try { await limite(db, 'cf-' + p.id, 1, 3); r = await confere(x.env, p.id) || r; } catch {}
      }
      if (r) l.push(publica(r));
    }
    return { l };
  },
  async 'POST mp/aviso'(x) {
    const s = x.env.MP_WEBHOOK_SECRET;
    if (!s) throw new Erro('Aviso não configurado.', 503);
    const h = x.req.headers, p = Object.fromEntries((h.get('x-signature') || '').split(',').map(v => v.split('=').map(y => y.trim())));
    const id = String(x.url.searchParams.get('data.id') || x.b?.data?.id || ''), rq = h.get('x-request-id');
    const man = (id ? `id:${id.toLowerCase()};` : '') + (rq ? `request-id:${rq};` : '') + `ts:${p.ts};`;
    if (!p.ts || !p.v1 || !igual(await hmac(s, man), p.v1)) throw new Erro('Assinatura inválida.', 401);
    if (x.b.type === 'mp-connect' && x.b.action === 'application.deauthorized') { await x.env.DB.prepare("UPDATE mp_conta SET estado='reconectar' WHERE id=1 AND user_id=?").bind(String(x.b.user_id ?? '')).run(); return {}; }
    if (x.b.type === 'payment' && /^\d+$/.test(id)) try { await confere(x.env, id); } catch (e) { if (e.extra !== 404) throw e; } // com erro, o Mercado Pago avisa de novo
    return {};
  },
  /* ---------- entrada do barbeiro ---------- */
  async 'POST entrar'(x) {
    const db = x.env.DB; await limite(db, 'log-' + x.ip, 8, 900); await limite(db, 'log', 60, 900);
    const s = await db.prepare('SELECT * FROM senha WHERE id=1').first();
    if (!s?.hash || !igual(await hashSenha(String(x.b.senha ?? '').slice(0, 200), s.sal), s.hash)) throw new Erro('Senha errada. Tente de novo.', 401);
    return sessao(x);
  },
  async 'POST criar-senha'(x) {
    const db = x.env.DB, senha = String(x.b.senha ?? ''); await limite(db, 'log-' + x.ip, 8, 900);
    if (senha.length < 8 || senha.length > 200) throw new Erro('A senha precisa ter 8 letras ou números, no mínimo.');
    const sal = sorteia(), u = await db.prepare('UPDATE senha SET sal=?,hash=?,convite=NULL WHERE id=1 AND convite=? AND convite_expira>?').bind(sal, await hashSenha(senha, sal), await sha(String(x.b.convite ?? '')), Date.now()).run();
    if (!u.meta.changes) throw new Erro('Este convite já foi usado ou venceu. Peça outro para a Agência Nitro.', 403);
    await db.prepare('DELETE FROM sessoes').run();
    return sessao(x);
  }
};
async function sessao(x) {
  const t = sorteia(32), db = x.env.DB;
  await db.batch([db.prepare('DELETE FROM sessoes WHERE expira<?').bind(Date.now()), db.prepare('INSERT INTO sessoes VALUES (?,?)').bind(await sha(t), Date.now() + ANO)]);
  return json({ ok: 1 }, 200, { 'set-cookie': biscoito(t) });
}
const biscoito = t => `${COOKIE}=${t}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${ANO / 1e3}`;
async function aberta(x) {
  const r = await pega(x.env.DB, x.b.id);
  if (r?.status === 'pago') throw new Erro('Este horário já está pago.', 409, 'pago');
  if (r?.status !== 'espera' || r.expira < Date.now()) throw new Erro('O tempo acabou. Comece de novo.', 410);
  if (r.dia !== PROD && await ocupada(x.env.DB, r.dia, r.m, r.dur, r.id)) throw new Erro('Outra pessoa pagou primeiro. Escolha outro horário.', 410, 'perdeu');
  return r;
}
const base = (x, r, total) => ({ transaction_amount: total, description: 'Barbearia Leão Arte: ' + JSON.parse(r.itens).map(i => i.n).join(' + ').slice(0, 180), external_reference: r.id, notification_url: x.env.BASE + '/api/mp/aviso?source_news=webhooks', payer: { email: `cliente.${r.tel}@agencianitro.com.br`, first_name: r.nome.split(' ')[0] } });

/* ---------- barbeiro ---------- */
async function dele(x) { const r = await pega(x.env.DB, x.b.id); if (!r) throw new Erro('Horário não encontrado.', 404); return r; }
const troca = async (x, r, para, de) => { let u; try { u = await x.env.DB.prepare(`UPDATE reservas SET status=? WHERE id=? AND status IN (${de.map(() => '?').join()})${para === 'pago' ? ' AND ' + SEM_CHOQUE : ''}`).bind(para, r.id, ...de).run(); } catch { throw new Erro('Outra pessoa já marcou esse horário.', 409); } if (!u.meta.changes) throw new Erro('Esse horário mudou. Olhe a lista de novo.', 409); };
const horaOk = x => { const { dia, m } = x.b, c = relogio(); if (!/^\d{4}-\d\d-\d\d$/.test(dia || '') || dia < c.hoje || dia > maisDias(c.hoje, DIAS - 1)) throw new Erro('Dia inválido.'); return dia; };
const acha = (cat, id) => { const s = cat.find(y => y.id === id); if (!s) throw new Erro('Esse item não existe mais.', 404); return s; };
function jpeg(d) { d = String(d || ''); if (!/^data:image\/jpeg;base64,[A-Za-z0-9+/]+=*$/.test(d) || d.length > 9e5) throw new Erro('Essa foto não serviu. Tente outra.'); return d.split(',')[1]; }
const aceita = async (db, f) => { const k = (await cfg(db)).formas; if (!k[f]) throw new Erro(f === 'pix' ? 'A barbearia não está aceitando Pix agora. Pague com cartão.' : 'A barbearia não está aceitando cartão agora. Pague com Pix.', 409, 'forma'); return k; };
const faixaOk = h => Array.isArray(h) && h.length <= 2 && h.every((f, i) => Array.isArray(f) && f.length === 2 && f.every(minuto) && f[0] < f[1] && (!i || f[0] > h[i - 1][1]));
const minuto = m => Number.isInteger(m) && m >= 0 && m < 1440 && m % 30 === 0;
const privado = {
  'GET painel': async x => { await limpa(x.env); return painel(x.env); },
  // Dinheiro que entrou entre dois dias, pela data do pagamento, e o total do período usado na comparação.
  async 'GET dinheiro'(x) {
    const g = k => { const d = x.url.searchParams.get(k); if (!/^\d{4}-\d\d-\d\d$/.test(d || '') || isNaN(Date.parse(d))) throw new Erro('Data inválida.'); return Date.parse(d + 'T03:00:00Z'); };
    const de = g('de'), ate = g('ate') + 864e5, a = g('a'), b = g('b') + 864e5, vale = "status IN ('pago','atendido','faltou') AND valor>devolvido AND COALESCE(pago_em,criado)>=? AND COALESCE(pago_em,criado)<?";
    if (ate - de > 40 * 864e5 || b - a > 40 * 864e5) throw new Erro('Período grande demais.');
    const [l, c] = await x.env.DB.batch([x.env.DB.prepare(`SELECT nome n,itens it,valor-devolvido v,forma f,COALESCE(pago_em,criado) t FROM reservas WHERE ${vale} ORDER BY t DESC LIMIT 3000`).bind(de, ate), x.env.DB.prepare(`SELECT COALESCE(SUM(valor-devolvido),0) v FROM reservas WHERE ${vale}`).bind(a, b)]);
    return { l: l.results.map(r => ({ ...r, it: JSON.parse(r.it).map(i => i.n), d: relogio(r.t).hoje, m: relogio(r.t).min })), antes: c.results[0].v };
  },
  async 'POST sair'(x) { await x.env.DB.prepare('DELETE FROM sessoes WHERE hash=?').bind(x.ses).run(); return json({}, 200, { 'set-cookie': `${COOKIE}=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0` }); },
  async 'POST atendido'(x) { const r = await dele(x); await troca(x, r, 'atendido', ['pago']); return painel(x.env); },
  async 'POST voltar'(x) { const r = await dele(x); if (r.devolvido) throw new Erro('O dinheiro já foi devolvido. Não dá para voltar.', 409); await troca(x, r, 'pago', ['atendido', 'faltou']); return painel(x.env); },
  async 'POST faltou'(x) {
    const r = await dele(x), c = relogio();
    if (r.dia === PROD || r.dia > c.hoje || (r.dia === c.hoje && r.m > c.min)) throw new Erro('Ainda não deu a hora desse cliente.', 409);
    await troca(x, r, 'faltou', ['pago']); // quem falta não recebe o dinheiro de volta
    return painel(x.env);
  },
  async 'POST recebi'(x) { const r = await dele(x); if (r.dia !== PROD && await ocupada(x.env.DB, r.dia, r.m, r.dur, r.id)) throw new Erro('Outra pessoa já marcou esse horário.', 409); await troca(x, r, 'pago', ['espera', 'expirou']); await x.env.DB.prepare("UPDATE reservas SET forma='direto',pago_em=? WHERE id=? AND pago_id IS NULL").bind(Date.now(), r.id).run(); await cancelaPendentes(x.env, r.id); await derruba(x.env, r.dia, r.m, r.id, r.dur); return painel(x.env); },
  async 'POST visto'(x) { await x.env.DB.prepare("UPDATE reservas SET visto=1 WHERE status<>'espera' AND visto=0" + (x.b.id ? ' AND id=?' : '')).bind(...(x.b.id ? [String(x.b.id)] : [])).run(); return painel(x.env); },
  async 'POST cancelar'(x) {
    const r = await dele(x);
    if (!['pago', 'espera'].includes(r.status)) throw new Erro('Esse horário mudou. Olhe a lista de novo.', 409);
    if (r.pago_id) await devolve(x.env, r.pago_id, Infinity).catch(() => { throw new Erro('A devolução não passou no Mercado Pago. O horário continua marcado.', 502); });
    await troca(x, r, 'cancelado', ['pago', 'espera']); await cancelaPendentes(x.env, r.id);
    return painel(x.env);
  },
  async 'POST mover'(x) { const r = await dele(x); if (r.dia === PROD || !['pago', 'espera'].includes(r.status)) throw new Erro('Esse horário não pode ser mudado.', 409); await mudaHora(x.env, r, x.b.dia, x.b.m, -1); return painel(x.env); },
  // Abre e bloqueia vários horários de uma vez. Horário com cliente não muda.
  async 'POST vagas'(x) {
    const dia = horaOk(x), db = x.env.DB, k = await cfg(db), li = l => [...new Set(Array.isArray(l) ? l : [])].filter(minuto).slice(0, 48);
    await limpa(x.env);
    const { results } = await db.prepare("SELECT m,dur FROM reservas WHERE dia=? AND status IN ('pago','atendido','faltou')").bind(dia).all(), oc = new Set(results.flatMap(r => partes(r.m, r.dur)));
    const ab = li(x.b.abre), pedidos = li(x.b.fecha), fe = pedidos.filter(m => !oc.has(m) && !ab.includes(m));
    if (!ab.length && !pedidos.length) throw new Erro('Nada mudou.');
    const q = [...ab.flatMap(m => [db.prepare("DELETE FROM horarios WHERE dia=? AND m=? AND tipo='b'").bind(dia, m), ...(naFaixa(k, dia, m) ? [] : [db.prepare("INSERT OR IGNORE INTO horarios VALUES (?,?,'e')").bind(dia, m)])]),
      ...fe.flatMap(m => [db.prepare("DELETE FROM horarios WHERE dia=? AND m=? AND tipo='e'").bind(dia, m), db.prepare("INSERT OR IGNORE INTO horarios VALUES (?,?,'b')").bind(dia, m)])];
    if (q.length) await db.batch(q);
    for (const m of fe) await derruba(x.env, dia, m);
    return { ...await painel(x.env), aviso: fe.length < pedidos.length ? 'Um cliente marcou antes de você bloquear. Esse horário continua com ele.' : '' };
  },
  // Liga ou desliga Pix e cartão na hora da compra. Um dos dois fica sempre ligado.
  async 'POST formas'(x) {
    const a = (await cfg(x.env.DB)).formas, f = { pix: x.b.pix ? 1 : 0, cartao: x.b.cartao ? 1 : 0, taxa: (x.b.taxa ?? a.taxa) ? 1 : 0, tc: TC.includes(x.b.tc) ? x.b.tc : a.tc };
    if (!f.pix && !f.cartao) throw new Erro('Deixe pelo menos uma forma de pagamento ligada.');
    await guarda(x.env.DB, 'formas', f); return painel(x.env);
  },
  // Antecedência mínima para o cliente marcar no mesmo dia.
  async 'POST antecedencia'(x) { if (![0, 35, 40, 45].includes(x.b.seg)) throw new Erro('Escolha um dos tempos.'); await guarda(x.env.DB, 'seg', x.b.seg); return painel(x.env); },
  // Mensagem que abre pronta no WhatsApp do cliente. Vazia = a original.
  async 'POST mensagem'(x) {
    const t = String(x.b.msg ?? '').replace(/\r\n?/g, '\n').replace(/[\u0000-\u0009\u000b-\u001f]/g, '').trim();
    if (t.length > 600) throw new Erro('A mensagem ficou grande demais.');
    await guarda(x.env.DB, 'msg', t); return painel(x.env);
  },
  // Horário fixo: a semana inteira de uma vez.
  async 'POST semana'(x) {
    const { H, AG } = x.b, db = x.env.DB;
    if (!Array.isArray(H) || H.length !== 7 || !H.every(faixaOk) || !Array.isArray(AG) || AG.length !== 7) throw new Erro('Confira as horas.');
    await db.batch([['H', H], ['AG', AG.map((v, d) => v && H[d].length ? 1 : 0)], ['feito', 1]].map(([k, v]) => db.prepare('INSERT INTO config (k,v) VALUES (?1,?2) ON CONFLICT(k) DO UPDATE SET v=?2').bind(k, JSON.stringify(v))));
    return painel(x.env);
  },
  // Dia especial: só estas horas abrem (lista vazia = não atende; sem lista = volta ao horário da semana).
  async 'POST especial'(x) {
    const db = x.env.DB, k = await cfg(db), todas = Array.from({ length: 48 }, (_, i) => i * 30), l = new Map();
    const pedidos = Array.isArray(x.b.dias) ? x.b.dias : [x.b]; if (!pedidos.length || pedidos.length > DIAS) throw new Erro('Escolha os dias.');
    for (const b of pedidos) { const dia = horaOk({ b: b || {} }); l.set(dia, Array.isArray(b.abertas) ? todas.filter(m => b.abertas.includes(m)) : null); }
    const muda = []; // vários dias em poucas consultas
    for (const [dia, v] of l) { const seg = todas.filter(m => naFaixa(k, dia, m)); if (!v) { l.set(dia, seg); continue; } if (v.length === seg.length && v.every(m => seg.includes(m))) continue; for (const m of todas) if (!v.includes(m)) muda.push([dia, m, 'b']); else if (!seg.includes(m)) muda.push([dia, m, 'e']); }
    const dias = JSON.stringify([...l.keys()]);
    await db.batch([db.prepare('DELETE FROM horarios WHERE dia IN (SELECT value FROM json_each(?))').bind(dias), ...(muda.length ? [db.prepare("INSERT OR IGNORE INTO horarios (dia,m,tipo) SELECT json_extract(value,'$[0]'),json_extract(value,'$[1]'),json_extract(value,'$[2]') FROM json_each(?)").bind(JSON.stringify(muda))] : [])]);
    const { results } = await db.prepare("SELECT DISTINCT dia,m,dur FROM reservas WHERE status='espera' AND dia IN (SELECT value FROM json_each(?))").bind(dias).all();
    for (const c of new Set(results.flatMap(r => partes(r.m, r.dur).filter(m => !l.get(r.dia).includes(m)).map(m => r.dia + ' ' + m)))) { const [dia, m] = c.split(' '); await derruba(x.env, dia, +m); }
    return painel(x.env);
  },
  async 'POST horas'(x) {
    const { d, h } = x.b, k = await cfg(x.env.DB);
    if (!(Number.isInteger(d) && d >= 0 && d < 8) || !faixaOk(h)) throw new Erro('Confira as horas.');
    if (d === 7) await guarda(x.env.DB, 'FE', { on: h.length > 0, h: h.length ? h : k.FE.h });
    else { k.H[d] = h; k.AG[d] = x.b.ag && h.length ? 1 : 0; await guarda(x.env.DB, 'H', k.H); await guarda(x.env.DB, 'AG', k.AG); }
    return painel(x.env);
  },
  async 'POST servico'(x) {
    const { cat } = await cfg(x.env.DB), s = acha(cat, x.b.id);
    if (x.b.on) delete s.off; else s.off = 1;
    await guarda(x.env.DB, 'cat', cat); return painel(x.env);
  },
  // Cria (sem id) ou muda um serviço, combo ou produto.
  async 'POST item'(x) {
    const db = x.env.DB, { cat } = await cfg(db), n = limpo(x.b.n, 60), p = Math.round(Number(x.b.p) * 100) / 100, novo = !x.b.id;
    const s = novo ? { id: 'n' + sorteia(6), g: x.b.g } : acha(cat, x.b.id);
    if (!GRUPOS.includes(s.g)) throw new Erro('Escolha o tipo.');
    if (n.length < 2) throw new Erro('Escreva o nome.');
    if (!(p >= 1 && p <= 10000)) throw new Erro('O preço precisa ser de R$ 1 até R$ 10.000.');
    if (cat.some(y => y.id !== s.id && y.n.toLowerCase() === n.toLowerCase())) throw new Erro('Já existe um item com esse nome.');
    if (novo && cat.length >= 60) throw new Erro('Já tem 60 itens. Apague um antes.');
    if (s.g === 'c') {
      const k = [...new Set(Array.isArray(x.b.k) ? x.b.k : [])], pt = cat.filter(y => y.g === 'a' && k.includes(y.id));
      if (pt.length < 2 || pt.length !== k.length) throw new Erro('Escolha pelo menos dois serviços para o combo.');
      const ig = cat.find(y => y.g === 'c' && y.id !== s.id && y.k.length === k.length && y.k.every(i => k.includes(i)));
      if (ig) throw new Erro(`O combo "${ig.n}" já tem esses mesmos serviços.`);
      const soma = pt.reduce((a, y) => a + y.p, 0);
      if (p > soma) throw new Erro(`Separados, eles custam R$ ${soma.toLocaleString('pt-BR')}. O combo não pode custar mais.`);
      s.k = pt.map(y => y.id);
    }
    s.n = n; s.p = p;
    if (s.g !== 'p' && x.b.t !== undefined) { // minutos; vazio volta ao tempo automático
      if (!x.b.t) delete s.t; else if (Number.isInteger(x.b.t) && x.b.t >= 5 && x.b.t <= 480) s.t = x.b.t; else throw new Erro('Escolha quanto tempo leva.');
    }
    let velha;
    if (x.b.foto) {
      const id = sorteia(); await db.prepare('INSERT INTO fotos (id,ordem,dado) VALUES (?,?,?)').bind(id, DE_ITEM, jpeg(x.b.foto)).run();
      velha = s.f; s.f = id;
    }
    if (novo) cat.push(s);
    await guarda(db, 'cat', cat);
    if (velha) await db.prepare('DELETE FROM fotos WHERE id=? AND ordem>=?').bind(velha, DE_ITEM).run();
    return painel(x.env);
  },
  async 'POST apagar-item'(x) {
    const db = x.env.DB, { cat } = await cfg(db), s = acha(cat, x.b.id), c = cat.find(y => y.k?.includes(s.id));
    if (c) throw new Erro(`Ele faz parte do combo "${c.n}". Apague ou mude o combo antes.`, 409);
    if (cat.length < 2) throw new Erro('Deixe pelo menos um item na lista.', 409);
    await guarda(db, 'cat', cat.filter(y => y !== s));
    if (s.f) await db.prepare('DELETE FROM fotos WHERE id=? AND ordem>=?').bind(s.f, DE_ITEM).run();
    return painel(x.env);
  },
  async 'POST ordem'(x) {
    const db = x.env.DB, { cat } = await cfg(db), ids = Array.isArray(x.b.ids) ? x.b.ids : [], sec = Array.isArray(x.b.sec) ? x.b.sec : [];
    if (sec.length !== GRUPOS.length || !GRUPOS.every(g => sec.includes(g))) throw new Erro('Ordem inválida.');
    const pos = i => { const n = ids.indexOf(i); return n < 0 ? 999 : n; };
    await guarda(db, 'cat', [...cat].sort((a, b) => pos(a.id) - pos(b.id))); await guarda(db, 'sec', sec);
    return painel(x.env);
  },
  async 'POST foto'(x) {
    const db = x.env.DB, d = jpeg(x.b.dado);
    if ((await db.prepare('SELECT COUNT(*) n FROM fotos WHERE ordem<1000000').first()).n >= 20) throw new Erro('Já tem 20 fotos. Remova uma antes.');
    await db.prepare('INSERT INTO fotos (id,ordem,dado) SELECT ?,COALESCE(MIN(ordem),1)-1,? FROM fotos WHERE ordem<1000000').bind(sorteia(), d).run(); return painel(x.env);
  },
  async 'POST tirar-foto'(x) { await x.env.DB.prepare('DELETE FROM fotos WHERE id=? AND ordem<1000000 AND (SELECT COUNT(*) FROM fotos WHERE ordem<1000000)>1').bind(String(x.b.id)).run(); return painel(x.env); },
  async 'GET mp/conectar'(x) { return Response.redirect(await conectar(x.env, x.ses), 302); },
  async 'GET mp/retorno'(x) {
    let r = 'ok'; try { await retorno(x.env, x.ses, x.url.searchParams); } catch (e) { r = e.message === 'negado' ? 'negado' : 'erro'; if (r === 'erro') console.error('retorno', e.message); }
    return Response.redirect(x.env.BASE + '/painel/?mp=' + r, 302);
  },
  async 'POST mp/desconectar'(x) { await x.env.DB.prepare('DELETE FROM mp_conta').run(); return painel(x.env); }
};

export async function onRequest({ request: req, env, params, waitUntil }) {
  const url = new URL(req.url), cam = [].concat(params.path || []).join('/'), rota = req.method + ' ' + cam;
  try {
    if (req.method === 'GET' && cam.startsWith('foto/')) {
      const f = await env.DB.prepare('SELECT dado FROM fotos WHERE id=?').bind(cam.slice(5)).first();
      return f?.dado ? new Response(Uint8Array.from(atob(f.dado), c => c.charCodeAt(0)), { headers: { 'content-type': 'image/jpeg', 'cache-control': 'public, max-age=31536000, immutable', 'x-content-type-options': 'nosniff' } }) : json({ erro: 'Foto não encontrada.' }, 404);
    }
    const pub = Object.hasOwn(publico, rota), prv = Object.hasOwn(privado, rota);
    if (!pub && !prv) return json({ erro: 'Não encontrado.' }, 404);
    const x = { req, env, url, b: {}, ip: (await sha('ip' + (req.headers.get('cf-connecting-ip') || ''))).slice(0, 24), depois: p => waitUntil(Promise.resolve(p).catch(e => console.error('depois', e.message))) };
    if (req.method === 'POST') {
      const or = req.headers.get('origin');
      if (rota !== 'POST mp/aviso' && or !== url.origin) throw new Erro('Origem inválida.', 403);
      x.b = await req.json().catch(() => null); if (!x.b || typeof x.b !== 'object') throw new Erro('Pedido inválido.');
    }
    if (prv) {
      const t = (req.headers.get('cookie') || '').match(new RegExp(COOKIE + '=([0-9a-f]{64})'))?.[1], h = t && await sha(t);
      const se = h && await env.DB.prepare('SELECT expira FROM sessoes WHERE hash=? AND expira>?').bind(h, Date.now()).first();
      if (!se) return cam.startsWith('mp/') && req.method === 'GET' ? Response.redirect(env.BASE + '/painel/', 302) : json({ erro: 'Entre com a sua senha.', sair: 1 }, 401);
      x.ses = h;
      if (rota === 'GET painel' && se.expira < Date.now() + ANO - 864e5) { await env.DB.prepare('UPDATE sessoes SET expira=? WHERE hash=?').bind(Date.now() + ANO, h).run(); x.cookie = biscoito(t); }
    }
    const r = await (pub ? publico : privado)[rota](x);
    return r instanceof Response ? r : json(r, 200, x.cookie ? { 'set-cookie': x.cookie } : {});
  } catch (e) {
    if (e instanceof Erro) return json({ erro: e.message, cod: e.extra }, e.status);
    console.error(rota, e.stack || e);
    return json({ erro: 'Algo deu errado. Tente de novo.' }, 500);
  }
}
