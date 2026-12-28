import { Erro, json, sorteia, sha, igual, hmac, hashSenha, relogio, maisDias, limite } from '../../lib/base.js';
import { pedido, TODOS } from '../../lib/catalogo.js';
import { conectar, retorno, chama, conta } from '../../lib/mp.js';
import { RESERVA, DIAS, cfg, guarda, pega, valeHora, mudaHora, devolve, confere, registra, cancelaPendentes, limpa, tentaInserir, centavos } from '../../lib/reservas.js';

const COOKIE = '__Host-leao', ANO = 180 * 864e5;
const limpo = (s, n) => String(s ?? '').replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, n);
const publica = r => ({ id: r.id, dia: r.dia, m: r.m, n: r.nome, t: r.tel, it: JSON.parse(r.itens), v: r.valor, f: r.forma, s: r.status, exp: r.expira, cr: r.criado, dev: r.devolvido, mp: !!r.pago_id });

async function loja(env, quem) {
  const db = env.DB, c = relogio(), ate = maisDias(c.hoje, DIAS - 1);
  const [k, h, o, f, mp] = await Promise.all([cfg(db),
    db.prepare('SELECT dia,m,tipo FROM horarios WHERE dia BETWEEN ? AND ?').bind(c.hoje, ate).all(),
    db.prepare("SELECT id,dia,m FROM reservas WHERE dia BETWEEN ? AND ? AND status IN ('espera','pago','atendido','faltou')").bind(c.hoje, ate).all(),
    db.prepare('SELECT id,arq FROM fotos ORDER BY ordem').all(), conta(env)]);
  return { ...k, hoje: c.hoje, min: c.min, t: Date.now(), extra: h.results.filter(x => x.tipo === 'e').map(x => [x.dia, x.m]), bloq: h.results.filter(x => x.tipo === 'b').map(x => [x.dia, x.m]),
    ocup: quem ? undefined : o.results.map(x => [x.dia, x.m]), fotos: f.results.map(x => ({ id: x.id, src: x.arq ? `/img/${x.arq}.webp` : `/api/foto/${x.id}` })),
    paga: mp?.estado === 'ok', pk: env.MP_PUBLIC_KEY || mp?.public_key || '' };
}
async function painel(env) {
  const db = env.DB, l = await loja(env, 'b'), mp = await conta(env);
  const { results } = await db.prepare("SELECT * FROM reservas WHERE dia BETWEEN ? AND ? AND status IN ('espera','pago','atendido','faltou','expirou') ORDER BY dia,m").bind(l.hoje, maisDias(l.hoje, DIAS - 1)).all();
  return { ...l, B: results.map(publica), mp: mp ? { nome: mp.nome, estado: mp.estado } : null, mpPronto: !!(env.MP_APP_ID && env.MP_CLIENT_SECRET) };
}

/* ---------- cliente ---------- */
const publico = {
  'GET loja': async x => { x.depois(limpa(x.env)); return loja(x.env); },
  async 'POST reservar'(x) {
    const { car, dia, m, id } = x.b, nome = limpo(x.b.nome, 60), tel = String(x.b.tel ?? '').replace(/\D/g, ''), db = x.env.DB;
    if (nome.length < 2) throw new Erro('Escreva o seu nome.');
    if (!/^[1-9]\d9\d{8}$/.test(tel)) throw new Erro('Escreva o número com o DDD. Exemplo: (81) 90000-0000');
    if ((await conta(x.env))?.estado !== 'ok') throw new Erro('O pagamento está fora do ar. Chame a barbearia no WhatsApp.', 503);
    await limite(db, 'res-' + x.ip, 40, 3600);
    const k = await cfg(db), p = pedido(car, k.precos, k.off);
    if (!p) throw new Erro('Um dos serviços mudou. Escolha de novo.', 409);
    await limpa(x.env);
    if (!await valeHora(db, dia, m)) throw new Erro('Esse horário não está mais livre. Escolha outro.', 409);
    const velha = await pega(db, id);
    if (velha?.status === 'espera') {
      if (velha.dia === dia && velha.m === m && velha.valor === p.valor && velha.itens === JSON.stringify(p.itens) && velha.expira > Date.now() + 6e4) {
        await db.prepare('UPDATE reservas SET nome=?,tel=? WHERE id=?').bind(nome, tel, velha.id).run(); return publica(await pega(db, velha.id));
      }
      const u = await db.prepare("UPDATE reservas SET status='desistiu' WHERE id=? AND status='espera'").bind(velha.id).run();
      if (u.meta.changes) await cancelaPendentes(x.env, velha.id);
    }
    const ab = await db.prepare("SELECT COUNT(*) n FROM reservas WHERE status='espera' AND tel=?").bind(tel).first(), ai = await db.prepare("SELECT COUNT(*) n FROM reservas WHERE status='espera' AND ip=?").bind(x.ip).first();
    if (ab.n >= 2 || ai.n >= 8) throw new Erro('Você já tem horários esperando pagamento. Pague ou cancele um deles.', 429);
    const nid = sorteia(), t = Date.now();
    if (!await tentaInserir(db.prepare("INSERT INTO reservas (id,dia,m,nome,tel,itens,valor,status,criado,expira,ip) VALUES (?,?,?,?,?,?,?,'espera',?,?,?)").bind(nid, dia, m, nome, tel, JSON.stringify(p.itens), p.valor, t, t + RESERVA, x.ip))) throw new Erro('Alguém acabou de marcar esse horário. Escolha outro.', 409);
    return publica(await pega(db, nid));
  },
  async 'POST pix'(x) {
    const r = await aberta(x), db = x.env.DB, ja = await db.prepare("SELECT * FROM pagamentos WHERE reserva=? AND forma='Pix' AND status='pending' AND qr IS NOT NULL").bind(r.id).first();
    if (ja) return { qr: ja.qr, img: ja.qr64, exp: r.expira };
    // O Mercado Pago só aceita Pix com 30 minutos ou mais; a vaga é solta em 10 e o Pix é cancelado junto.
    const p = await chama(x.env, 'POST', '/v1/payments', { ...base(x, r), payment_method_id: 'pix', date_of_expiration: new Date(Date.now() + 31 * 6e4 - 108e5).toISOString().replace('Z', '-03:00') }, 'pix-' + r.id);
    await registra(x.env, p);
    const t = p.point_of_interaction?.transaction_data;
    if (!t?.qr_code) throw new Erro('O Pix não foi gerado. Tente de novo ou use o cartão.', 502);
    return { qr: t.qr_code, img: t.qr_code_base64, exp: r.expira };
  },
  async 'POST cartao'(x) {
    const r = await aberta(x), d = x.b;
    await limite(x.env.DB, 'car-' + x.ip, 12, 3600);
    if (!/^[\w-]{16,64}$/.test(d.token || '') || !/^[a-z_]{2,30}$/.test(d.payment_method_id || '')) throw new Erro('Confira os dados do cartão.');
    const doc = String(d.payer?.identification?.number || '').replace(/\D/g, ''), b = base(x, r);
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
  async 'POST trocar'(x) {
    const r = await pega(x.env.DB, x.b.id), c = relogio();
    if (r?.status !== 'pago' || r.dia < c.hoje || (r.dia === c.hoje && r.m <= c.min)) throw new Erro('Esse horário não pode mais ser trocado. Chame a barbearia no WhatsApp.', 409);
    await limite(x.env.DB, 'tr-' + r.id, 6, 86400);
    await limpa(x.env); await mudaHora(x.env, r, x.b.dia, x.b.m, 10);
    return publica(await pega(x.env.DB, r.id));
  },
  async 'POST soltar'(x) {
    const r = await pega(x.env.DB, x.b.id);
    if (r?.status !== 'espera') throw new Erro('Para cancelar um horário já pago, chame a barbearia no WhatsApp.', 409);
    const u = await x.env.DB.prepare("UPDATE reservas SET status='desistiu' WHERE id=? AND status='espera'").bind(r.id).run();
    if (u.meta.changes) await cancelaPendentes(x.env, r.id);
    return {};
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
  return json({ ok: 1 }, 200, { 'set-cookie': `${COOKIE}=${t}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${ANO / 1e3}` });
}
async function aberta(x) {
  const r = await pega(x.env.DB, x.b.id);
  if (r?.status === 'pago') throw new Erro('Este horário já está pago.', 409, 'pago');
  if (r?.status !== 'espera' || r.expira < Date.now()) throw new Erro('O tempo acabou. Escolha o horário de novo.', 410);
  return r;
}
const base = (x, r) => ({ transaction_amount: r.valor, description: 'Barbearia Leão Arte: ' + JSON.parse(r.itens).map(i => i.n).join(' + ').slice(0, 180), external_reference: r.id, notification_url: x.env.BASE + '/api/mp/aviso?source_news=webhooks', payer: { email: `cliente.${r.tel}@agencianitro.com.br`, first_name: r.nome.split(' ')[0] } });

/* ---------- barbeiro ---------- */
async function dele(x) { const r = await pega(x.env.DB, x.b.id); if (!r) throw new Erro('Horário não encontrado.', 404); return r; }
const troca = async (x, r, para, de) => { let u; try { u = await x.env.DB.prepare(`UPDATE reservas SET status=? WHERE id=? AND status IN (${de.map(() => '?').join()})`).bind(para, r.id, ...de).run(); } catch { throw new Erro('Outra pessoa já marcou esse horário.', 409); } if (!u.meta.changes) throw new Erro('Esse horário mudou. Olhe a lista de novo.', 409); };
const horaOk = x => { const { dia, m } = x.b, c = relogio(); if (!/^\d{4}-\d\d-\d\d$/.test(dia || '') || dia < c.hoje || dia > maisDias(c.hoje, DIAS - 1)) throw new Erro('Dia inválido.'); return dia; };
const minuto = m => Number.isInteger(m) && m >= 0 && m < 1440 && m % 30 === 0;
const privado = {
  'GET painel': async x => { await limpa(x.env); return painel(x.env); },
  async 'POST sair'(x) { await x.env.DB.prepare('DELETE FROM sessoes WHERE hash=?').bind(x.ses).run(); return json({}, 200, { 'set-cookie': `${COOKIE}=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0` }); },
  async 'POST atendido'(x) { const r = await dele(x); await troca(x, r, 'atendido', ['pago']); return painel(x.env); },
  async 'POST voltar'(x) { const r = await dele(x); if (r.devolvido) throw new Erro('O dinheiro já foi devolvido. Não dá para voltar.', 409); await troca(x, r, 'pago', ['atendido', 'faltou']); return painel(x.env); },
  async 'POST faltou'(x) {
    const r = await dele(x), c = relogio();
    if (r.dia > c.hoje || (r.dia === c.hoje && r.m > c.min)) throw new Erro('Ainda não deu a hora desse cliente.', 409);
    if (r.status !== 'faltou') await troca(x, r, 'faltou', ['pago']);
    let aviso = '';
    if (r.pago_id && !r.devolvido) try { await devolve(x.env, r.pago_id, centavos(r.valor / 2)); } catch { aviso = 'Marcado, mas a devolução não passou. Abra o cliente e tente de novo.'; }
    return { ...await painel(x.env), aviso };
  },
  async 'POST recebi'(x) { const r = await dele(x); await troca(x, r, 'pago', ['espera', 'expirou']); await x.env.DB.prepare("UPDATE reservas SET forma='direto' WHERE id=? AND pago_id IS NULL").bind(r.id).run(); x.depois(cancelaPendentes(x.env, r.id)); return painel(x.env); },
  async 'POST cancelar'(x) {
    const r = await dele(x);
    if (!['pago', 'espera'].includes(r.status)) throw new Erro('Esse horário mudou. Olhe a lista de novo.', 409);
    if (r.pago_id) await devolve(x.env, r.pago_id, r.valor).catch(() => { throw new Erro('A devolução não passou no Mercado Pago. O horário continua marcado.', 502); });
    await troca(x, r, 'cancelado', ['pago', 'espera']); await cancelaPendentes(x.env, r.id);
    return painel(x.env);
  },
  async 'POST mover'(x) { const r = await dele(x); if (!['pago', 'espera'].includes(r.status)) throw new Erro('Esse horário não pode ser mudado.', 409); await mudaHora(x.env, r, x.b.dia, x.b.m, -1); return painel(x.env); },
  async 'POST bloquear'(x) {
    const dia = horaOk(x), ms = [...new Set(x.b.ms)].filter(minuto).slice(0, 48), db = x.env.DB;
    if (ms.length) await db.batch(ms.map(m => x.b.on ? db.prepare("INSERT OR IGNORE INTO horarios VALUES (?,?,'b')").bind(dia, m) : db.prepare("DELETE FROM horarios WHERE dia=? AND m=? AND tipo='b'").bind(dia, m)));
    return painel(x.env);
  },
  async 'POST extra'(x) { const dia = horaOk(x), { m, on } = x.b, db = x.env.DB; if (!minuto(m)) throw new Erro('Hora inválida.'); await db.batch(on ? [db.prepare("INSERT OR IGNORE INTO horarios VALUES (?,?,'e')").bind(dia, m), db.prepare("DELETE FROM horarios WHERE dia=? AND m=? AND tipo='b'").bind(dia, m)] : [db.prepare("DELETE FROM horarios WHERE dia=? AND m=? AND tipo='e'").bind(dia, m)]); return painel(x.env); },
  async 'POST horas'(x) {
    const { d, h } = x.b, k = await cfg(x.env.DB);
    if (!(Number.isInteger(d) && d >= 0 && d < 7) || !Array.isArray(h) || h.length > 2 || !h.every((f, i) => Array.isArray(f) && f.length === 2 && f.every(minuto) && f[0] < f[1] && (!i || f[0] > h[i - 1][1]))) throw new Erro('Confira as horas.');
    k.H[d] = h; await guarda(x.env.DB, 'H', k.H); return painel(x.env);
  },
  async 'POST servico'(x) {
    const { id, p, on } = x.b, k = await cfg(x.env.DB); if (!TODOS.some(s => s.id === id)) throw new Erro('Serviço inválido.');
    if (p !== undefined) { if (!Number.isInteger(p) || p < 1 || p > 5000) throw new Erro('Preço inválido.'); k.precos[id] = p; await guarda(x.env.DB, 'precos', k.precos); }
    if (on !== undefined) { if (on) delete k.off[id]; else k.off[id] = 1; await guarda(x.env.DB, 'off', k.off); }
    return painel(x.env);
  },
  async 'POST foto'(x) {
    const db = x.env.DB, d = String(x.b.dado || '');
    if (!/^data:image\/jpeg;base64,[A-Za-z0-9+/]+=*$/.test(d) || d.length > 9e5) throw new Erro('Essa foto não serviu. Tente outra.');
    if ((await db.prepare('SELECT COUNT(*) n FROM fotos').first()).n >= 20) throw new Erro('Já tem 20 fotos. Remova uma antes.');
    await db.prepare('INSERT INTO fotos (id,ordem,dado) SELECT ?,COALESCE(MIN(ordem),1)-1,? FROM fotos').bind(sorteia(), d.split(',')[1]).run(); return painel(x.env);
  },
  async 'POST tirar-foto'(x) { await x.env.DB.prepare('DELETE FROM fotos WHERE id=? AND (SELECT COUNT(*) FROM fotos)>1').bind(String(x.b.id)).run(); return painel(x.env); },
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
      if (!h || !await env.DB.prepare('SELECT 1 FROM sessoes WHERE hash=? AND expira>?').bind(h, Date.now()).first()) return cam.startsWith('mp/') && req.method === 'GET' ? Response.redirect(env.BASE + '/painel/', 302) : json({ erro: 'Entre com a sua senha.', sair: 1 }, 401);
      x.ses = h;
    }
    const r = await (pub ? publico : privado)[rota](x);
    return r instanceof Response ? r : json(r);
  } catch (e) {
    if (e instanceof Erro) return json({ erro: e.message, cod: e.extra }, e.status);
    console.error(rota, e.stack || e);
    return json({ erro: 'Algo deu errado. Tente de novo.' }, 500);
  }
}
