// Cores e nome de cada barbearia. Usado pelas telas e pelo servidor.
export const FUNDOS = [['Preto', '#0a0a0b'], ['Grafite', '#1a1b1f'], ['Azul', '#0a1526'], ['Verde', '#08190f'], ['Vinho', '#1d090f'], ['Marrom', '#1b120b']];
export const CORES = ['#dfb25a', '#e5484d', '#f2762e', '#2fb171', '#3b8df0', '#8b6cf0', '#e25c9c', '#e8e8ea'];
export const corOk = c => typeof c === 'string' && /^#[0-9a-f]{6}$/i.test(c);
const rgb = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16));
const lum = c => { const [r, g, b] = rgb(c).map(v => (v /= 255) <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4); return .2126 * r + .7152 * g + .0722 * b; };
export const contraste = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + .05) / (Math.min(x, y) + .05); };
export const mist = (a, b, p) => { const x = rgb(a), y = rgb(b); return '#' + x.map((v, i) => Math.round(v + (y[i] - v) * p).toString(16).padStart(2, '0')).join(''); };
/* mais claro sem perder a cor */
function clareia(c, q) {
  const [r, g, b] = rgb(c).map(v => v / 255), M = Math.max(r, g, b), m = Math.min(r, g, b), d = M - m; let l = (M + m) / 2; const s = d ? d / (1 - Math.abs(2 * l - 1)) : 0;
  const h = !d ? 0 : M === r ? ((g - b) / d + 6) % 6 : M === g ? (b - r) / d + 2 : (r - g) / d + 4; l = Math.min(1, l + q);
  const k = (1 - Math.abs(2 * l - 1)) * s, x = k * (1 - Math.abs(h % 2 - 1)), n = l - k / 2;
  return '#' + [[k, x, 0], [x, k, 0], [0, k, x], [0, x, k], [x, 0, k], [k, 0, x]][Math.floor(h) % 6].map(v => Math.max(0, Math.min(255, Math.round((v + n) * 255))).toString(16).padStart(2, '0')).join('');
}
/* Fundo que combina com o logo: se o logo já tem fundo escuro, usa o mais parecido; senão, azul com azul, verde com verde e preto no resto. */
export function combina(cor, canto) {
  const [r, g, b] = rgb(cor), M = Math.max(r, g, b), m = Math.min(r, g, b), perto = c => FUNDOS.map(f => [Math.hypot(...rgb(f[1]).map((v, i) => v - c[i])), f[1]]).sort((x, y) => x[0] - y[0])[0][1];
  if (canto && Math.max(...canto) < 90) { const T = Math.max(...canto), k = Math.min(1, 38 / (T || 1)); return T - Math.min(...canto) < 14 ? (T > 20 ? FUNDOS[1][1] : FUNDOS[0][1]) : perto(canto.map(v => v * k)); }
  if (M - m < 40) return FUNDOS[0][1];
  return b === M && r < b * .75 ? FUNDOS[2][1] : g === M && r < g * .8 ? FUNDOS[3][1] : FUNDOS[0][1];
}
/* A cor do logo é clareada até dar leitura no fundo escuro; o texto em cima dela fica preto ou branco, o que ler melhor. */
export function cores(cor, fundo) {
  let c = corOk(cor) ? cor.toLowerCase() : CORES[0]; const f = corOk(fundo) ? fundo : FUNDOS[0][1], w = '#ffffff';
  for (let i = 0; i < 60 && contraste(c, f) < 4.6; i++) c = clareia(c, .02);
  return { '--ou': c, '--so': contraste(c, w) >= 3.4 ? w : '#14110a', '--mc': c, '--bg': f, '--fu': f, '--c1': mist(f, w, .055), '--c2': mist(f, w, .125), '--c3': mist(f, w, .08), '--ln': mist(f, w, .27), '--se': mist(f, c, .14) };
}
export const estilo = (cor, fundo) => Object.entries(cores(cor, fundo)).map(([k, v]) => k + ':' + v).join(';');
/* "Barbearia do Zé" vira duas linhas: Barbearia / do Zé */
export const partes = nome => { const m = /^(barbearia|barber ?shop|barber|studio|salão)\s+(.{2,})$/i.exec(nome); return m ? [m[1], m[2]] : ['Barbearia', nome]; };
export const iniciais = nome => { const p = partes(nome)[1].split(/\s+/).filter(w => !/^(d[aeo]s?|e|o|a)$/i.test(w)); const s = (p.length > 1 ? p[0][0] + p[1][0] : (p[0] || nome).slice(0, 2)).toUpperCase(); return s.replace(/[^\p{L}\p{N}]/gu, '') || 'B'; };
export function marca(l) {
  if (l.logo) return l.logo;
  const c = cores(l.cor, l.fundo);
  return 'data:image/svg+xml,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 192 192"><rect width="192" height="192" fill="${c['--ou']}"/><text x="96" y="99" fill="${c['--so']}" font-family="Arial,sans-serif" font-weight="700" font-size="82" text-anchor="middle" dominant-baseline="middle">${iniciais(l.nome)}</text></svg>`);
}
export const zap = wa => 'https://wa.me/55' + wa;
export const fone = t => t.replace(/^(\d\d)(\d{4,5})(\d{4})$/, '($1) $2-$3');
export const mapa = l => l.end ? 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(l.end + ', ' + l.nome) : '';
/* endereço curto: tira acento, espaço e sinal */
export const PRESOS = ['api', 'admin', 'painel', 'img', 'app', 'www', 'agendar', 'agendamento', 'entrar', 'login', 'sair', 'ajuda', 'suporte', 'termos', 'privacidade', 'conta', 'index', 'favicon', 'robots', 'assets', 'static'];
export const curto = s => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/&/g, 'e').replace(/[^a-z0-9]/g, '').slice(0, 30);
export const curtoOk = s => /^[a-z0-9]{3,30}$/.test(s) && !PRESOS.includes(s);
