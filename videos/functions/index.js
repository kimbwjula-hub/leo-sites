import { com, vai, adm, cli } from '../lib/paginas.js';
/* quem já está logado cai direto no lugar dele */
export async function onRequestGet(ctx) { const q = new URL(ctx.request.url).searchParams; if (!q.has('convite') && !q.has('ver')) { if (await adm(ctx)) return vai(ctx, '/painel'); if (!q.has('painel') && await cli(ctx)) return vai(ctx, '/app'); } return com(ctx, { 'cache-control': 'no-store' }); }
