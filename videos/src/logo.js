/* Aparência da logo na capa e nos vídeos. O dono escolhe no painel; vale para todos ou só para um cliente. */
import { borra, longe } from './conta.js';
const tela = (w, h) => Object.assign(document.createElement('canvas'), { width: Math.max(1, Math.round(w)), height: Math.max(1, Math.round(h)) }), lim = (v, a, b) => Math.min(b, Math.max(a, v)), ESCURO = [12, 16, 26];
/* modo: logo, contorno (segue o desenho) ou placa. fundo 1: tira o fundo que veio na imagem */
export const ESTILO = { modo: 'contorno', cor: 'auto', grosso: 40, brilho: 30, sombra: 50, tam: 100, letra: 'auto', fundo: 1 };
const li = v => (v /= 255) <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4;
/* tira o fundo da imagem e conta quanto da logo é escuro e quanto é branco */
export function limpaLogo(c, tira = 1, cheia = false) {
  let w = c.width, h = c.height, t = tela(w, h), x = t.getContext('2d', { willReadFrequently: true }); x.drawImage(c, 0, 0); let im = x.getImageData(0, 0, w, h); const d = im.data, n = w * h, men = i => Math.min(d[i * 4], d[i * 4 + 1], d[i * 4 + 2]), cinza = i => Math.max(d[i * 4], d[i * 4 + 1], d[i * 4 + 2]) - men(i) < 26;
  if (tira) {
    const be = []; let cheio = 0, claro = 0; for (let i = 0; i < n; i++) { const q = i % w, r = i / w | 0; if (d[i * 4 + 3] > 200) { cheio++; if (men(i) > 225 && cinza(i)) claro++; if (q < 3 || r < 3 || q >= w - 3 || r >= h - 3) be.push(i); } }
    const beira = be.filter(i => men(i) > 195 && cinza(i)), moldura = cheia && cheio > n * .7 && be.length > (w + h) * 3; let fora, B = [255, 255, 255];
    if (cheio > n * .7 && (beira.length > be.length * .6 && be.length > (w + h) * 2 || claro > cheio * .4)) { // branco: sai de tudo, até de dentro das letras
      const T = beira.length ? lim(men(beira.sort((a, b) => men(a) - men(b))[beira.length * .05 | 0]) - 6, 190, 238) : 232; fora = new Uint8Array(n); for (let i = 0; i < n; i++) fora[i] = d[i * 4 + 3] < 30 || men(i) >= T && cinza(i) ? 1 : 0;
    } else if (moldura) { // outra cor lisa, em imagem toda preenchida (selo recortado fica como é): sai só o que está em volta do desenho
      B = [0, 1, 2].map(k => be.map(i => d[i * 4 + k]).sort((a, b) => a - b)[be.length >> 1]); const dist = i => Math.hypot(d[i * 4] - B[0], d[i * 4 + 1] - B[1], d[i * 4 + 2] - B[2]);
      if (be.filter(i => dist(i) < 36).length > be.length * .85) { fora = new Uint8Array(n); const p = []; for (let i = 0; i < n; i++) { const q = i % w, r = i / w | 0; if (d[i * 4 + 3] < 200 || (!q || !r || q === w - 1 || r === h - 1) && dist(i) < 40) { fora[i] = 1; p.push(i); } } while (p.length) { const i = p.pop(), q = i % w, r = i / w | 0; for (const [a, b] of [[q - 1, r], [q + 1, r], [q, r - 1], [q, r + 1]]) { const j = b * w + a; if (a >= 0 && b >= 0 && a < w && b < h && !fora[j] && dist(j) < 40) { fora[j] = 1; p.push(j); } } } if (fora.reduce((a, v) => a + v, 0) > n * .97) fora = null; }
    }
    if (fora) { const o = d.slice(); for (let i = 0; i < n; i++) { if (fora[i]) { d[i * 4 + 3] = 0; continue; } const q = i % w, r = i / w | 0; let perto = false, f = i, me = -1; for (let v = Math.max(0, r - 2); v <= Math.min(h - 1, r + 2); v++) for (let u = Math.max(0, q - 2); u <= Math.min(w - 1, q + 2); u++) { const j = v * w + u; if (fora[j]) perto = true; else { const m = Math.hypot(o[j * 4] - B[0], o[j * 4 + 1] - B[1], o[j * 4 + 2] - B[2]); if (m > me) { me = m; f = j; } } } if (!perto) continue; let a = 0, b = 0; for (let k = 0; k < 3; k++) { const z = o[f * 4 + k] - B[k]; a += z * (o[i * 4 + k] - B[k]); b += z * z; } for (let k = 0; k < 3; k++) d[i * 4 + k] = o[f * 4 + k]; d[i * 4 + 3] = Math.round(lim(b ? a / b : 1, 0, 1) * o[i * 4 + 3]); } }
  }
  let a = w, b = h, e = -1, f = -1, tot = 0, esc = 0, bra = 0; for (let i = 0; i < n; i++) { if (d[i * 4 + 3] < 40) continue; const q = i % w, r = i / w | 0; if (q < a) a = q; if (q > e) e = q; if (r < b) b = r; if (r > f) f = r; if (d[i * 4 + 3] > 128) { tot++; if (.2126 * li(d[i * 4]) + .7152 * li(d[i * 4 + 1]) + .0722 * li(d[i * 4 + 2]) < .07) esc++; else if (men(i) > 200) bra++; } }
  if (e < 0) return { c, escura: false, solida: true }; x.putImageData(im, 0, 0); const s = tela(e - a + 1, f - b + 1); s.getContext('2d').drawImage(t, -a, -b); const solida = tot > s.width * s.height * .72;
  return { c: s, solida, escura: !solida && esc > tot * .08 && bra < tot * .06, branca: !solida && bra > tot * .5 };
}
/* letra preta ou azul bem escura vira branca; o resto das cores fica */
function clareia(c) { const t = tela(c.width, c.height), x = t.getContext('2d', { willReadFrequently: true }); x.drawImage(c, 0, 0); const im = x.getImageData(0, 0, t.width, t.height), d = im.data; for (let i = 0; i < d.length; i += 4) { if (!d[i + 3]) continue; const k = lim((.09 - (.2126 * li(d[i]) + .7152 * li(d[i + 1]) + .0722 * li(d[i + 2]))) / .035, 0, 1); for (let q = 0; q < 3; q++) d[i + q] += (255 - d[i + q]) * k; } x.putImageData(im, 0, 0); return t; }
function pinta(a, w, h, cor, f = 1) { const t = tela(w, h), x = t.getContext('2d'), im = x.createImageData(w, h); for (let i = 0; i < a.length; i++) { im.data[i * 4] = cor[0]; im.data[i * 4 + 1] = cor[1]; im.data[i * 4 + 2] = cor[2]; im.data[i * 4 + 3] = lim(a[i] * f, 0, 1) * 255; } x.putImageData(im, 0, 0); return t; }
/* onde: 'capa' (luz), 'video' (sobre a cena) ou 'fim' (tela escura). nucleo é o tamanho da logo sem o que vai em volta */
export function vesteLogo(lg, e, cores, onde) {
  const placa = e.modo === 'placa', fixo = { claro: [255, 255, 255], escuro: ESCURO, marca: cores.c1 }[e.cor === 'claro' && lg.branca ? 'escuro' : e.cor] || (lg.escura && e.letra !== 'branca' ? [255, 255, 255] : ESCURO), contorno = e.modo === 'contorno' && e.grosso > 0 && !(onde === 'fim' && e.cor === 'auto'), sobreEscuro = placa || (contorno ? li(fixo[0]) * .21 + li(fixo[1]) * .72 + li(fixo[2]) * .07 < .1 : onde === 'fim'), branca = e.letra === 'branca' ? !lg.solida : e.letra === 'auto' && lg.escura && sobreEscuro;
  const src = branca ? clareia(lg.c) : lg.c, k = Math.min(900 / src.width, 520 / src.height), lw = Math.round(src.width * k), lh = Math.round(src.height * k), base = Math.sqrt(lw * lh), r = contorno ? base * .06 * e.grosso / 100 : 0, bri = placa && onde === 'capa' ? 0 : e.brilho / 100, sb = base * .05, so = placa && onde === 'video', pad = so ? Math.round(Math.min(lw, lh) * .22 + 16) : Math.ceil(r + (bri ? sb * 3 : 0)) + 3, w = lw + 2 * pad, h = lh + 2 * pad, t = tela(w, h), x = t.getContext('2d', { willReadFrequently: true }); t.nucleo = { w: lw, h: lh };
  x.imageSmoothingQuality = 'high'; if (so) { x.fillStyle = 'rgba(12,16,26,.82)'; x.beginPath(); x.roundRect(0, 0, w, h, Math.min(w, h) * .24); x.fill(); }
  if (contorno || bri && !so) {
    x.drawImage(src, pad, pad, lw, lh); const d = x.getImageData(0, 0, w, h).data, m = new Uint8Array(w * h); let a = new Float32Array(w * h); for (let i = 0; i < m.length; i++) { a[i] = d[i * 4 + 3] / 255; m[i] = a[i] > .5 ? 1 : 0; } x.clearRect(0, 0, w, h); let borda;
    if (contorno) { const g = r * .7, D = longe(m, w, h, 1), m2 = new Uint8Array(w * h); for (let i = 0; i < D.length; i++) m2[i] = D[i] <= (r + g) ** 2 ? 1 : 0; const E = longe(m2, w, h, 0); a = new Float32Array(w * h); for (let i = 0; i < a.length; i++) a[i] = Math.max(lim(Math.sqrt(E[i]) - g + .5, 0, 1), lim(r + .5 - Math.sqrt(D[i]), 0, 1)); a = borra(a, w, h, .8); borda = pinta(a, w, h, fixo); }
    if (bri) x.drawImage(pinta(borra(a, w, h, sb), w, h, e.modo === 'logo' && onde !== 'fim' && !lg.escura ? ESCURO : cores.claro, 1.7 * bri), 0, 0); if (borda) x.drawImage(borda, 0, 0);
  }
  x.drawImage(src, pad, pad, lw, lh); return t;
}
/* a mesma logo no tamanho pedido, contando só o desenho dela */
export function caibaLogo(v, w, h, tam = 100) { const k = Math.min(w / v.nucleo.w, h / v.nucleo.h, 1000 / v.nucleo.w * 100 / tam) * tam / 100, c = tela(v.width * k, v.height * k), x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(v, 0, 0, c.width, c.height); c.pad = (c.height - v.nucleo.h * k) / 2; return c; }
