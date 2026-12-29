import { Erro, json, sha, igual, hmac } from '../../lib/base.js';
import { atende, ambiente, quem } from '../../lib/barbearia.js';
import { admin } from '../../lib/admin.js';
import { serve } from '../../lib/estoque.js';
import { retorno } from '../../lib/mp.js';
import { confere } from '../../lib/reservas.js';

const loja = (env, id) => /^\d{1,9}$/.test(String(id ?? '')) ? env.DB.prepare('SELECT * FROM lojas WHERE id=?').bind(+id).first() : null;

/* O Mercado Pago volta sempre para o mesmo endereço; o código da ida diz de qual barbearia é. */
async function volta(x) {
  const st = x.url.searchParams.get('state'), s = st && await x.env.DB.prepare('SELECT loja FROM mp_state WHERE hash=?').bind(await sha(st)).first(), l = s && await loja(x.env, s.loja);
  if (!l) return Response.redirect(x.env.BASE + '/', 302);
  const env = ambiente(x.env, l), t = quem(x.req, l.id), h = t && await sha(t); let r = 'ok';
  try {
    if (!h || !await env.DB.prepare('SELECT 1 FROM sessoes WHERE loja=$L AND hash=? AND chefe=0 AND expira>?').bind(h, Date.now()).first()) throw new Erro('sessao');
    await retorno(env, h, x.url.searchParams);
  } catch (e) { r = e.message === 'negado' ? 'negado' : 'erro'; if (r === 'erro') console.error('retorno', e.message); }
  return Response.redirect(`${env.BASE}/${l.slug}/painel?mp=${r}`, 302);
}
/* Um só aviso para todas. O número da barbearia vem no endereço ou sai do pagamento; a prova é a leitura feita com a conta dela. */
async function aviso(x) {
  const s = x.env.MP_WEBHOOK_SECRET; if (!s) throw new Erro('Aviso não configurado.', 503);
  const h = x.req.headers, p = Object.fromEntries((h.get('x-signature') || '').split(',').map(v => v.split('=').map(y => y.trim())));
  const id = String(x.url.searchParams.get('data.id') || x.b?.data?.id || ''), rq = h.get('x-request-id');
  const man = (id ? `id:${id.toLowerCase()};` : '') + (rq ? `request-id:${rq};` : '') + `ts:${p.ts};`;
  if (!p.ts || !p.v1 || !igual(await hmac(s, man), p.v1)) throw new Erro('Assinatura inválida.', 401);
  const db = x.env.DB, dono = String(x.b.user_id ?? '');
  if (x.b.type === 'mp-connect' && x.b.action === 'application.deauthorized') { await db.prepare("UPDATE mp_conta SET estado='reconectar' WHERE user_id=?").bind(dono).run(); return json({}); }
  if (x.b.type === 'payment' && /^\d+$/.test(id)) {
    const q = x.url.searchParams.get('loja'), g = q ? null : await db.prepare('SELECT loja FROM pagamentos WHERE id=?').bind(id).first();
    const ids = q ? [q] : g ? [g.loja] : (await db.prepare('SELECT loja FROM mp_conta WHERE user_id=? LIMIT 5').bind(dono).all()).results.map(r => r.loja);
    for (const i of ids) { const l = await loja(x.env, i); if (l) try { await confere(ambiente(x.env, l), id); } catch (e) { if (e.extra !== 404) throw e; } } // com erro, o Mercado Pago avisa de novo
  }
  return json({});
}

export async function onRequest({ request: req, env, params, waitUntil }) {
  const url = new URL(req.url), cam = [].concat(params.path || []);
  try {
    if (req.method === 'GET' && cam[0] === 'foto') {
      const f = /^[0-9a-f]{32}$/.test(cam[1] || '') && await env.DB.prepare('SELECT dado FROM fotos WHERE id=?').bind(cam[1]).first();
      return f?.dado ? new Response(Uint8Array.from(atob(f.dado), c => c.charCodeAt(0)), { headers: { 'content-type': 'image/jpeg', 'cache-control': 'public, max-age=31536000, immutable', 'x-content-type-options': 'nosniff' } }) : json({ erro: 'Foto não encontrada.' }, 404);
    }
    if (req.method === 'GET' && cam[0] === 'estoque') return await serve(cam[1] || '', req, p => waitUntil(p));
    const x = { req, env, url, b: {}, ip: (await sha('ip' + (req.headers.get('cf-connecting-ip') || ''))).slice(0, 24), depois: p => waitUntil(Promise.resolve(p).catch(e => console.error('depois', e.message))) }, mp = cam.join('/');
    if (req.method === 'GET' && mp === 'mp/retorno') return await volta(x);
    if (req.method === 'POST') {
      if (mp !== 'mp/aviso' && req.headers.get('origin') !== url.origin) throw new Erro('Origem inválida.', 403);
      x.b = await req.json().catch(() => null); if (!x.b || typeof x.b !== 'object') throw new Erro('Pedido inválido.');
      if (mp === 'mp/aviso') return await aviso(x);
    }
    if (cam[0] === 'admin') return await admin(x, req.method + ' ' + cam.slice(1).join('/'));
    if (cam[0] !== 'l') return json({ erro: 'Não encontrado.' }, 404);
    const l = await env.DB.prepare('SELECT * FROM lojas WHERE slug=?').bind(cam[1] || '').first();
    if (!l) return json({ erro: 'Barbearia não encontrada.' }, 404);
    x.env = ambiente(env, l);
    return await atende(x, req.method + ' ' + cam.slice(2).join('/'));
  } catch (e) {
    if (e instanceof Erro) return json({ erro: e.message, cod: e.extra }, e.status);
    console.error(req.method, cam.join('/'), e.stack || e);
    return json({ erro: 'Algo deu errado. Tente de novo.' }, 500);
  }
}
