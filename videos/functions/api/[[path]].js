import { Erro, json, sha, doPainel, doApp } from '../../lib/base.js';
import { publico } from '../../lib/publico.js';
import { app, SO_OLHA, appArquivo } from '../../lib/app.js';
import { painel, pedacoModelo, parteVideo } from '../../lib/painel.js';
import { arquivo } from '../../lib/arquivos.js';
import { leModelo, entregaPedaco } from '../../lib/modelos.js';
/* /api/p: painel do dono. /api/a: app do cliente. O resto é a entrada. Cada grupo só abre com a sessão dele */
export async function onRequest(ctx) {
  const { request: req, env, params } = ctx, url = new URL(req.url), cam = [].concat(params.path || []), gr = cam[0] === 'p' || cam[0] === 'a' ? cam.shift() : '', rota = req.method + ' ' + cam.join('/');
  try {
    if (req.method !== 'GET' && req.method !== 'POST') throw new Erro('Não encontrado.', 404); if (req.method === 'POST' && req.headers.get('origin') !== url.origin) throw new Erro('Origem inválida.', 403);
    const ipr = req.headers.get('cf-connecting-ip') || '', x = { req, env, url, db: env.DB, b: {}, ipr, ip: (await sha('ip' + ipr)).slice(0, 24), depois: p => ctx.waitUntil(p) }; let rotas = publico;
    if (gr === 'p') { x.adm = await doPainel(req, env.DB); if (!x.adm) return json({ erro: 'Entre com a sua senha.', sair: 1 }, 401); rotas = painel; if (req.method === 'GET') { if (cam.length === 2 && (cam[0] === 'arquivo' || cam[0] === 'mini')) return await arquivo(x, cam[1], cam[0] === 'mini'); if (cam.length === 4 && cam[0] === 'm') return await entregaPedaco(x, await leModelo(x, cam[1]), cam[2], cam[3]); } if (rota === 'POST modelo-parte') return json(await pedacoModelo(x)); if (rota === 'POST video-parte') return json(await parteVideo(x)); }
    if (gr === 'a') { x.cli = await doApp(req, env.DB); if (!x.cli) return json({ erro: 'Entre na sua conta.', sair: 1 }, 401); rotas = app; if (req.method === 'GET' && cam.length > 1) { const r = await appArquivo(x, cam); if (r) return r; } if (x.cli.papel && !SO_OLHA.has(rota)) throw new Erro('Você está só olhando a conta do cliente. Para mudar, use o painel.', 403); }
    if (!Object.hasOwn(rotas, rota)) return json({ erro: 'Não encontrado.' }, 404); if (req.method === 'POST') { x.b = await req.json().catch(() => null); if (!x.b || typeof x.b !== 'object' || Array.isArray(x.b)) throw new Erro('Pedido inválido.'); }
    const r = await rotas[rota](x); return r instanceof Response ? r : json(r);
  } catch (e) { if (e instanceof Erro) return json({ erro: e.message, ...e.mais }, e.status); console.error(rota, e.stack || e); return json({ erro: 'Algo deu errado. Tente de novo.' }, 500); }
}
