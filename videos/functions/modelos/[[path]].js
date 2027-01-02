import { com, nao, adm, cli } from '../../lib/paginas.js';
import { Erro } from '../../lib/base.js';
import { leModelo } from '../../lib/modelos.js';
import { podeBaixar } from '../../lib/app.js';
/* vídeo que está guardado junto do site: capa e prévia para quem entrou; o resto só com a autorização de uma criação */
export async function onRequest(ctx) {
  const [id, f, sobra] = [].concat(ctx.params.path || []), arq = { 'capa.jpg': 'capa', 'arte.webp': 'arte', 'arteg.webp': 'arteg', 'previa.mp4': 'previa', 'mapas.mp4': 'mapas', 'audio.m4a': 'audio' }[f] || (/^base\.\d$/.test(f || '') ? 'base' : ''); if (ctx.request.method !== 'GET' || sobra || !arq) return nao();
  try { if (await adm(ctx)) return com(ctx, { 'cache-control': 'private, max-age=86400' }); const c = await cli(ctx); if (!c) return nao('Entre na sua conta.', 401); const x = { db: ctx.env.DB, env: ctx.env, url: new URL(ctx.request.url), cli: c }; await podeBaixar(x, await leModelo(x, id), arq); return com(ctx, { 'cache-control': ['capa', 'previa', 'arte', 'arteg'].includes(arq) ? 'private, max-age=604800' : 'no-store' }); }
  catch (e) { if (e instanceof Erro) return nao(e.message, e.status); throw e; }
}
