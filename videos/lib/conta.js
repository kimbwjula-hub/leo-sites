/* Situação da conta: calculada sempre pela data, nunca gravada. Usada no servidor e nas telas. */
import { dias, soma, janela, instante } from './datas.js';
export const CONFERE = 3, EXTRA = 2; // dias que o "Já paguei" segura a conta, e quantos vídeos libera enquanto isso
/* c: cliente; t: dias de tolerância. Devolve {e: estado, usa: pode criar vídeo novo, refaz: pode baixar de novo, ate, restam dias} */
export function situacao(c, h, t = 5, agora = Date.now()) {
  const atraso = dias(c.vence, h), conf = c.pagou && agora - c.pagou < CONFERE * 864e5;
  if (!c.ativa) return { e: 'pausada', usa: false, refaz: true };
  if (c.teste) return conf ? { e: 'conferindo', usa: false, refaz: true, novo: true } : h <= c.teste ? { e: 'teste', usa: true, refaz: true, ate: c.teste, dias: dias(h, c.teste) } : { e: 'teste_fim', usa: false, refaz: false, ate: c.teste };
  if (c.sai) return atraso <= 0 ? { e: 'saindo', usa: true, refaz: true, ate: c.vence } : { e: 'encerrada', usa: false, refaz: atraso <= 90, ate: c.vence };
  if (!(c.preco > 0)) return { e: 'em_dia', usa: true, refaz: true, ate: c.vence, cortesia: true };
  if (atraso <= 0) return { e: 'em_dia', usa: true, refaz: true, ate: c.vence, dias: -atraso };
  if (conf) return { e: 'conferindo', usa: true, refaz: true, atraso };
  return atraso <= t ? { e: 'atrasada', usa: true, refaz: true, ate: soma(c.vence, t), atraso } : { e: 'bloqueada', usa: false, refaz: true, atraso };
}
/* de quando conta o limite deste mês */
export const inicioUso = (c, h) => c.teste ? 0 : instante(janela(c.vence, c.dia || +c.vence.slice(8), h).ini);
/* quantos vídeos prontos ainda dá para criar. usados = criados desde inicioUso; extras = criados desde o "Já paguei" */
export function restam(c, s, usados, extras = 0) { if (!s.usa) return 0; const r = Math.max(0, c.prontos - usados); return s.e === 'conferindo' ? Math.max(r, EXTRA - extras, 0) : r; }
/* nome usado para saber se é a mesma empresa: acento, maiúscula e espaço não contam */
export const chaveMarca = n => String(n).normalize('NFD').replace(/[^a-z0-9]/gi, '').toLowerCase().slice(0, 60);
