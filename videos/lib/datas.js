/* Contas de data, iguais no servidor e nas telas. Datas são texto AAAA-MM-DD, no horário de Brasília. */
export const hoje = (t = Date.now()) => new Date(t - 108e5).toISOString().slice(0, 10);
export const dataOk = d => /^\d{4}-\d\d-\d\d$/.test(d || '') && new Date(d + 'T00:00:00Z').toJSON()?.slice(0, 10) === d;
const iso = t => new Date(t).toISOString().slice(0, 10), utc = d => Date.parse(d + 'T00:00:00Z');
export const soma = (d, n) => iso(utc(d) + n * 864e5), dias = (a, b) => Math.round((utc(b) - utc(a)) / 864e5), instante = d => utc(d) + 108e5;
/* anda n meses e volta para o dia combinado: quem paga dia 31 cai no último dia do mês curto */
export function meses(d, n, dia = +d.slice(8)) { const [a, m] = d.split('-').map(Number), u = new Date(Date.UTC(a, m + n, 0)).getUTCDate(); return iso(Date.UTC(a, m - 1 + n, Math.min(dia, u))); }
/* o mês de uso em que a pessoa está. Quem pagou adiantado só vira no vencimento; quem atrasou continua no último mês pago */
export function janela(vence, dia, h) { let f = vence, i = meses(f, -1, dia); while (i > h) { f = i; i = meses(f, -1, dia); } return { ini: i, fim: f }; }

/* ---------- épocas do ano ---------- */
export function pascoa(a) { const b = a % 19, c = a / 100 | 0, d = a % 100, e = c / 4 | 0, f = c % 4, g = (c + 8) / 25 | 0, h = (19 * b + c - e - ((c - g + 1) / 3 | 0) + 15) % 30, i = d / 4 | 0, k = d % 4, l = (32 + 2 * f + 2 * i - h - k) % 7, m = (b + 11 * h + 22 * l) / 451 | 0, n = h + l - 7 * m + 114; return iso(Date.UTC(a, (n / 31 | 0) - 1, n % 31 + 1)); }
const nEsimo = (a, mes, sem, n) => { const p = new Date(Date.UTC(a, mes - 1, 1)).getUTCDay(); return iso(Date.UTC(a, mes - 1, 1 + (sem - p + 7) % 7 + 7 * (n - 1))); };
/* cada época diz de quando até quando aparece, para um ano. Carnaval, Páscoa, mães, pais e Black Friday mudam sozinhos */
export const EPOCAS = {
  'ano-novo': ['Ano Novo', a => [`${a - 1}-12-26`, `${a}-01-10`]], carnaval: ['Carnaval', a => [soma(pascoa(a), -68), soma(pascoa(a), -46)]], pascoa: ['Páscoa', a => [soma(pascoa(a), -14), pascoa(a)]],
  sol: ['Dia do Sol', a => [`${a}-04-26`, `${a}-05-03`]], maes: ['Dia das Mães', a => { const d = nEsimo(a, 5, 0, 2); return [soma(d, -12), d]; }], ambiente: ['Meio Ambiente', a => [`${a}-05-29`, `${a}-06-05`]], 'sao-joao': ['São João', a => [`${a}-06-01`, `${a}-06-30`]],
  pais: ['Dia dos Pais', a => { const d = nEsimo(a, 8, 0, 2); return [soma(d, -12), d]; }], cliente: ['Dia do Cliente', a => [`${a}-09-08`, `${a}-09-15`]], black: ['Black Friday', a => { const d = nEsimo(a, 11, 5, 4); return [`${a}-11-01`, soma(d, 3)]; }], natal: ['Natal', a => [`${a}-12-01`, `${a}-12-25`]], verao: ['Verão', a => [`${a - 1}-12-21`, `${a}-03-20`]]
};
/* aba: {epoca, de, ate}. Devolve nulo se ela vale o ano todo; senão a época que está valendo ou a próxima */
export function epoca(b, h) {
  if (!b.epoca) return null; const de = b.epoca === 'outra' ? a => { const i = `${a}-${b.de}`; return [b.de > b.ate ? `${a - 1}-${b.de}` : i, `${a}-${b.ate}`]; } : EPOCAS[b.epoca]?.[1]; if (!de) return null;
  const a = +h.slice(0, 4); for (const y of [a, a + 1, a + 2]) { const [i, f] = de(y); if (f >= h) return { de: i, ate: f, agora: i <= h }; } return null;
}
