/* Capa do vídeo: a mesma conta do capa.py, feita no aparelho com as mesmas imagens prontas.
   O pacote da capa é uma imagem só, dividida em seis partes: fundo, frente, recorte da frente / cor 1, cor 2, céu.
   Só mudam a logo e as cores de cada empresa. */
const W = 1080, H = 1920, CX = 540, CY = 430, tela = (w, h) => Object.assign(document.createElement('canvas'), { width: Math.max(1, Math.round(w)), height: Math.max(1, Math.round(h)) });
/* desenho dos raios de luz, igual ao do gerar.py */
const RU = [301, 430, 465, 530, 753, 673, 750, 814, 674, 581, 591, 415, 238, 257, 214, 264, 306, 513, 513, 493, 333, 542, 335, 566, 617, 628, 469, 459, 387, 431, 481, 591, 778, 798, 823, 819, 632, 562, 499, 322, 400, 485, 528, 449, 474, 297, 433, 437, 472, 419, 490, 452, 514, 472, 729, 689, 470, 244, 201, 0, 167, 297, 491, 513, 662, 476, 430, 472, 660, 654, 804, 817, 727, 639, 657, 665, 818, 880, 1000, 795, 603, 454, 486, 418, 560, 796, 870, 625, 586, 671, 666, 498, 758, 772, 602, 492, 751, 721, 672, 774, 669, 625, 383, 489, 395, 419, 228, 492, 347, 391, 393, 494, 450, 458, 529, 588, 481, 478, 506, 484, 659, 835, 694, 774, 806, 589, 658, 627, 457, 393, 469, 234, 310, 379, 461, 466, 575, 475, 674, 509, 536, 610, 721, 537, 651, 691, 503, 425, 385, 202, 174, 427, 432, 654, 761, 846, 580, 594, 567, 721, 688, 861, 859, 900, 801, 806, 723, 907, 801, 841, 642, 647, 399, 321, 278, 322, 202, 300, 271, 140, 301].map(v => v / 1000);
const raio = (a, d) => { const p = ((a + d) % 1 + 1) % 1 * 180, i = p | 0; return RU[i] + (RU[i + 1] - RU[i]) * (p - i); };
function borra(a, w, h, s) { // desfoque suave
  const r = Math.ceil(s * 4), k = new Float32Array(2 * r + 1); let t = 0; for (let i = -r; i <= r; i++) t += k[i + r] = Math.exp(-i * i / (2 * s * s)); for (let i = 0; i < k.length; i++) k[i] /= t; const b = new Float32Array(w * h), c = new Float32Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0, o = y * w; x < w; x++) { let v = 0; for (let i = Math.max(-r, -x), f = Math.min(r, w - 1 - x); i <= f; i++) v += a[o + x + i] * k[i + r]; b[o + x] = v; }
  for (let y = 0; y < h; y++) for (let i = Math.max(-r, -y), f = Math.min(r, h - 1 - y); i <= f; i++) { const q = k[i + r], o = y * w, p = (y + i) * w; for (let x = 0; x < w; x++) c[o + x] += b[p + x] * q; } return c;
}
function longe(m, w, h, alvo) { // distância ao quadrado até o ponto mais perto em que m === alvo
  const I = 1e9, d = new Float64Array(w * h), n = Math.max(w, h), f = new Float64Array(n), v = new Int32Array(n), z = new Float64Array(n + 1); for (let i = 0; i < d.length; i++) d[i] = m[i] === alvo ? 0 : I;
  const linha = (o, p, l) => { for (let q = 0; q < l; q++) f[q] = d[o + q * p]; let k = 0; v[0] = 0; z[0] = -I; z[1] = I; for (let q = 1; q < l; q++) { let s; do { const r = v[k]; s = (f[q] + q * q - f[r] - r * r) / (2 * q - 2 * r); } while (s <= z[k] && --k > -1); k++; v[k] = q; z[k] = s; z[k + 1] = I; } k = 0; for (let q = 0; q < l; q++) { while (z[k + 1] < q) k++; const r = v[k]; d[o + q * p] = (q - r) * (q - r) + f[r]; } };
  for (let x = 0; x < w; x++) linha(x, w, h); for (let y = 0; y < h; y++) linha(y * w, 1, w); return d;
}
/* logo só de letras ganha uma placa escura arredondada, com um fio de luz em volta. Logo cheia fica como é */
function contorno(c) {
  const k = 480 / Math.max(c.width, c.height), p = 34, w = Math.trunc(c.width * k) + 2 * p, h = Math.trunc(c.height * k) + 2 * p, t = tela(w, h), x = t.getContext('2d', { willReadFrequently: true }); x.imageSmoothingQuality = 'high'; x.drawImage(c, p, p, w - 2 * p, h - 2 * p); let d = x.getImageData(0, 0, w, h).data, s = new Uint8Array(w * h), n = 0;
  for (let i = 0; i < s.length; i++) n += s[i] = d[i * 4 + 3] > 89 ? 1 : 0; const letras = n / ((w - 2 * p) * (h - 2 * p)) < .72;
  if (!letras) return { letras }; x.clearRect(0, 0, w, h); x.beginPath(); x.roundRect(6, 6, w - 12, h - 12, Math.min(w, h) * .24); x.fill(); d = x.getImageData(0, 0, w, h).data; for (let i = 0; i < s.length; i++) s[i] = d[i * 4 + 3] > 127 ? 1 : 0;
  /* anda pela beirada da placa, sempre no mesmo sentido */
  const DX = [1, 1, 0, -1, -1, -1, 0, 1], DY = [0, -1, -1, -1, 0, 1, 1, 1], em = (a, b) => a >= 0 && b >= 0 && a < w && b < h && s[b * w + a], C = [];
  const i0 = s.indexOf(1), a0 = i0 % w, b0 = i0 / w | 0; let a = a0, b = b0, de0 = 4; do { C.push(a, b); let j = 0; for (; j < 8 && !em(a + DX[(de0 + j) % 8], b + DY[(de0 + j) % 8]); j++); if (j === 8) break; const v = (de0 + j) % 8; a += DX[v]; b += DY[v]; de0 = (v + 5) % 8; } while ((a !== a0 || b !== b0) && C.length < 8e4);
  const de = longe(s, w, h, 0), fo = longe(s, w, h, 1), L = new Float32Array(w * h), N = C.length / 2, T = .3 * .42;
  for (let i = 0; i < L.length; i++) { const q = Math.abs(Math.sqrt(de[i]) - Math.sqrt(fo[i])); if (q >= 9) { continue; } const a = i % w, b = i / w | 0; let me = 1e9, o = 0; for (let j = 0; j < N; j += 2) { const u = C[2 * j] - a, v = C[2 * j + 1] - b, r = u * u + v * v; if (r < me) { me = r; o = j; } } o /= N; L[i] = Math.exp(-((q / 2.3) ** 2)) * (.5 + Math.exp(-((T - o + 1) % 1) / .13) + Math.exp(-((T + .5 - o + 1) % 1) / .13)) * .8; }
  return { w, h, k, L, s: Float32Array.from(s), letras };
}
/* logo para a capa, sem nenhum fundo branco: tira o branco de trás (e de dentro das letras) e, se a logo for escura, clareia só o que sumiria no vidro escuro */
export function logoDaCapa(c) {
  const w = c.width, h = c.height, t = tela(w, h), x = t.getContext('2d', { willReadFrequently: true }); x.drawImage(c, 0, 0); const im = x.getImageData(0, 0, w, h), d = im.data, n = w * h, men = i => Math.min(d[i * 4], d[i * 4 + 1], d[i * 4 + 2]), cinza = i => Math.max(d[i * 4], d[i * 4 + 1], d[i * 4 + 2]) - men(i) < 26, be = [];
  for (let i = 0; i < n; i++) { const q = i % w, r = i / w | 0; if ((q < 3 || r < 3 || q >= w - 3 || r >= h - 3) && d[i * 4 + 3] > 200) be.push(i); }
  let cheio = 0, claro = 0; for (let i = 0; i < n; i++) if (d[i * 4 + 3] > 200) { cheio++; if (men(i) > 225 && cinza(i)) claro++; }
  const beira = be.filter(i => men(i) > 195 && cinza(i)), temFundo = cheio > n * .7 && (beira.length > be.length * .6 && be.length > (w + h) * 2 || claro > cheio * .4);
  if (temFundo) {
    const T = beira.length ? Math.max(190, Math.min(238, men(beira.sort((a, b) => men(a) - men(b))[beira.length * .05 | 0]) - 6)) : 232, fora = new Uint8Array(n), o = d.slice(); for (let i = 0; i < n; i++) fora[i] = d[i * 4 + 3] < 30 || men(i) >= T && cinza(i) ? 1 : 0;
    for (let i = 0; i < n; i++) { if (fora[i]) { d[i * 4 + 3] = 0; continue; } const q = i % w, r = i / w | 0; let perto = false, f = i, me = men(i); for (let v = Math.max(0, r - 2); v <= Math.min(h - 1, r + 2); v++) for (let u = Math.max(0, q - 2); u <= Math.min(w - 1, q + 2); u++) { const j = v * w + u; if (fora[j]) perto = true; else { const m = Math.min(o[j * 4], o[j * 4 + 1], o[j * 4 + 2]); if (m < me) { me = m; f = j; } } } if (!perto) continue; let a = 0, b = 0; for (let k = 0; k < 3; k++) { const z = 255 - o[f * 4 + k]; a += z * (255 - o[i * 4 + k]); b += z * z; } for (let k = 0; k < 3; k++) d[i * 4 + k] = o[f * 4 + k]; d[i * 4 + 3] = Math.round(Math.min(1, b ? a / b : 1) * o[i * 4 + 3]); }
  }
  let tot = 0, esc = 0, bra = 0; const li = v => (v /= 255) <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4, brilho = i => .2126 * li(d[i * 4]) + .7152 * li(d[i * 4 + 1]) + .0722 * li(d[i * 4 + 2]); for (let i = 0; i < n; i++) if (d[i * 4 + 3] > 128) { tot++; if (brilho(i) < .07) esc++; else if (men(i) > 215) bra++; }
  if (tot < n * .72 && esc > tot * .08 && bra < tot * .06) for (let i = 0; i < n; i++) { if (!d[i * 4 + 3]) continue; const k = Math.min(1, Math.max(0, (.09 - brilho(i)) / .035)); for (let q = 0; q < 3; q++) d[i * 4 + q] += (255 - d[i * 4 + q]) * k; }
  x.putImageData(im, 0, 0); return t;
}
const le = (a, w, h, x, y) => { const i = Math.floor(x), j = Math.floor(y); if (i < -1 || j < -1 || i >= w || j >= h) return 0; const u = x - i, v = y - j, g = (p, q) => p < 0 || q < 0 || p >= w || q >= h ? 0 : a[q * w + p]; return (g(i, j) * (1 - u) + g(i + 1, j) * u) * (1 - v) + (g(i, j + 1) * (1 - u) + g(i + 1, j + 1) * u) * v; };
/* arte: o pacote já aberto. p: a marca preparada. Devolve a tela pronta, no tamanho do pacote */
export function desenhaArte(arte, p) {
  const w = Math.round(arte.width / 3), h = Math.round(arte.height / 2), S = w / W; if (Math.abs(h / w - H / W) > .01) throw new Error('pacote da capa com medida errada'); const lg = p.daCapa, ct = p.contorno ||= contorno(lg), e = Math.min(780 / lg.width, 290 / lg.height), cg = p.cg.map(v => v / 255), claro = cg.map(v => v * .45 + .55), rai = cg.map(v => v * .6 + .4);
  const t = tela(w, h), x = t.getContext('2d', { willReadFrequently: true }), parte = n => { x.drawImage(arte, n % 3 * w, (n / 3 | 0) * h, w, h, 0, 0, w, h); return x.getImageData(0, 0, w, h); }; const sai = parte(0), o = sai.data, ceu = parte(5).data, F = new Float32Array(w * h * 3), A = new Float32Array(w * h);
  for (let j = 0, i = 0; j < h; j++) for (let q = 0; q < w; q++, i++) { const X = (q + .5) / S - 1 - CX, Y = (j + .5) / S - 1 - CY, r = Math.hypot(X, Y), a = Math.atan2(Y, X) / 6.283185307 + 1, l = Math.exp(-((r / 520) ** 1.3)) * .75 + Math.exp(-((r / 230) ** 1.3)) * .35, b = (raio(a, .0455) * raio(a, .235)) ** 1.6 * 3.25 * Math.exp(-r / 620) * Math.min(1, r / 160) * (.12 + .88 * ceu[i * 4] / 255); for (let c = 0; c < 3; c++) F[i * 3 + c] = l * cg[c] + b * rai[c]; }
  /* só o pedaço em volta da logo */
  const lw = lg.width * e, lh = lg.height * e, x0 = Math.max(0, Math.floor((CX - lw / 2 - 130) * S)), x1 = Math.min(w, Math.ceil((CX + lw / 2 + 130) * S)), y0 = Math.max(0, Math.floor((CY - lh / 2 - 130) * S)), y1 = Math.min(h, Math.ceil((CY + lh / 2 + 130) * S)), bw = x1 - x0, bh = y1 - y0, n = bw * bh, G = new Float32Array(n), V = new Float32Array(n), fator = ct.k / e, ox = CX - ct.w / fator / 2, oy = CY - ct.h / fator / 2;
  if (ct.letras) for (let j = 0; j < bh; j++) for (let i = 0; i < bw; i++) { const X = ((x0 + i + .5) / S - .5 - ox) * fator, Y = ((y0 + j + .5) / S - .5 - oy) * fator; G[j * bw + i] = le(ct.L, ct.w, ct.h, X, Y); V[j * bw + i] = le(ct.s, ct.w, ct.h, X, Y); }
  const gb = ct.letras ? borra(G, bw, bh, 7 * S) : G, vi = ct.letras ? borra(V, bw, bh, 1.5 * S) : V, tl = tela(bw, bh), y = tl.getContext('2d', { willReadFrequently: true }); y.imageSmoothingQuality = 'high'; y.drawImage(lg, (CX - lw / 2) * S - x0, (CY - lh / 2) * S - y0, lw * S, lh * S);
  const T = y.getImageData(0, 0, bw, bh).data, so = new Float32Array(n), ds = Math.round(Math.max(2, Math.trunc(16 * e)) * S); for (let j = ds; j < bh; j++) for (let i = 0; i < bw; i++) so[j * bw + i] = T[((j - ds) * bw + i) * 4 + 3] / 255; const sb = borra(so, bw, bh, Math.max(5, 25.6 * e) * S);
  for (let j = 0; j < bh; j++) for (let i = 0; i < bw; i++) { const q = j * bw + i, g = (y0 + j) * w + x0 + i, m = vi[q] * .8, s = 1 - sb[q] * .45, al = T[q * 4 + 3] / 255; for (let c = 0; c < 3; c++) F[g * 3 + c] = ((F[g * 3 + c] * (1 - m) + m * (cg[c] * .05 + .015) + G[q] * 1.1 * claro[c] + gb[q] * 1.5 * cg[c]) * s) * (1 - al) + T[q * 4 + c] / 255 * al; A[g] = (m * s + 1 - s) * (1 - al) + al; }
  for (let i = 0; i < A.length; i++) for (let c = 0; c < 3; c++) o[i * 4 + c] = o[i * 4 + c] * (1 - A[i]) + Math.min(1, F[i * 3 + c]) * 255;
  /* por cima: frase, letras em 3D e as três imagens, com as cores da empresa */
  const fr = parte(1).data, re = parte(2).data, m1 = parte(3).data, m2 = parte(4).data, cs = p.cores; for (let i = 0, q = 0; i < A.length; i++, q += 4) { const al = 1 - re[q] / 255, a = m1[q], b = m2[q]; for (let c = 0; c < 3; c++) o[q + c] = o[q + c] * al + fr[q + c] + a * cs[c] + b * cs[3 + c]; }
  x.putImageData(sai, 0, 0); return t;
}
