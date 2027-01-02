import { com, nao, adm, cli } from '../../lib/paginas.js';
/* código das telas: o do painel só para o dono, o do app só para quem entrou */
const DONO = new Set(['painel.js', 'painel.css', 'subir.js']), TODOS = new Set(['app.js', 'app.css', 'motor.js']);
export async function onRequest(ctx) { const m = ctx.request.method, f = [].concat(ctx.params.path || []).join('/'); if (m !== 'GET' && m !== 'HEAD' || !(DONO.has(f) || TODOS.has(f))) return nao(); if (!(await adm(ctx) || TODOS.has(f) && await cli(ctx))) return nao('Entre na sua conta.', 401); return com(ctx, { 'cache-control': 'private, no-cache' }); }
