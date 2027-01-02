import { com, vai, adm } from '../lib/paginas.js';
export const onRequestGet = async ctx => await adm(ctx) ? com(ctx, { 'cache-control': 'no-store' }) : vai(ctx, '/?painel');
