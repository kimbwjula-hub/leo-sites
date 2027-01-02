import { hoje } from './datas.js';
export { hoje };
export class Erro extends Error { constructor(msg, status = 400, mais) { super(msg); this.status = status; this.mais = mais; } }
export const json = (o, status = 200, h = {}) => new Response(JSON.stringify(o), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff', ...h } });
const te = new TextEncoder();
export const hex = b => [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');
const deHex = s => new Uint8Array(s.match(/../g).map(x => parseInt(x, 16)));
export const sorteia = (n = 16) => hex(crypto.getRandomValues(new Uint8Array(n)));
export const sha = async s => hex(await crypto.subtle.digest('SHA-256', te.encode(s)));
export function igual(a, b) { if (typeof a !== 'string' || typeof b !== 'string' || a.length !== b.length) return false; let d = 0; for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i); return d === 0; }
export async function hashSenha(senha, sal) { const k = await crypto.subtle.importKey('raw', te.encode(senha), 'PBKDF2', false, ['deriveBits']); return hex(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: deHex(sal), iterations: 100000 }, k, 256)); }
/* conta tentativas por chave. Nunca usar uma chave geral: uma pessoa errando não pode trancar as outras */
export async function limite(db, k, max, seg, msg = 'Muitas tentativas. Espere alguns minutos e tente de novo.') {
  const t = Date.now(), r = await db.prepare('INSERT INTO tentativas (k,n,expira) VALUES (?1,1,?2) ON CONFLICT(k) DO UPDATE SET n=CASE WHEN expira<?3 THEN 1 ELSE n+1 END, expira=CASE WHEN expira<?3 THEN ?2 ELSE expira END RETURNING n').bind(k, t + seg * 1e3, t).first();
  if (r.n > max) throw new Erro(msg, 429);
}
/* acertou a senha: esquece os erros, para não trancar quem entra e sai várias vezes */
export const perdoa = (db, k) => db.prepare('DELETE FROM tentativas WHERE k=?').bind(k).run();
/* anota o que o cliente fez, sem atrasar a resposta. min: não repete a mesma coisa dentro desses minutos */
export function ev(x, cliente, tipo, modelo = '', nome = '', min = 0) {
  const u = x.req.headers.get('user-agent') || '', ap = /iPhone|iPad/.test(u) ? 'iPhone' : /Android/.test(u) ? 'Android' : 'Computador', a = Date.now();
  x.depois(x.db.prepare('INSERT INTO eventos (cliente,tipo,modelo,nome,ap,criado) SELECT ?1,?2,?3,?4,?5,?6 WHERE NOT EXISTS (SELECT 1 FROM eventos WHERE cliente=?1 AND criado>?7 AND tipo=?2 AND modelo=?3)').bind(cliente, tipo, modelo, nome, ap, a, a - min * 6e4 + (min ? 0 : 1)).run().catch(e => console.error('evento', e.message)));
}
export const limpo = (s, n) => String(s ?? '').replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, n);
export const texto = (s, n) => String(s ?? '').replace(/\r\n?/g, '\n').replace(/[\u0000-\u0009\u000b-\u001f]/g, '').trim().slice(0, n);
export const bytes = d => Uint8Array.from(atob(d), c => c.charCodeAt(0));
export function imagem(d, max, msg = 'Essa imagem não serviu. Tente outra.') { d = String(d || ''); const m = d.length <= max && d.match(/^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/]+=*)$/); if (!m) throw new Erro(msg); return { mime: m[1], dado: m[2] }; }
export const inteiro = (v, a, b, msg) => { const n = Number(v); if (v === '' || v == null || !Number.isInteger(n) || n < a || n > b) throw new Erro(msg); return n; };
export const dinheiro = (v, msg = 'Confira o valor.') => { const n = Math.round(Number(v) * 100) / 100; if (v === '' || v == null || !(n >= 0 && n <= 100000)) throw new Erro(msg); return n; };
export const zapOk = (v, falta) => { const n = String(v ?? '').replace(/\D/g, '').replace(/^55(?=\d{10,11}$)/, ''); if (!n && !falta) return ''; if (!/^[1-9]\d{9,10}$/.test(n)) throw new Erro('Escreva o WhatsApp com o DDD. Exemplo: (77) 90000-0000'); return n; };
export const senhaOk = (s, n = 8) => { s = String(s ?? ''); if (s.length < n || s.length > 200) throw new Erro(`A senha precisa ter ${n} letras ou números, no mínimo.`); return s; };

/* ---------- cookies e sessões ---------- */
export const PAINEL = '__Host-videos', APP = '__Host-nv', DIA = 864e5;
export const cookie = (n, v, seg) => `${n}=${v}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${seg}`;
const leCookie = (req, n) => (req.headers.get('cookie') || '').match(new RegExp('(?:^|; )' + n + '=([0-9a-f]{64})'))?.[1];
/* painel: 30 dias sem usar. Renova sozinho enquanto a pessoa usa */
export async function abrePainel(x) { const t = sorteia(32); await x.db.batch([x.db.prepare('DELETE FROM sessoes WHERE expira<?').bind(Date.now()), x.db.prepare('INSERT INTO sessoes (hash,expira) VALUES (?,?)').bind(await sha(t), Date.now() + 30 * DIA)]); return cookie(PAINEL, t, 400 * 86400); }
export async function doPainel(req, db) {
  const t = leCookie(req, PAINEL), h = t && await sha(t), s = h && await db.prepare('SELECT expira FROM sessoes WHERE hash=? AND expira>?').bind(h, Date.now()).first(); if (!s) return null;
  if (s.expira < Date.now() + 29 * DIA) await db.prepare('UPDATE sessoes SET expira=? WHERE hash=?').bind(Date.now() + 30 * DIA, h).run(); return h;
}
/* app: 60 dias sem usar, até 5 aparelhos. papel 2 é o dono só olhando, por 30 minutos */
export async function abreApp(x, cliente, papel = 0) {
  const t = sorteia(32), a = Date.now(), d = papel === 2 ? 18e5 : 60 * DIA;
  await x.db.batch([x.db.prepare('DELETE FROM acessos WHERE expira<?').bind(a), x.db.prepare('INSERT INTO acessos (hash,cliente,papel,expira,criado) VALUES (?,?,?,?,?)').bind(await sha(t), cliente, papel, a + d, a), x.db.prepare('DELETE FROM acessos WHERE cliente=?1 AND papel=0 AND hash NOT IN (SELECT hash FROM acessos WHERE cliente=?1 AND papel=0 ORDER BY criado DESC LIMIT 5)').bind(cliente)]);
  await anota(x, cliente, papel === 2 ? 'dono olhou a conta' : 'entrou'); return cookie(APP, t, papel === 2 ? 1800 : 400 * 86400);
}
export async function doApp(req, db) {
  const t = leCookie(req, APP), h = t && await sha(t), s = h && await db.prepare('SELECT cliente,papel,expira FROM acessos WHERE hash=? AND expira>?').bind(h, Date.now()).first(); if (!s) return null;
  if (!s.papel && s.expira < Date.now() + 59 * DIA) await db.prepare('UPDATE acessos SET expira=? WHERE hash=?').bind(Date.now() + 60 * DIA, h).run(); return { hash: h, cliente: s.cliente, papel: s.papel };
}
/* registro de acesso e de ações importantes, guardado por 6 meses */
export const anota = (x, cliente, o) => x.db.batch([x.db.prepare('INSERT INTO historico (cliente,o,ip,criado) VALUES (?,?,?,?)').bind(cliente || null, o, x.ipr || '', Date.now()), x.db.prepare('DELETE FROM historico WHERE criado<?').bind(Date.now() - 183 * DIA)]);

/* ---------- ajustes ---------- */
export const PADRAO = { cadastro: true, liberar: 'eu', dias: 7, gratis: 1, tolerancia: 5, ajuda: '7798080031', dono: {} };
export const leAjuste = async (db, k) => JSON.parse((await db.prepare('SELECT v FROM ajustes WHERE k=?').bind(k).first())?.v ?? 'null');
export const gravaAjuste = (db, k, v) => db.prepare('INSERT INTO ajustes (k,v) VALUES (?1,?2) ON CONFLICT(k) DO UPDATE SET v=?2').bind(k, JSON.stringify(v));
/* aparência da logo na capa e nos vídeos. Um cliente pode ter a dele */
export const estiloOk = e => { const d = (k, l) => l.includes(e?.[k]) ? e[k] : l[0], n = (k, a, b, p) => { const v = Math.round(Number(e?.[k] ?? p)); return v >= a && v <= b ? v : p; }; return { modo: d('modo', ['contorno', 'logo', 'placa']), cor: d('cor', ['auto', 'claro', 'escuro', 'marca']), grosso: n('grosso', 0, 100, 40), brilho: n('brilho', 0, 100, 30), sombra: n('sombra', 0, 100, 50), tam: n('tam', 60, 130, 100), letra: d('letra', ['auto', 'original', 'branca']), fundo: e?.fundo === 0 ? 0 : 1 }; };
export const estiloDe = async (db, id) => { const r = (await db.prepare("SELECT k,v FROM ajustes WHERE k IN ('logo',?)").bind('logo-' + id).all()).results, a = r.find(q => q.k !== 'logo') || r[0]; return estiloOk(a && JSON.parse(a.v)); };
export const config = async db => ({ ...PADRAO, ...await leAjuste(db, 'config') });
