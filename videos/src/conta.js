/* contas de imagem usadas na capa e na logo */
export function borra(a, w, h, s) { // desfoque suave
  const r = Math.ceil(s * 4), k = new Float32Array(2 * r + 1); let t = 0; for (let i = -r; i <= r; i++) t += k[i + r] = Math.exp(-i * i / (2 * s * s)); for (let i = 0; i < k.length; i++) k[i] /= t; const b = new Float32Array(w * h), c = new Float32Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0, o = y * w; x < w; x++) { let v = 0; for (let i = Math.max(-r, -x), f = Math.min(r, w - 1 - x); i <= f; i++) v += a[o + x + i] * k[i + r]; b[o + x] = v; }
  for (let y = 0; y < h; y++) for (let i = Math.max(-r, -y), f = Math.min(r, h - 1 - y); i <= f; i++) { const q = k[i + r], o = y * w, p = (y + i) * w; for (let x = 0; x < w; x++) c[o + x] += b[p + x] * q; } return c;
}
export function longe(m, w, h, alvo) { // distância ao quadrado até o ponto mais perto em que m === alvo
  const I = 1e9, d = new Float64Array(w * h), n = Math.max(w, h), f = new Float64Array(n), v = new Int32Array(n), z = new Float64Array(n + 1); for (let i = 0; i < d.length; i++) d[i] = m[i] === alvo ? 0 : I;
  const linha = (o, p, l) => { for (let q = 0; q < l; q++) f[q] = d[o + q * p]; let k = 0; v[0] = 0; z[0] = -I; z[1] = I; for (let q = 1; q < l; q++) { let s; do { const r = v[k]; s = (f[q] + q * q - f[r] - r * r) / (2 * q - 2 * r); } while (s <= z[k] && --k > -1); k++; v[k] = q; z[k] = s; z[k + 1] = I; } k = 0; for (let q = 0; q < l; q++) { while (z[k + 1] < q) k++; const r = v[k]; d[o + q * p] = (q - r) * (q - r) + f[r]; } };
  for (let x = 0; x < w; x++) linha(x, w, h); for (let y = 0; y < h; y++) linha(y * w, 1, w); return d;
}
