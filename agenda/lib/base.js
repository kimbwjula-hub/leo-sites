export class Erro extends Error { constructor(msg, status = 400, extra) { super(msg); this.status = status; this.extra = extra; } }
export const json = (o, status = 200, h = {}) => new Response(JSON.stringify(o), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...h } });
const te = new TextEncoder(), td = new TextDecoder();
export const hex = b => [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');
const deHex = s => new Uint8Array(s.match(/../g).map(x => parseInt(x, 16)));
export const sorteia = (n = 16) => hex(crypto.getRandomValues(new Uint8Array(n)));
export const sha = async s => hex(await crypto.subtle.digest('SHA-256', te.encode(s)));
export const b64u = b => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
export function igual(a, b) { if (typeof a !== 'string' || typeof b !== 'string' || a.length !== b.length) return false; let d = 0; for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i); return d === 0; }
export async function hmac(chave, msg) { const k = await crypto.subtle.importKey('raw', te.encode(chave), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']); return hex(await crypto.subtle.sign('HMAC', k, te.encode(msg))); }
export async function hashSenha(senha, sal) { const k = await crypto.subtle.importKey('raw', te.encode(senha), 'PBKDF2', false, ['deriveBits']); return hex(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: deHex(sal), iterations: 100000 }, k, 256)); }

// Os tokens do Mercado Pago ficam cifrados no banco. A chave nasce do segredo guardado no servidor.
async function chave(env) {
  const base = env.MP_TOKEN_ENCRYPTION_KEY || env.MP_CLIENT_SECRET;
  if (!base) throw new Erro('O Mercado Pago ainda não foi configurado no servidor.', 503);
  const k = await crypto.subtle.importKey('raw', te.encode(base), 'HKDF', false, ['deriveKey']);
  return crypto.subtle.deriveKey({ name: 'HKDF', hash: 'SHA-256', salt: te.encode('agenda'), info: te.encode('mp-tokens') }, k, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}
export async function cifra(env, t) { const iv = crypto.getRandomValues(new Uint8Array(12)); return hex(iv) + '.' + hex(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await chave(env), te.encode(t))); }
export async function decifra(env, t) { const [iv, c] = t.split('.'); return td.decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: deHex(iv) }, await chave(env), deHex(c))); }

// Relógio de Brasília (UTC-3, sem horário de verão)
export function relogio(t = Date.now()) { const d = new Date(t - 108e5); return { hoje: d.toISOString().slice(0, 10), min: d.getUTCHours() * 60 + d.getUTCMinutes() }; }
export const maisDias = (dia, n) => new Date(Date.parse(dia + 'T00:00:00Z') + n * 864e5).toISOString().slice(0, 10);
export const semana = dia => new Date(dia + 'T00:00:00Z').getUTCDay();

export async function limite(db, k, max, seg) {
  const t = Date.now();
  const r = await db.prepare('INSERT INTO tentativas (k,n,expira) VALUES (?1,1,?2) ON CONFLICT(k) DO UPDATE SET n=CASE WHEN expira<?3 THEN 1 ELSE n+1 END, expira=CASE WHEN expira<?3 THEN ?2 ELSE expira END RETURNING n').bind((db.L ?? 'g') + ':' + k, t + seg * 1e3, t).first();
  if (r.n > max) throw new Erro('Muitas tentativas. Espere alguns minutos e tente de novo.', 429);
}

/* Cada barbearia só enxerga o que é dela: toda consulta às tabelas de barbearia precisa trazer $L, que vira o número dela. Sem $L, a consulta é recusada. */
const DELAS = /\b(config|fotos|horarios|reservas|pagamentos|senha|sessoes|mp_conta|mp_state)\b/;
export function cerca(db, L) {
  if (!Number.isInteger(L) || L < 0) throw new Error('barbearia inválida');
  return { L, batch: l => db.batch(l), prepare(q) { if (DELAS.test(q) && !q.includes('$L')) throw new Error('consulta sem barbearia: ' + q); return db.prepare(q.replaceAll('$L', String(L))); } };
}
export const limpo = (s, n) => String(s ?? '').replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, n);
export function jpeg(d) { d = String(d || ''); if (!/^data:image\/jpeg;base64,[A-Za-z0-9+/]+=*$/.test(d) || d.length > 9e5) throw new Erro('Essa foto não serviu. Tente outra.'); return d.split(',')[1]; }
