import { com, vai, cli } from '../lib/paginas.js';
export const onRequestGet = async ctx => await cli(ctx) ? com(ctx, { 'cache-control': 'no-store' }) : vai(ctx, '/');
