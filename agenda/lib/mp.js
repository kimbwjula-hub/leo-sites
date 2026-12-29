import { Erro, sorteia, sha, b64u, cifra, decifra } from './base.js';

const api = env => env.MP_API || 'https://api.mercadopago.com';
const volta = env => env.BASE + '/api/mp/retorno';

/* ---------- conectar a conta do barbeiro (OAuth) ---------- */
export async function conectar(env, sessao) {
  if (!env.MP_APP_ID || !env.MP_CLIENT_SECRET) throw new Erro('O Mercado Pago ainda não foi configurado no servidor.', 503);
  const state = sorteia(32), ver = env.MP_PKCE === '1' ? sorteia(32) : null;
  await env.DB.batch([
    env.DB.prepare('DELETE FROM mp_state WHERE loja=$L AND expira<?').bind(Date.now()),
    env.DB.prepare('INSERT INTO mp_state (loja,hash,sessao,verificador,expira) VALUES ($L,?,?,?,?)').bind(await sha(state), sessao, ver, Date.now() + 6e5)]);
  const u = new URL(env.MP_AUTH || 'https://auth.mercadopago.com.br/authorization');
  u.search = new URLSearchParams({ client_id: env.MP_APP_ID, response_type: 'code', platform_id: 'mp', state, redirect_uri: volta(env) });
  if (ver) { u.searchParams.set('code_challenge', b64u(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(ver)))); u.searchParams.set('code_challenge_method', 'S256'); }
  return u.toString();
}

async function token(env, corpo) {
  const r = await fetch(api(env) + '/oauth/token', { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded', accept: 'application/json' }, body: new URLSearchParams({ client_id: env.MP_APP_ID, client_secret: env.MP_CLIENT_SECRET, ...corpo }) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || !j.access_token) { console.error('oauth', r.status, j.error || j.message || ''); throw new Erro('O Mercado Pago não aceitou a conexão.', 502, r.status); }
  return j;
}

export async function retorno(env, sessao, q) {
  const st = q.get('state');
  if (!st) throw new Erro('state');
  const s = await env.DB.prepare('DELETE FROM mp_state WHERE loja=$L AND hash=? RETURNING sessao,verificador,expira').bind(await sha(st)).first();
  if (!s || s.expira < Date.now() || s.sessao !== sessao) throw new Erro('state');
  if (q.get('error') || !q.get('code')) throw new Erro('negado');
  const j = await token(env, { grant_type: 'authorization_code', code: q.get('code'), redirect_uri: volta(env), ...(s.verificador ? { code_verifier: s.verificador } : {}), ...(env.MP_TESTE === '1' ? { test_token: 'true' } : {}) });
  let nome = '';
  try { const u = await (await fetch(api(env) + '/users/me', { headers: { authorization: 'Bearer ' + j.access_token } })).json(); nome = u.email || u.nickname || ''; } catch {}
  await env.DB.prepare("INSERT OR REPLACE INTO mp_conta (loja,user_id,nome,public_key,access_enc,refresh_enc,escopo,expira,estado,renovando,criado) VALUES ($L,?,?,?,?,?,?,?,'ok',0,?)")
    .bind(String(j.user_id), nome, j.public_key || '', await cifra(env, j.access_token), j.refresh_token ? await cifra(env, j.refresh_token) : null, j.scope || '', Date.now() + j.expires_in * 1e3, Date.now()).run();
}

export const conta = env => env.DB.prepare('SELECT * FROM mp_conta WHERE loja=$L').first();

/* Renova sozinho quando falta menos de 30 dias. Só uma renovação por vez, porque a chave de renovação muda a cada uso. */
async function acesso(env, forca) {
  let c = await conta(env);
  if (!c || c.estado !== 'ok') throw new Erro('O pagamento está fora do ar. Chame a barbearia no WhatsApp.', 503, 'sem_conta');
  if ((forca || c.expira - Date.now() < 30 * 864e5) && c.refresh_enc) {
    const t = Date.now(), v = await env.DB.prepare('UPDATE mp_conta SET renovando=? WHERE loja=$L AND renovando<? AND access_enc=?').bind(t, t - 6e4, c.access_enc).run();
    if (v.meta.changes) try {
      const j = await token(env, { grant_type: 'refresh_token', refresh_token: await decifra(env, c.refresh_enc) });
      await env.DB.prepare("UPDATE mp_conta SET access_enc=?,refresh_enc=?,expira=?,public_key=COALESCE(NULLIF(?,''),public_key),estado='ok',renovando=0 WHERE loja=$L AND access_enc=?")
        .bind(await cifra(env, j.access_token), j.refresh_token ? await cifra(env, j.refresh_token) : c.refresh_enc, t + j.expires_in * 1e3, j.public_key || '', c.access_enc).run();
      return j.access_token;
    } catch (e) {
      if (e.extra >= 400 && e.extra < 500 && (forca || c.expira < t)) await env.DB.prepare("UPDATE mp_conta SET estado='reconectar' WHERE loja=$L AND access_enc=?").bind(c.access_enc).run();
      if (forca || c.expira < t) throw new Erro('O pagamento está fora do ar. Chame a barbearia no WhatsApp.', 503, 'sem_conta');
    }
  }
  return decifra(env, c.access_enc);
}

export async function chama(env, metodo, caminho, corpo, idem) {
  for (let i = 0; ; i++) {
    const h = { authorization: 'Bearer ' + await acesso(env, i > 0), accept: 'application/json' };
    if (corpo) h['content-type'] = 'application/json';
    if (idem) h['x-idempotency-key'] = idem;
    const r = await fetch(api(env) + caminho, { method: metodo, headers: h, body: corpo && JSON.stringify(corpo), signal: AbortSignal.timeout(20000) });
    if (r.status === 401 && !i) continue;
    const j = await r.json().catch(() => ({}));
    if (!r.ok) { console.error('mp', metodo, caminho.replace(/\d{5,}/g, 'ID'), r.status, j.message || j.error || '', JSON.stringify(j.cause || '').slice(0, 300)); throw new Erro('O Mercado Pago não respondeu como esperado. Tente de novo.', 502, r.status); }
    return j;
  }
}
