/* Aviso no celular do dono, pelo navegador. Vai vazio: o aparelho recebe o toque e busca o texto aqui, já logado. */
import { leAjuste, gravaAjuste } from './base.js';
const b64u = b => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''), te = new TextEncoder();
/* a chave nasce no primeiro uso e fica só no banco */
export async function chaves(db) {
  let c = await leAjuste(db, 'vapid'); if (c) return c; const k = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
  c = { pub: b64u(await crypto.subtle.exportKey('raw', k.publicKey)), jwk: await crypto.subtle.exportKey('jwk', k.privateKey) }; await db.prepare("INSERT OR IGNORE INTO ajustes (k,v) VALUES ('vapid',?)").bind(JSON.stringify(c)).run(); return leAjuste(db, 'vapid');
}
export async function bilhete(c, endereco, contato, agora = Date.now()) {
  const k = await crypto.subtle.importKey('jwk', { ...c.jwk, key_ops: ['sign'], ext: true }, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']), p = o => b64u(te.encode(JSON.stringify(o))), m = p({ typ: 'JWT', alg: 'ES256' }) + '.' + p({ aud: new URL(endereco).origin, exp: Math.floor(agora / 1e3) + 43200, sub: contato });
  return m + '.' + b64u(await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, k, te.encode(m)));
}
/* só os serviços de aviso conhecidos dos navegadores */
export const enderecoOk = u => { try { const q = new URL(u); return q.protocol === 'https:' && u.length < 900 && /(^|\.)(googleapis\.com|mozilla\.com|mozaws\.net|windows\.com|apple\.com)$/.test(q.hostname); } catch { return false; } };
/* guarda o recado e toca os aparelhos do dono. Nunca atrapalha quem está usando o app */
export function avisa(x, titulo, texto, link = '') {
  x.depois((async () => {
    await gravaAjuste(x.db, 'recado', { titulo, texto, link, quando: Date.now() }).run(); const { results } = await x.db.prepare('SELECT endereco FROM avisos LIMIT 10').all(); if (!results.length) return; const c = await chaves(x.db);
    await Promise.all(results.map(async ({ endereco }) => { try { const r = await fetch(endereco, { method: 'POST', headers: { authorization: `vapid t=${await bilhete(c, endereco, x.url.origin)}, k=${c.pub}`, ttl: '86400', urgency: 'high', 'content-length': '0' } }); if (r.status === 404 || r.status === 410) await x.db.prepare('DELETE FROM avisos WHERE endereco=?').bind(endereco).run(); } catch {} }));
  })().catch(e => console.error('aviso', e.stack || e)));
}
