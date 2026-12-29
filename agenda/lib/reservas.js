import { Erro, relogio, maisDias, semana } from './base.js';
import { chama, conta } from './mp.js';
import { GRUPOS } from './catalogo.js';
import { feriado } from '../site/feriados.js';

export const RESERVA = 5 * 6e4, FOLGA = 6e4, DIAS = 62, DIAS_CLIENTE = 62;
const cheia = e => /UNIQUE|constraint/i.test(String(e?.message || e));
export const centavos = v => Math.round(v * 100) / 100;
/* Taxas do Mercado Pago para venda no site, em %. Cartão: na hora, em 14 dias, em 30 dias. */
export const TP = 0.99, TC = [4.98, 4.48, 3.99];
/* Com a taxa por conta do cliente, o total sobe o bastante para sobrar o preço cheio depois do desconto do Mercado Pago. */
export const comTaxa = (f, valor, forma) => f.taxa ? centavos(valor / (1 - (forma === 'pix' ? f.tp : f.tc) / 100)) : valor;

export async function cfg(db) {
  const { results } = await db.prepare('SELECT k,v FROM config WHERE loja=$L').all(), o = {};
  for (const r of results) o[r.k] = JSON.parse(r.v);
  return { H: o.H || [[], [], [], [], [], [], []], cat: o.cat || [], sec: o.sec || GRUPOS, feito: !!o.feito, capa: !!o.capa, formas: { pix: 1, cartao: 1, taxa: 1, tc: TC[0], ...o.formas, tp: TP }, AG: o.AG || [0, 0, 0, 0, 0, 0, 0], FE: o.FE || { on: false, h: [[540, 720]] } };
}
export const guarda = (db, k, v) => db.prepare('INSERT INTO config (loja,k,v) VALUES ($L,?1,?2) ON CONFLICT(loja,k) DO UPDATE SET v=?2').bind(k, JSON.stringify(v)).run();
export const pega = (db, id) => typeof id === 'string' && /^[0-9a-f]{32}$/.test(id) ? db.prepare('SELECT * FROM reservas WHERE loja=$L AND id=?').bind(id).first() : null;

/* Faixas de agendamento do dia: feriado tem regra própria; dia sem agendamento é por ordem de chegada. */
export const faixas = (k, dia) => feriado(dia) ? (k.FE.on ? k.FE.h : []) : k.AG[semana(dia)] ? k.H[semana(dia)] : [];
export const naFaixa = (k, dia, m) => faixas(k, dia).some(f => m >= f[0] && m < f[1] && (m - f[0]) % 30 === 0);

/* As meias horas que um atendimento toca: 45 minutos às 9h tocam 9h e 9h30. */
export const partes = (m, dur) => { const l = []; for (let c = m; c < m + dur; c += 30) l.push(c); return l; };
/* Trava dentro do próprio UPDATE: nenhum outro pago cruza este tempo. */
const LIVRE = (dia, m, dur) => `NOT EXISTS (SELECT 1 FROM reservas o WHERE o.loja=$L AND o.dia=${dia} AND o.id<>reservas.id AND o.status IN ('pago','atendido','faltou') AND o.m<${m}+${dur} AND o.m+o.dur>${m})`;
export const SEM_CHOQUE = LIVRE('reservas.dia', 'reservas.m', 'reservas.dur');

/* O horário existe, está aberto do começo ao fim do atendimento e ainda não passou? */
export async function valeHora(db, dia, m, dur, folga = 10, dias = DIAS_CLIENTE) {
  const r = relogio();
  if (typeof dia !== 'string' || !/^\d{4}-\d\d-\d\d$/.test(dia) || !Number.isInteger(m)) return false;
  if (dia < r.hoje || dia > maisDias(r.hoje, dias - 1) || (dia === r.hoje && m <= r.min + folga)) return false;
  const k = await cfg(db), { results } = await db.prepare('SELECT m,tipo FROM horarios WHERE loja=$L AND dia=?').bind(dia).all(), tem = (c, t) => results.some(x => x.m === c && x.tipo === t);
  return partes(m, dur).every(c => !tem(c, 'b') && (tem(c, 'e') || naFaixa(k, dia, c)));
}

export async function mudaHora(env, r, dia, m, folga) {
  if (!await valeHora(env.DB, dia, m, r.dur, folga, DIAS)) throw new Erro('Esse horário não está livre para o tempo do serviço. Escolha outro.', 409);
  let u; try { u = await env.DB.prepare(`UPDATE reservas SET dia=?1,m=?2 WHERE loja=$L AND id=?3 AND ${LIVRE('?1', '?2', 'reservas.dur')}`).bind(dia, m, r.id).run(); } catch (e) { if (!cheia(e)) throw e; }
  if (!u?.meta.changes) throw new Erro('Alguém acabou de marcar esse horário. Escolha outro.', 409);
  if (r.status === 'pago') await derruba(env, dia, m, r.id, r.dur);
}

/* O horário é de quem pagar primeiro. Enquanto ninguém paga, ele continua livre para todos. */
export const ocupada = async (db, dia, m, dur, menos) => !!await db.prepare("SELECT 1 FROM reservas WHERE loja=$L AND dia=?1 AND m<?2+?3 AND m+dur>?2 AND id<>?4 AND status IN ('pago','atendido','faltou')").bind(dia, m, dur, menos || '').first();
/* Alguém pagou ou o barbeiro bloqueou: quem ainda não pagou perde a vaga e o Pix é cancelado antes de ser pago. */
export async function derruba(env, dia, m, menos, dur = 30) {
  const { results } = await env.DB.prepare("UPDATE reservas SET status='perdeu' WHERE loja=$L AND dia=?1 AND m<?2+?4 AND m+dur>?2 AND id<>?3 AND status='espera' RETURNING id").bind(dia, m, menos || '', dur).all();
  for (const r of results) await cancelaPendentes(env, r.id).catch(() => {});
}

/* ---------- dinheiro ---------- */
export async function devolve(env, pid, valor) {
  const p = await env.DB.prepare('SELECT * FROM pagamentos WHERE loja=$L AND id=?').bind(String(pid)).first();
  if (!p) throw new Erro('Pagamento não encontrado.', 404);
  valor = centavos(Math.min(valor, p.valor - p.devolvido));
  if (valor <= 0) return p.devolvido;
  await chama(env, 'POST', `/v1/payments/${p.id}/refunds`, valor < p.valor ? { amount: valor } : {}, `dev-${p.id}-${Math.round((p.devolvido + valor) * 100)}`);
  const total = centavos(p.devolvido + valor);
  await env.DB.batch([
    env.DB.prepare('UPDATE pagamentos SET devolvido=MAX(devolvido,?) WHERE loja=$L AND id=?').bind(total, p.id),
    env.DB.prepare('UPDATE reservas SET devolvido=MAX(devolvido,MIN(valor,?)) WHERE loja=$L AND pago_id=?').bind(total, p.id)]);
  return total;
}

/* Fonte da verdade: o pagamento lido direto no Mercado Pago. Serve para o aviso automático e para a conferência. */
export async function confere(env, pid) {
  const p = await chama(env, 'GET', '/v1/payments/' + encodeURIComponent(pid));
  return registra(env, p);
}
export async function registra(env, p) {
  const db = env.DB, r = await pega(db, p.external_reference);
  if (!r) return null;
  const id = String(p.id), forma = p.payment_method_id === 'pix' ? 'Pix' : 'cartão', c = await conta(env);
  if (p.collector_id && c && String(p.collector_id) !== c.user_id) return null;
  const dev = centavos(p.transaction_amount_refunded || 0), tx = p.point_of_interaction?.transaction_data;
  await db.prepare('INSERT INTO pagamentos (loja,id,reserva,forma,status,valor,devolvido,qr,qr64,criado) VALUES ($L,?1,?2,?3,?4,?5,?6,?7,?8,?9) ON CONFLICT(id) DO UPDATE SET status=?4,devolvido=MAX(devolvido,?6) WHERE pagamentos.loja=$L')
    .bind(id, r.id, forma, p.status, p.transaction_amount, dev, tx?.qr_code || null, tx?.qr_code_base64 || null, Date.now()).run();
  if (r.pago_id === id) { if (Math.min(dev, r.valor) > r.devolvido || p.status === 'charged_back') await db.prepare('UPDATE reservas SET devolvido=? WHERE loja=$L AND id=?').bind(p.status === 'charged_back' ? r.valor : Math.min(dev, r.valor), r.id).run(); return pega(db, r.id); }
  if (p.status !== 'approved') return r;
  let ok = false;
  if (p.currency_id === 'BRL' && p.transaction_amount >= r.valor) try {
    ok = !!(await db.prepare(`UPDATE reservas SET status='pago',forma=?,pago_id=?,pago_em=? WHERE loja=$L AND id=? AND status IN ('espera','expirou') AND pago_id IS NULL AND ${SEM_CHOQUE}`).bind(forma, id, Date.now(), r.id).run()).meta.changes;
  } catch (e) { if (!cheia(e)) throw e; }
  if (ok) await derruba(env, r.dia, r.m, r.id, r.dur);
  else { // pagou duas vezes, ou outra pessoa pagou antes: devolve tudo
    const n = await pega(db, r.id);
    if (n.pago_id !== id) { await devolve(env, id, p.transaction_amount); if (['espera', 'expirou', 'perdeu'].includes(n.status) && !n.pago_id) await db.prepare("UPDATE reservas SET status='perdeu',devolvido=? WHERE loja=$L AND id=?").bind(p.transaction_amount, n.id).run(); }
  }
  return pega(db, r.id);
}

async function cancelaMp(env, pid) {
  try { await registra(env, await chama(env, 'PUT', '/v1/payments/' + pid, { status: 'cancelled' })); } catch { await confere(env, pid).catch(() => {}); }
}
export async function cancelaPendentes(env, rid, menos) {
  const { results } = await env.DB.prepare("SELECT id FROM pagamentos WHERE loja=$L AND reserva=? AND status IN ('pending','in_process') AND id<>?").bind(rid, menos || '').all();
  for (const p of results) await cancelaMp(env, p.id);
}

/* O Pix mostra 5 minutos; com 6, sai da agenda. Antes de soltar, confere no Mercado Pago se o dinheiro caiu. */
export async function limpa(env) {
  const db = env.DB, { results } = await db.prepare("SELECT id FROM reservas WHERE loja=$L AND status='espera' AND expira<? LIMIT 8").bind(Date.now() - FOLGA).all();
  for (const r of results) {
    const { results: ps } = await db.prepare("SELECT id FROM pagamentos WHERE loja=$L AND reserva=? AND status IN ('pending','in_process')").bind(r.id).all();
    for (const p of ps) await confere(env, p.id).catch(() => {});
    const u = await db.prepare("UPDATE reservas SET status='expirou' WHERE loja=$L AND id=? AND status='espera'").bind(r.id).run();
    if (u.meta.changes) for (const p of ps) await cancelaMp(env, p.id);
  }
}
