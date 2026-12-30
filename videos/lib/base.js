export class Erro extends Error { constructor(msg, status = 400) { super(msg); this.status = status; } }
export const json = (o, status = 200, h = {}) => new Response(JSON.stringify(o), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...h } });
const te = new TextEncoder();
export const hex = b => [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');
const deHex = s => new Uint8Array(s.match(/../g).map(x => parseInt(x, 16)));
export const sorteia = (n = 16) => hex(crypto.getRandomValues(new Uint8Array(n)));
export const sha = async s => hex(await crypto.subtle.digest('SHA-256', te.encode(s)));
export function igual(a, b) { if (typeof a !== 'string' || typeof b !== 'string' || a.length !== b.length) return false; let d = 0; for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i); return d === 0; }
export async function hashSenha(senha, sal) { const k = await crypto.subtle.importKey('raw', te.encode(senha), 'PBKDF2', false, ['deriveBits']); return hex(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: deHex(sal), iterations: 100000 }, k, 256)); }
export const hoje = () => new Date(Date.now() - 108e5).toISOString().slice(0, 10); // Brasília
export async function limite(db, k, max, seg) {
  const t = Date.now(), r = await db.prepare('INSERT INTO tentativas (k,n,expira) VALUES (?1,1,?2) ON CONFLICT(k) DO UPDATE SET n=CASE WHEN expira<?3 THEN 1 ELSE n+1 END, expira=CASE WHEN expira<?3 THEN ?2 ELSE expira END RETURNING n').bind(k, t + seg * 1e3, t).first();
  if (r.n > max) throw new Erro('Muitas tentativas. Espere alguns minutos e tente de novo.', 429);
}
export const limpo = (s, n) => String(s ?? '').replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, n);
export const texto = (s, n) => String(s ?? '').replace(/\r\n?/g, '\n').replace(/[\u0000-\u0009\u000b-\u001f]/g, '').trim().slice(0, n);
export function imagem(d, max) { d = String(d || ''); const m = d.length <= max && d.match(/^data:(image\/(?:jpeg|png));base64,([A-Za-z0-9+/]+=*)$/); if (!m) throw new Erro('Essa imagem não serviu. Tente outra.'); return { mime: m[1], dado: m[2] }; }
