/* Motor dos vídeos. Junta, no aparelho da pessoa, o vídeo neutro com a marca dela:
   imagem = base + cor1 x mapa1 + cor2 x mapa2 + cor da fala x mapa3, com a logo e o contato por cima. */
import { desenhaArte } from './capa.js';
import { camada02, peca, poeSelo } from './conta02.js';
import { limpaLogo, vesteLogo, caibaLogo, ESTILO } from './logo.js';
export { ESTILO };
const W = 1080, H = 1920, FPS = 30;
const tela = (w, h) => Object.assign(document.createElement('canvas'), { width: Math.max(1, Math.round(w)), height: Math.max(1, Math.round(h)) });
const lim = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), ss = k => 1 - (1 - lim(k)) ** 3, larg = i => i.naturalWidth || i.width, alt = i => i.naturalHeight || i.height;
const espera = t => new Promise(r => setTimeout(r, t));
export class Aviso extends Error {}

/* ---------- cores ---------- */
export const hex = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16));
const deHex = a => '#' + a.map(v => Math.round(lim(v, 0, 255)).toString(16).padStart(2, '0')).join('');
const lum = c => c.map(v => (v /= 255) <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4).reduce((s, v, i) => s + v * [.2126, .7152, .0722][i], 0);
const contr = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + .05) / (Math.min(x, y) + .05); }, longe = (a, b) => Math.hypot(...a.map((v, i) => v - b[i]));
/* clareia ou escurece só o necessário para a cor ficar dentro da faixa de brilho */
function faixa(c, lo, hi) { const alvo = lum(c) < lo ? 255 : 0; for (let k = 0; k < 60; k++) { const d = c.map(v => v + (alvo - v) * k / 59), l = lum(d); if (l >= lo && l <= hi) return d; } return c; }
/* cores da logo, da mais forte para a mais fraca. Forte é a que chama mais a atenção: cor viva pesa mais que tamanho,
   e cor apagada, quase preta ou quase branca perde a vez. Azul escuro com laranja dá laranja na frente e azul no apoio */
export function coresDaLogo(img) {
  const n = 120, c = tela(n, n), x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(img, 0, 0, n, n); const d = x.getImageData(0, 0, n, n).data, P = [], li = v => (v /= 255) <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4;
  for (let i = 0; i < d.length; i += 4) {
    if (d[i + 3] < 200) continue; const p = [d[i], d[i + 1], d[i + 2]], [r, g, b] = p.map(li), l = Math.cbrt(.4122214708 * r + .5363325363 * g + .0514459929 * b), m = Math.cbrt(.2119034982 * r + .6806995451 * g + .1073969566 * b), s = Math.cbrt(.0883024619 * r + .2817188376 * g + .6299787005 * b);
    const L = .2104542553 * l + .793617785 * m - .0040720468 * s, A = 1.9779984951 * l - 2.428592205 * m + .4505937099 * s, B = .0259040371 * l + .7827717662 * m - .808675766 * s, C = Math.hypot(A, B); if (C > .045 && L > .16) P.push({ p, L, C, h: (Math.atan2(B, A) * 180 / Math.PI + 360) % 360 });
  }
  const G = [], tot = P.length, perto = (a, b) => Math.abs((a - b + 540) % 360 - 180); let R = P;
  while (G.length < 6 && R.length > Math.max(20, tot * .012)) { // junta por tom: degradê e sombra da mesma cor contam como uma só
    const t = new Float64Array(36); for (const q of R) t[q.h / 10 | 0] += q.C; let me = 0, k = 0; for (let i = 0; i < 36; i++) { const v = t[(i + 35) % 36] + t[i] + t[(i + 1) % 36]; if (v > me) { me = v; k = i; } } let sx = 0, sy = 0; for (const q of R) if (perto(q.h, k * 10 + 5) < 16) { sx += Math.cos(q.h * Math.PI / 180) * q.C; sy += Math.sin(q.h * Math.PI / 180) * q.C; }
    const h = (Math.atan2(sy, sx) * 180 / Math.PI + 360) % 360, g = R.filter(q => perto(q.h, h) < 17); R = R.filter(q => perto(q.h, h) >= 17); if (g.length < Math.max(12, tot * .012)) continue;
    /* claro e escuro do mesmo tom viram duas cores quando são bem diferentes */
    const md = g.reduce((a, q) => a + q.L, 0) / g.length, cl = g.filter(q => q.L >= md), es = g.filter(q => q.L < md), mL = l => l.reduce((a, q) => a + q.L, 0) / l.length; G.push(...Math.min(cl.length, es.length) > g.length * .15 && mL(cl) - mL(es) > .2 ? [cl, es] : [g]);
  }
  const r = []; for (const o of G.map(g => { let w = 0, L = 0, C = 0; const s = [0, 0, 0]; for (const q of g) { const k = q.C * q.C; w += k; L += q.L * k; C += q.C * k; q.p.forEach((v, j) => s[j] += v * k); } L /= w; C /= w; return { cor: s.map(v => v / w), f: Math.sqrt(g.length / tot) * C ** 1.3 * (L < .5 ? Math.max(.25, 1 - (.5 - L) * 2.6) : L > .77 && C < .14 ? .55 : L > .84 ? .8 : 1), C }; }).filter((o, i, l) => o.C > Math.max(...l.map(q => q.C)) * .4).sort((a, b) => b.f - a.f)) if (r.every(w => longe(w, o.cor) > 60) && r.length < 4) r.push(o.cor);
  return r.map(deHex);
}

/* ---------- letras ---------- */
let fontes; export const pegaFontes = () => fontes ||= Promise.all(['Archivo-Black', 'Archivo-Medio', 'Barlow-Forte', 'Barlow-Medio'].map(async n => { const f = new FontFace(n, `url(/img/${n}.ttf)`); document.fonts.add(await f.load()); })).catch(e => { fontes = null; throw e; });
const med = tela(1, 1).getContext('2d'), fonte = (n, t) => `${t}px Archivo-${n}`;
function quebra(s, w) { const l = ['']; for (const p of s.split(/\s+/)) { const j = (l.at(-1) + ' ' + p).trim(); if (!l.at(-1) || med.measureText(j).width <= w) l[l.length - 1] = j; else l.push(p); } return l; }
function bloco(s, n, tam, mn, w, max, cor) { let l; for (; ; tam -= 2) { med.font = fonte(n, tam); l = quebra(s, w); if (tam <= mn || l.length <= max && l.every(x => med.measureText(x).width <= w)) break; } const a = Math.round(tam * 1.14), c = tela(W, a * l.length + 20), x = c.getContext('2d'); x.font = fonte(n, tam); x.fillStyle = cor; x.textAlign = 'center'; x.textBaseline = 'middle'; l.forEach((t, i) => x.fillText(t, W / 2, 10 + a * (i + .5), W - 40)); return c; }
function botao(s, c1) {
  const cor = `rgb(${c1.map(Math.round)})`, tc = contr([255, 255, 255], c1) >= 2.6 ? '#fff' : '#10141c'; let t = 70; for (; ; t -= 2) { med.font = fonte('Black', t); if (t < 30 || med.measureText(s).width <= 640) break; } const c = tela(med.measureText(s).width + 210, 136), x = c.getContext('2d'), bola = (a, b, r) => { x.beginPath(); x.arc(a, b, r, 0, 7); x.fill(); };
  x.fillStyle = cor; x.beginPath(); x.roundRect(0, 0, c.width, 136, 68); x.fill(); x.fillStyle = tc; bola(82, 66, 34); x.beginPath(); x.moveTo(50, 108); x.lineTo(54, 74); x.lineTo(80, 97); x.fill(); x.fillStyle = cor; for (const k of [-15, 0, 15]) bola(82 + k, 66, 5); x.fillStyle = tc; x.font = fonte('Black', t); x.textBaseline = 'middle'; x.fillText(s, 140, 70); return c;
}
export const fone = s => { let n = String(s || '').replace(/\D/g, ''); if (/^55\d{10,11}$/.test(n)) n = n.slice(2); return /^\d{10,11}$/.test(n) ? `(${n.slice(0, 2)}) ${n.slice(2, -4)}-${n.slice(-4)}` : String(s || ''); };

/* ---------- logo de qualquer formato ---------- */
/* quem ainda não tem logo aparece com o nome escrito */
export async function logoDoNome(nome) {
  await pegaFontes(); const s = (nome || 'Sua empresa').trim(); let t = 150, l; for (; ; t -= 4) { med.font = fonte('Black', t); l = quebra(s, 820); if (t <= 60 || l.length <= 2 && l.every(x => med.measureText(x).width <= 820)) break; }
  const a = Math.round(t * 1.02), w = Math.min(880, Math.max(...l.map(x => med.measureText(x).width))), c = tela(w + 12, a * l.length + 24), x = c.getContext('2d'); x.font = fonte('Black', t); x.fillStyle = '#fff'; x.textAlign = 'center'; x.textBaseline = 'middle'; l.forEach((q, i) => x.fillText(q, c.width / 2, 12 + a * (i + .5), c.width - 8)); return c;
}
function aparaLogo(img) {
  const k = Math.min(1, 900 / Math.max(larg(img), alt(img))), c = tela(larg(img) * k, alt(img) * k), x = c.getContext('2d', { willReadFrequently: true }); x.imageSmoothingQuality = 'high'; x.drawImage(img, 0, 0, c.width, c.height);
  const { width: w, height: h } = c, d = x.getImageData(0, 0, w, h).data, P = (a, b) => { const i = (b * w + a) * 4; return [d[i], d[i + 1], d[i + 2], d[i + 3]]; }, cantos = [P(0, 0), P(w - 1, 0), P(0, h - 1), P(w - 1, h - 1)];
  const cheia = cantos.every(p => p[3] > 240), branca = cheia && cantos.every(p => Math.min(p[0], p[1], p[2]) > 235); let a = w, b = h, e = -1, f = -1;
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const q = (j * w + i) * 4; if (d[q + 3] > 12 && !(branca && Math.min(d[q], d[q + 1], d[q + 2]) > 235)) { if (i < a) a = i; if (i > e) e = i; if (j < b) b = j; if (j > f) f = j; } }
  if (e < 0) throw new Aviso('Essa logo está em branco. Escolha outra imagem.');
  const o = tela(e - a + 1, f - b + 1), y = o.getContext('2d'); if (cheia && !branca) { y.beginPath(); y.roundRect(0, 0, o.width, o.height, Math.min(o.width, o.height) * .12); y.clip(); } y.drawImage(c, -a, -b); return { c: o, branca, cheia };
}
function amostra(l) { const c = tela(96, Math.max(8, 96 * l.c.height / l.c.width)), x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(l.c, 0, 0, c.width, c.height); const d = x.getImageData(0, 0, c.width, c.height).data, r = []; for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 128) r.push([d[i], d[i + 1], d[i + 2]]); return r; }
function some(l, fundo) { if (l.branca) return true; if (l.cheia) return false; const p = l.p ||= amostra(l); return p.length > 0 && p.filter(c => contr(c, fundo) < 1.9 && longe(c, fundo) < 130).length / p.length > .22; }
/* a logo precisa de fundo escuro para aparecer na tela branca do app? */
export function logoClara(img) { try { const l = aparaLogo(img); return !l.cheia && some(l, [255, 255, 255]); } catch { return false; } }

/* ---------- marca: prepara uma vez, usa em todos os vídeos ---------- */
/* m: {img, nome, zap, insta, cidade, frase, cor1, cor2} */
export async function preparaMarca(m) {
  await pegaFontes(); const o1 = hex(m.cor1), c1 = faixa(o1, .085, .6), c3 = faixa(o1, .4, .85); let c2 = faixa(hex(m.cor2 || m.cor1), .05, .75); if (longe(c1, c2) < 70) c2 = lum(c1) < .3 ? faixa(c1, Math.min(.75, lum(c1) * 2.2), .85) : faixa(c1, .03, lum(c1) * .42);
  const est = { ...ESTILO, ...m.estilo }, cg = faixa(c1, .12, .6).map(Math.round), l = aparaLogo(m.img || await logoDoNome(m.nome)), lg = limpaLogo(l.c, est.fundo, l.cheia), veste = onde => vesteLogo(lg, est, { c1, claro: cg.map(v => v * .6 + 102) }, onde), noVideo = veste('video'), li = caibaLogo(veste('fim'), 780, 370, est.tam);
  const esc = tela(li.width, li.height), ex = esc.getContext('2d'); ex.drawImage(li, 0, 0); ex.globalCompositeOperation = 'source-atop'; ex.fillStyle = 'rgba(11,11,12,.9)'; ex.fillRect(0, 0, esc.width, esc.height); const bri = tela(li.width, li.height);
  const B = []; let y = li.height + 46 - Math.min(46, li.pad); const poe = (c, a) => { B.push({ c, y }); y += c.height + a; };
  if (m.img) poe(bloco(m.nome, 'Black', 88, 46, 920, 2, '#fff'), 14); if (m.frase) poe(bloco(m.frase, 'Medio', 50, 36, 880, 2, '#e2e7ee'), 44); if (m.zap) poe(botao(fone(m.zap), c1), 34); const ig = m.insta ? '@' + m.insta.replace(/^@|\/$/g, '').split('/').pop() : '', r = [ig, m.cidade].filter(Boolean).join('   •   '); if (r) poe(bloco(r, 'Medio', 44, 30, 920, 2, '#fff'), 0);
  return { noVideo, estilo: est, li, esc, bri, B, topo: Math.max(215, Math.round(790 - y / 2)), daCapa: veste('capa'), cg, cores: [c1, c2, c3].flat().map(v => v / 255), selo: m.selo, cru: { m, limpa: lg.c, c1: o1, c2: hex(m.cor2 || m.cor1) } };
}
/* junta a marca com um modelo e diz o que desenhar por cima em cada instante */
const dagua = (x, s) => { if (!s) return; x.save(); x.translate(W / 2, 1010); x.rotate(-.36); x.font = fonte('Black', 150); x.textAlign = 'center'; x.textBaseline = 'middle'; x.globalAlpha = .2; x.fillStyle = '#fff'; x.fillText(s, 0, 0); x.restore(); }, CONTAS = { faixa, contr, fone };
export function camada(p, mo) {
  if (mo.cena === '02') return camada02(p, CONTAS, x => dagua(x, p.selo));
  const { noVideo, estilo, li, esc, bri, B, cg } = p, mov = mo.mov?.length > 1 && mo.mov; let { topo } = p; const bx = bri.getContext('2d'), peq = (mov ? [] : mo.logo).map(g => ({ ...g, c: caibaLogo(noVideo, g.w, g.h, estilo.tam) })), ativa = t => !!p.selo || !!mov || t >= mo.final || peq.some(g => t >= g.t[0] && t <= g.t[1]);
  const miuda = (x, g, al, dy) => { x.save(); x.globalAlpha = al; x.shadowColor = 'rgba(0,0,0,.45)'; x.shadowBlur = 28; x.shadowOffsetY = 6; x.drawImage(g.c, g.cx - g.c.width / 2, g.cy - g.c.height / 2 + dy); x.restore(); };
  /* movimento que veio no ZIP: uma linha por ponto do caminho, [t, cx, cy, w, h, centrada, gira_z, gira_y, gira_x, opacidade] */
  const noPonto = T => { let a = 0, b = mov.length - 1; while (b - a > 1) { const m = a + b >> 1; mov[m][0] <= T ? a = m : b = m; } const p0 = mov[a], p1 = mov[b], k = lim((T - p0[0]) / Math.max(1e-3, p1[0] - p0[0])), r = p0.map((v, i) => v + (p1[i] - v) * k), e = Math.min(r[3] / noVideo.nucleo.w, r[4] / noVideo.nucleo.h) * estilo.tam / 100, lw = noVideo.nucleo.w * e; return { e, x: r[1] + (1 - r[5]) * (lw - r[3]) / 2, y: r[2], z: r[6], gy: r[7], gx: r[8], al: r[9], h: noVideo.nucleo.h * e }; };
  if (mov) { const u = noPonto(mov.at(-1)[0]), alt = B.length ? B.at(-1).y + B.at(-1).c.height - B[0].y : 0; if (B.length) topo = Math.min(u.y + u.h / 2 + 56, 1600 - alt) - B[0].y; }
  function desenha(x, T, capa) { // x em 1080x1920
    x.clearRect(0, 0, W, H);
    if (mov) { const u = noPonto(Math.max(0, T)), S = p.peca ||= peca(noVideo); if (u.al > .01) { x.save(); x.globalAlpha = lim(u.al); poeSelo(x, S, u.x, u.y, S.area * u.e, u.z, u.gy, u.gx, .35); x.restore(); } }
    for (const g of peq) { const [a, b] = g.t; if (T < a || T > b) continue; miuda(x, g, capa ? 1 : lim((T - a) / .3) * lim((b - T) / .25), capa ? 0 : 34 * (1 - lim((T - a) / .45)) ** 3 - 5 * (T - a)); }
    const t = T - mo.final; if (t >= 0) {
      const u = t - .45, on = capa ? 1 : u < 0 ? 0 : u < .05 ? .75 : u < .12 ? .12 : u < .18 ? .95 : u < .25 ? .35 : Math.min(1, .55 + (u - .25) * 2.4), z = .94 + .06 * ss((t - .1) / 1.2) + .006 * t, cy = topo + li.height / 2;
      if (t > .12 && !mov) {
        const b = (.34 + .5 * Math.exp(-Math.max(0, u - .25) * 3.2) + .05 * Math.sin(t * 3)) * on;
        if (b > .01) { x.save(); x.translate(W / 2, cy); x.scale((li.width + 520) / 2, (li.height + 460) / 2); const g = x.createRadialGradient(0, 0, 0, 0, 0, 1); for (const [q, v] of [[0, .78], [.35, .68], [.6, .38], [.8, .13], [1, 0]]) g.addColorStop(q, `rgba(${cg},${v * Math.min(1, b)})`); x.fillStyle = g; x.beginPath(); x.arc(0, 0, 1, 0, 7); x.fill(); x.restore(); }
        const w = li.width * z, h = li.height * z, X = (W - w) / 2, Y = cy - h / 2; x.drawImage(esc, X, Y, w, h); let fim = li;
        if (t > .95 && t < 1.9) { bx.setTransform(1, 0, 0, 1, 0, 0); bx.globalCompositeOperation = 'copy'; bx.drawImage(li, 0, 0); bx.globalCompositeOperation = 'source-atop'; const q = -200 + (t - .95) / .85 * (li.width + li.height * .45 + 400), g = bx.createLinearGradient(q - 120, 0, q + 120, 0); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(.5, 'rgba(255,255,255,.75)'); g.addColorStop(1, 'rgba(255,255,255,0)'); bx.setTransform(1, 0, -.45, 1, 0, 0); bx.fillStyle = g; bx.fillRect(-400, 0, li.width + li.height + 800, li.height); bx.setTransform(1, 0, 0, 1, 0, 0); fim = bri; }
        x.globalAlpha = on; x.drawImage(fim, X, Y, w, h); x.globalAlpha = 1;
      }
      if (mov) { x.save(); x.shadowColor = 'rgba(0,0,0,.6)'; x.shadowBlur = 20; }
      B.forEach((q, k) => { const e = ss((t - .95 - k * .14) / .4); if (e <= 0) return; const s = q.c.width !== W && t > 2.1 ? 1 + .035 * Math.max(0, Math.sin((t - 2.1) * 4.2)) : 1, w = q.c.width * s, h = q.c.height * s; x.globalAlpha = e; x.drawImage(q.c, (W - w) / 2, topo + q.y + (1 - e) * 46 - (h - q.c.height) / 2, w, h); x.globalAlpha = 1; }); if (mov) x.restore();
    }
    if (!capa) dagua(x, p.selo);
  }
  return { cores: p.cores, desenha, ativa };
}

/* ---------- placa de vídeo ---------- */
/* modo 0: mapas em quatro partes; 1: prévia, tudo numa imagem só; 2: mapas em vermelho, verde e azul, como vêm no ZIP */
export function pintor(cv, modo) {
  const gl = cv.getContext('webgl', { alpha: false, preserveDrawingBuffer: true, antialias: false, powerPreference: 'low-power' }); if (!gl) throw new Aviso('Este navegador não consegue mostrar os vídeos. Abra no Chrome atualizado.');
  const sh = (t, s) => { const q = gl.createShader(t); gl.shaderSource(q, s); gl.compileShader(q); return q; }, p = gl.createProgram();
  gl.attachShader(p, sh(gl.VERTEX_SHADER, 'attribute vec2 a;varying vec2 u;void main(){u=vec2(a.x*.5+.5,.5-a.y*.5);gl_Position=vec4(a,0.,1.);}'));
  gl.attachShader(p, sh(gl.FRAGMENT_SHADER, 'precision highp float;varying vec2 u;uniform sampler2D b,m,o;uniform mat3 c;uniform float j;uniform vec4 g;uniform vec3 h;float q(vec2 k){vec2 v=clamp(u,.003,.997)*.5+k*.5;return j>.5?texture2D(b,vec2(.5+v.x*.5,v.y)).r:texture2D(m,v).r;}void main(){vec3 f=j>.5&&j<1.5?texture2D(b,vec2(clamp(u.x,.002,.998)*.5,u.y)).rgb:texture2D(b,u).rgb;f=min(f+c*(j>1.5?texture2D(m,u).rgb:vec3(q(vec2(0.)),q(vec2(1.,0.)),q(vec2(0.,1.)))),1.);if(g.w>0.)f+=h*g.w*exp(-pow(distance(u*vec2(1080.,1920.),g.xy)/g.z,1.3));vec4 l=texture2D(o,u);gl_FragColor=vec4(l.rgb+f*(1.-l.a),1.);}'));
  gl.linkProgram(p); gl.useProgram(p); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW); const a = gl.getAttribLocation(p, 'a'); gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
  ['b', 'm', 'o'].forEach((n, i) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, gl.createTexture()); for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE); for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.LINEAR); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4)); gl.uniform1i(gl.getUniformLocation(p, n), i); });
  gl.uniform1f(gl.getUniformLocation(p, 'j'), +modo || 0); const uc = gl.getUniformLocation(p, 'c'), ug = gl.getUniformLocation(p, 'g'), uh = gl.getUniformLocation(p, 'h'), ov = tela(cv.width, cv.height), ox = ov.getContext('2d'); ox.scale(cv.width / W, cv.height / H); let cam, limpa;
  return {
    marca(c) { cam = c; limpa = false; gl.uniformMatrix3fv(uc, false, c.cores); gl.uniform4f(ug, 0, 0, 1, 0); if (c.cor) gl.uniform3fv(uh, c.cor); },
    quadro(t, base, mapas, capa) {
      const sobe = (i, s) => { gl.activeTexture(gl.TEXTURE0 + i); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, s); };
      sobe(0, base); if (mapas) sobe(1, mapas); if (cam.ativa(t) || !limpa || capa) { limpa = !capa && !cam.ativa(t); cam.desenha(ox, t, capa); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); sobe(2, ov); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); }
      if (cam.luz) gl.uniform4fv(ug, cam.luz(t) || [0, 0, 1, 0]); gl.viewport(0, 0, cv.width, cv.height); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); if (gl.isContextLost()) throw new Aviso('Faltou memória no aparelho. Feche outros aplicativos e tente de novo.');
    },
    perdeu: () => gl.isContextLost(),
    fecha() { gl.getExtension('WEBGL_lose_context')?.loseContext(); }
  };
}

/* ---------- arquivos: chegam em pedaços, direto ou em texto ---------- */
async function pedaco(u, texto, soma, sinal) {
  let erro; for (const t of [0, 800, 2500, 6000]) {
    if (t) await espera(t); if (sinal?.aborted) throw new DOMException('', 'AbortError');
    try {
      const r = await fetch(u, { signal: sinal }); if (!r.ok) { const j = await r.json().catch(() => ({})); erro = new Aviso(j.erro || 'O vídeo não carregou. Tente de novo.'); if (r.status < 500 && r.status !== 429) throw erro; continue; }
      if (texto) { const s = await r.text(), b = await (await fetch('data:application/octet-stream;base64,' + s)).blob(); soma(b.size); return b; }
      const p = [], l = r.body.getReader(); let n = 0; for (; ;) { const { done, value } = await l.read(); if (done) break; p.push(value); n += value.length; soma(value.length); } return new Blob(p);
    } catch (e) { if (e instanceof Aviso && e === erro) throw e; if (sinal?.aborted) throw e; erro = new Aviso('A internet falhou no meio. Tente de novo.'); }
  }
  throw erro;
}
export async function junta(urls, { texto, soma = () => {}, sinal, tipo = 'video/mp4', guarda } = {}) {
  let g; if (guarda) try { g = await caches.open('nv-previas-1'); const r = await g.match(guarda); if (r) { const b = await r.blob(); soma(b.size); return new Blob([b], { type: tipo }); } } catch {}
  const r = Array(urls.length); let i = 0; await Promise.all(Array.from({ length: Math.min(3, urls.length) }, async () => { while (i < urls.length) { const k = i++; r[k] = await pedaco(urls[k], texto, soma, sinal); } }));
  const b = new Blob(r, { type: tipo }); try { await g?.put(guarda, new Response(b)); } catch {} return b;
}

/* ---------- capas da biblioteca: uma placa só para todas ---------- */
/* vídeo com arte de capa usa a arte. O quadro do vídeo só entra se não tiver arte ou se ela falhar; aí avisa em falhou(vídeo, porque) */
const emFoto = (c, q) => new Promise((ok, no) => c.toBlob(x => x ? ok(x) : no(new Error('a capa não virou imagem')), 'image/jpeg', q)), abreArte = async (mo, k) => createImageBitmap(await junta(mo.arq[k], { texto: mo.texto, tipo: 'image/webp' })), arteDe = async (mo, k, p) => { const i = await abreArte(mo, k); try { return desenhaArte(i, p, mo.cena, CONTAS); } finally { i.close(); } };
export const temArte = mo => !!mo.arq.arte?.length;
/* capa de um pacote que ainda está no aparelho, para conferir antes de publicar */
export const capaDoPacote = async (b, p, cena) => emFoto(desenhaArte(await createImageBitmap(b), p, cena, CONTAS), .88);
/* a capa grande, 1080x1920, para baixar */
export const capaGrande = async (mo, p) => emFoto(await arteDe(mo, mo.arq.arteg?.length ? 'arteg' : 'arte', p), .94);
export function fazCapas(falhou) {
  let cv, pt, fila = Promise.resolve(), vez = 0, prep; const feitas = new Map(), fontesC = new Map();
  const fonteDe = mo => { if (!fontesC.has(mo.id)) fontesC.set(mo.id, junta(mo.arq.capa, { texto: mo.texto, tipo: 'image/jpeg' }).then(createImageBitmap).catch(e => { fontesC.delete(mo.id); throw e; })); return fontesC.get(mo.id); };
  return {
    marca(p) { prep = p; vez++; for (const u of feitas.values()) u.then(x => URL.revokeObjectURL(x)).catch(() => {}); feitas.clear(); },
    capa(mo) {
      const k = mo.id + '|' + (mo.v || 0) + '|' + (mo.arq.arte?.[0] || ''); if (feitas.has(k)) return feitas.get(k); const n = vez, vale = () => { if (n !== vez) throw new DOMException('', 'AbortError'); }, naFila = f => { const r = fila.then(f); fila = r.catch(() => {}); return r; }, p = (async () => {
        /* a arte carrega por fora da fila: se uma demorar, as outras capas não esperam */
        if (temArte(mo)) try { const i = await abreArte(mo, 'arte'); try { return await naFila(async () => { vale(); const b = await emFoto(desenhaArte(i, prep, mo.cena, CONTAS), .88); vale(); return URL.createObjectURL(b); }); } finally { i.close(); } } catch (e) { if (e.name === 'AbortError') throw e; console.error(e); falhou?.(mo, e.message || String(e)); }
        const f = await fonteDe(mo); return naFila(async () => { vale(); if (!pt || pt.perdeu()) { cv = tela(540, 960); pt = pintor(cv, 1); } pt.marca(camada(prep, mo)); pt.quadro(mo.capa ?? 1.7, f, null, true); return URL.createObjectURL(await emFoto(cv, .84)); });
      })(); feitas.set(k, p); p.catch(() => feitas.get(k) === p && feitas.delete(k)); return p;
    }
  };
}

/* ---------- tocador: a prévia com a marca ao vivo ---------- */
export function fazTocador(cv, { muda = () => {} } = {}) {
  const ve = document.createElement('video'); ve.playsInline = true; ve.loop = true; ve.muted = true; ve.setAttribute('playsinline', ''); ve.preload = 'auto'; let pt, prep, mo, url, vivo = true, suja = false, sinal, querTocar = false, pronto = false;
  const passa = () => { if (!vivo) return; if (pronto && ve.readyState >= 2 && (suja || !ve.paused)) { suja = false; try { if (!pt || pt.perdeu()) { pt = pintor(cv, 1); pt.marca(camada(prep, mo)); } pt.quadro(ve.currentTime, ve); } catch {} muda({ t: ve.currentTime, total: ve.duration || mo?.total || 0, tocando: !ve.paused }); } requestAnimationFrame(passa); }; requestAnimationFrame(passa);
  for (const e of ['seeked', 'loadeddata', 'pause', 'play']) ve.addEventListener(e, () => { suja = true; });
  return {
    video: ve,
    marca(p) { prep = p; if (mo && pt && !pt.perdeu()) { pt.marca(camada(prep, mo)); suja = true; } },
    /* mostra a capa na hora e troca pelo vídeo quando ele chega */
    async abre(m, { toca = true, t = 0, avisa = () => {} } = {}) {
      sinal?.abort(); sinal = new AbortController(); const s = sinal.signal; pronto = false; querTocar = toca; ve.pause(); mo = m; let tem = 0;
      const b = await junta(m.arq.previa, { texto: m.texto, soma: n => avisa(tem += n), sinal: s, guarda: '/previa/' + m.id + '/' + (m.v || 0) }); if (s.aborted || !vivo) return false;
      if (url) URL.revokeObjectURL(url); url = URL.createObjectURL(b); ve.src = url; if (t) ve.currentTime = t; await new Promise((ok, no) => { ve.onloadeddata = ok; ve.onerror = () => no(new Aviso('O vídeo não abriu neste aparelho.')); s.addEventListener('abort', () => no(new DOMException('', 'AbortError'))); }); if (s.aborted || !vivo) return false;
      if (!pt || pt.perdeu()) pt = pintor(cv, 1); pt.marca(camada(prep, mo)); pronto = true; suja = true; if (querTocar) ve.play().catch(() => {}); return true;
    },
    toca() { querTocar = true; return ve.play(); }, pausa() { querTocar = false; ve.pause(); }, ir(t) { ve.currentTime = t; suja = true; },
    som(l) { ve.muted = !l; }, get mudo() { return ve.muted; }, get tocando() { return !ve.paused; }, get modelo() { return mo; },
    fecha() { vivo = false; sinal?.abort(); ve.pause(); ve.removeAttribute('src'); ve.load(); if (url) URL.revokeObjectURL(url); pt?.fecha(); }
  };
}

/* ---------- montagem do MP4 ---------- */
const TAM = [[1080, 1920, 9e6], [720, 1280, 5e6]];
const bunny = () => import('/mediabunny.mjs');
/* diz antes de gastar o vídeo da pessoa se o aparelho dá conta */
export async function aguenta() { if (!('VideoEncoder' in window) || !('VideoDecoder' in window)) return false; const M = await bunny(); for (const [w, h, r] of TAM) if (await M.canEncodeVideo('avc', { width: w, height: h, bitrate: r })) return [w, h, r]; return false; }
let ultimo; // guarda só o último modelo baixado, para refazer sem baixar de novo
export async function baixaModelo(mo, arq, { texto, bytes, conta, sinal }) {
  const k = mo.id + '|' + (mo.v || 0); if (ultimo?.k === k) return ultimo.b; let tem = 0; const soma = n => conta(Math.min(1, (tem += n) / bytes)), o = { texto, soma, sinal };
  const base = await junta(arq.base, o), mapas = await junta(arq.mapas, o), som = await junta(arq.audio, { ...o, tipo: 'audio/mp4' }); ultimo = { k, b: { base, mapas, som } }; return ultimo.b;
}
/* mo: {logo, final, quadros, cheio?}; b: {base, mapas, som}; prep: marca preparada */
export async function montaVideo(mo, b, prep, { conta = () => {}, sinal, numero = '', titulo = '', autor = '' } = {}) {
  const esc = await aguenta(); if (!esc) throw new Aviso('Este aparelho não consegue montar o vídeo.'); const M = await bunny();
  const cv = tela(esc[0], esc[1]), pt = pintor(cv, mo.cheio ? 2 : 0), abre = x => new M.Input({ source: new M.BlobSource(x), formats: M.ALL_FORMATS }), I = [b.base, b.mapas, b.som].map(abre); let out, A, B;
  try {
    pt.marca(camada(prep, mo)); const tb = await I[0].getPrimaryVideoTrack(), tm = await I[1].getPrimaryVideoTrack(), ts = await I[2].getPrimaryAudioTrack();
    out = new M.Output({ format: new M.Mp4OutputFormat({ fastStart: 'in-memory' }), target: new M.BufferTarget() }); const vs = new M.CanvasSource(cv, { codec: 'avc', bitrate: esc[2], keyFrameInterval: 2 }), as = ts && new M.EncodedAudioPacketSource('aac'); out.addVideoTrack(vs, { frameRate: FPS }); if (as) out.addAudioTrack(as);
    try { out.setMetadataTags({ title: titulo || undefined, artist: autor || undefined, comment: numero || undefined }); } catch {} await out.start();
    const voz = as && (async () => { const meta = { decoderConfig: await ts.getDecoderConfig() }; for await (const k of new M.EncodedPacketSink(ts).packets()) await as.add(k, meta); as.close(); })(); voz?.catch(() => {});
    A = new M.VideoSampleSink(tb).samples(); B = new M.VideoSampleSink(tm).samples(); let n = 0;
    for (; n < mo.quadros; n++) {
      if (sinal?.aborted) throw new DOMException('', 'AbortError'); const [x, y] = await Promise.all([A.next(), B.next()]); if (x.done || y.done) { x.value?.close(); y.value?.close(); break; }
      const fa = x.value.toVideoFrame(), fb = y.value.toVideoFrame(); try { pt.quadro(n / FPS, fa, fb); } finally { fa.close(); fb.close(); x.value.close(); y.value.close(); }
      await vs.add(n / FPS, 1 / FPS); if (n % 6 === 0) conta(n / mo.quadros);
    }
    if (n < mo.quadros - 15) throw new Error('curto'); vs.close(); await voz; conta(1); await out.finalize(); return new Blob([out.target.buffer], { type: 'video/mp4' });
  } catch (e) { try { if (out && out.state !== 'finalized') await out.cancel(); } catch {} if (e.name !== 'AbortError') console.error(e); throw e; }
  finally { try { await A?.return(); await B?.return(); } catch {} pt.fecha(); }
}
/* texto do post com os dados da empresa; linha sem dado some */
export const textoDoPost = (t, e) => String(t || '').split('\n').filter(l => !(l.includes('[cidade]') && !e.cidade)).map(l => l.replaceAll('[empresa]', e.nome).replaceAll('[cidade]', e.cidade || '').replaceAll(/:? ?\[whatsapp\]/g, e.wa ? ': ' + fone(e.wa) : '')).join('\n').trim();
