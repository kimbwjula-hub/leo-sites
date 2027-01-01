/* Monta o vídeo com a marca no próprio aparelho: imagem = base + cor1 x mapa1 + cor2 x mapa2 + cor da legenda x mapa3, e a logo por cima. */
const W = 1080, H = 1920, FPS = 30;
const tela = (w, h) => Object.assign(document.createElement('canvas'), { width: Math.max(1, Math.round(w)), height: Math.max(1, Math.round(h)) });
/* ---------- cores sempre legíveis ---------- */
export const hex = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16));
const lum = c => c.map(v => (v /= 255) <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4).reduce((s, v, i) => s + v * [.2126, .7152, .0722][i], 0);
const contr = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + .05) / (Math.min(x, y) + .05); }, longe = (a, b) => Math.hypot(...a.map((v, i) => v - b[i]));
function faixa(c, lo, hi) { const alvo = lum(c) < lo ? 255 : 0; for (let k = 0; k < 60; k++) { const d = c.map(v => v + (alvo - v) * k / 59), l = lum(d); if (l >= lo && l <= hi) return d; } return c; }
export function coresDaLogo(img) {
  const n = 90, c = tela(n, n), x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(img, 0, 0, n, n); const d = x.getImageData(0, 0, n, n).data, g = {};
  for (let i = 0; i < d.length; i += 4) { if (d[i + 3] < 200) continue; const p = [d[i], d[i + 1], d[i + 2]], a = Math.max(...p), s = a ? (a - Math.min(...p)) / a : 0; if (s < .25 || a < 45) continue; const o = g[p.map(v => v >> 5).join()] ||= { n: 0, s: [0, 0, 0] }, k = .4 + s; o.n += k; p.forEach((v, j) => o.s[j] += v * k); }
  const r = []; for (const o of Object.values(g).sort((a, b) => b.n - a.n)) { const q = o.s.map(v => v / o.n); if (r.every(w => longe(w, q) > 75)) r.push(q); if (r.length === 4) break; }
  return r.map(q => '#' + q.map(v => Math.round(v).toString(16).padStart(2, '0')).join(''));
}
/* ---------- logo de qualquer formato ---------- */
function aparaLogo(img) {
  const k = Math.min(1, 900 / Math.max(img.naturalWidth, img.naturalHeight)), c = tela(img.naturalWidth * k, img.naturalHeight * k), x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(img, 0, 0, c.width, c.height);
  const { width: w, height: h } = c, d = x.getImageData(0, 0, w, h).data, P = (a, b) => { const i = (b * w + a) * 4; return [d[i], d[i + 1], d[i + 2], d[i + 3]]; }, cantos = [P(0, 0), P(w - 1, 0), P(0, h - 1), P(w - 1, h - 1)];
  const cheia = cantos.every(p => p[3] > 240), branca = cheia && cantos.every(p => Math.min(p[0], p[1], p[2]) > 235); let a = w, b = h, e = -1, f = -1;
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const q = (j * w + i) * 4; if (d[q + 3] > 12 && !(branca && Math.min(d[q], d[q + 1], d[q + 2]) > 235)) { if (i < a) a = i; if (i > e) e = i; if (j < b) b = j; if (j > f) f = j; } }
  if (e < 0) throw new Error('A logo está vazia. Troque a logo em Dados.');
  const o = tela(e - a + 1, f - b + 1), y = o.getContext('2d'); if (cheia && !branca) { y.beginPath(); y.roundRect(0, 0, o.width, o.height, Math.min(o.width, o.height) * .12); y.clip(); } y.drawImage(c, -a, -b); return { c: o, branca, cheia };
}
function some(l, fundo) { // a logo desaparece neste fundo?
  if (l.branca) return true; if (l.cheia) return false; const c = tela(96, Math.max(8, 96 * l.c.height / l.c.width)), x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(l.c, 0, 0, c.width, c.height); const d = x.getImageData(0, 0, c.width, c.height).data; let n = 0, r = 0;
  for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 128) { n++; const p = [d[i], d[i + 1], d[i + 2]]; if (contr(p, fundo) < 1.9 && longe(p, fundo) < 130) r++; } return n > 0 && r / n > .22;
}
function cabe(l, w, h, placa) {
  const k = Math.min(w / l.c.width, h / l.c.height), lw = l.c.width * k, lh = l.c.height * k, m = placa ? Math.round(Math.min(lw, lh) * .16) + 14 : 0, c = tela(lw + 2 * m, lh + 2 * m), x = c.getContext('2d'); x.imageSmoothingQuality = 'high';
  if (placa) { x.fillStyle = '#fff'; x.beginPath(); x.roundRect(0, 0, c.width, c.height, Math.min(c.width, c.height) * .16); x.fill(); } x.drawImage(l.c, m, m, lw, lh); return c;
}
/* ---------- textos da tela final ---------- */
let fontes; export const pegaFontes = () => fontes ||= Promise.all(['Black', 'Medio'].map(async n => { const f = new FontFace('Archivo-' + n, `url(/modelos/fontes/Archivo-${n}.ttf)`); document.fonts.add(await f.load()); })).catch(e => { fontes = null; throw e; });
const med = tela(1, 1).getContext('2d'), fonte = (n, t) => `${t}px Archivo-${n}`;
function quebra(s, w) { const l = ['']; for (const p of s.split(/\s+/)) { const j = (l.at(-1) + ' ' + p).trim(); if (!l.at(-1) || med.measureText(j).width <= w) l[l.length - 1] = j; else l.push(p); } return l; }
function bloco(s, n, tam, mn, w, max, cor) { let l; for (; ; tam -= 2) { med.font = fonte(n, tam); l = quebra(s, w); if (tam <= mn || l.length <= max && l.every(x => med.measureText(x).width <= w)) break; } const a = Math.round(tam * 1.14), c = tela(W, a * l.length + 20), x = c.getContext('2d'); x.font = fonte(n, tam); x.fillStyle = cor; x.textAlign = 'center'; x.textBaseline = 'middle'; l.forEach((t, i) => x.fillText(t, W / 2, 10 + a * (i + .5))); return c; }
function botao(s, c1) {
  const cor = `rgb(${c1.map(Math.round)})`, tc = contr([255, 255, 255], c1) >= 2.6 ? '#fff' : '#10141c'; let t = 70; for (; ; t -= 2) { med.font = fonte('Black', t); if (t < 30 || med.measureText(s).width <= 640) break; } const c = tela(med.measureText(s).width + 210, 136), x = c.getContext('2d'), bola = (a, b, r) => { x.beginPath(); x.arc(a, b, r, 0, 7); x.fill(); };
  x.fillStyle = cor; x.beginPath(); x.roundRect(0, 0, c.width, 136, 68); x.fill(); x.fillStyle = tc; bola(82, 66, 34); x.beginPath(); x.moveTo(50, 108); x.lineTo(54, 74); x.lineTo(80, 97); x.fill(); x.fillStyle = cor; for (const k of [-15, 0, 15]) bola(82 + k, 66, 5); x.fillStyle = tc; x.font = fonte('Black', t); x.textBaseline = 'middle'; x.fillText(s, 140, 70); return c;
}
const fone = s => { let n = String(s || '').replace(/\D/g, ''); if (/^55\d{10,11}$/.test(n)) n = n.slice(2); return /^\d{10,11}$/.test(n) ? `(${n.slice(0, 2)}) ${n.slice(2, -4)}-${n.slice(-4)}` : String(s || ''); };
const ss = k => 1 - (1 - Math.min(1, Math.max(0, k))) ** 3, lim = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
/* marca: {img, nome, zap, insta, cidade, frase, cor1, cor2}. Devolve as cores e quem desenha a camada da logo em cada instante. */
export async function camada(m, mo) {
  await pegaFontes(); const o1 = hex(m.cor1), c1 = faixa(o1, .085, .6), c3 = faixa(o1, .4, .85); let c2 = faixa(hex(m.cor2 || m.cor1), .05, .75); if (longe(c1, c2) < 70) c2 = lum(c1) < .3 ? faixa(c1, Math.min(.75, lum(c1) * 2.2), .85) : faixa(c1, .03, lum(c1) * .42);
  const l = aparaLogo(m.img), ps = some(l, [62, 120, 190]), peq = mo.logo.map(g => ({ ...g, c: cabe(l, ps ? g.w * .84 : g.w, ps ? g.h * .72 : g.h, ps) })), pf = some(l, [10, 11, 14]), li = cabe(l, pf ? 680 : 780, pf ? 290 : 370, pf);
  const esc = tela(li.width, li.height), ex = esc.getContext('2d'); ex.drawImage(li, 0, 0); ex.globalCompositeOperation = 'source-atop'; ex.fillStyle = 'rgba(11,11,12,.9)'; ex.fillRect(0, 0, esc.width, esc.height); const bri = tela(li.width, li.height), bx = bri.getContext('2d');
  const B = []; let y = li.height + 46; const poe = (c, a) => { B.push({ c, y }); y += c.height + a; };
  poe(bloco(m.nome, 'Black', 88, 46, 920, 2, '#fff'), 14); if (m.frase) poe(bloco(m.frase, 'Medio', 50, 36, 880, 2, '#e2e7ee'), 44); if (m.zap) poe(botao(fone(m.zap), c1), 34); const ig = m.insta ? '@' + m.insta.replace(/^@|\/$/g, '').split('/').pop() : '', r = [ig, m.cidade].filter(Boolean).join('   •   '); if (r) poe(bloco(r, 'Medio', 44, 30, 920, 2, '#fff'), 0);
  const topo = Math.max(215, Math.round(790 - y / 2)), cg = faixa(c1, .12, .6).map(Math.round);
  const ativa = t => t >= mo.final || peq.some(g => t >= g.t[0] && t <= g.t[1]);
  function desenha(x, T) { // x em 1080x1920
    x.clearRect(0, 0, W, H);
    for (const g of peq) { const [a, b] = g.t; if (T < a || T > b) continue; x.save(); x.globalAlpha = lim((T - a) / .3) * lim((b - T) / .25); x.shadowColor = 'rgba(0,0,0,.45)'; x.shadowBlur = 28; x.shadowOffsetY = 6; x.drawImage(g.c, g.cx - g.c.width / 2, g.cy - g.c.height / 2 + 34 * (1 - lim((T - a) / .45)) ** 3 - 5 * (T - a)); x.restore(); }
    const t = T - mo.final; if (t < 0) return; const u = t - .45, on = u < 0 ? 0 : u < .05 ? .75 : u < .12 ? .12 : u < .18 ? .95 : u < .25 ? .35 : Math.min(1, .55 + (u - .25) * 2.4), z = .94 + .06 * ss((t - .1) / 1.2) + .006 * t, cy = topo + li.height / 2;
    if (t > .12) {
      const b = (.34 + .5 * Math.exp(-Math.max(0, u - .25) * 3.2) + .05 * Math.sin(t * 3)) * on;
      if (b > .01) { x.save(); x.translate(W / 2, cy); x.scale((li.width + 520) / 2, (li.height + 460) / 2); const g = x.createRadialGradient(0, 0, 0, 0, 0, 1); for (const [p, v] of [[0, .78], [.35, .68], [.6, .38], [.8, .13], [1, 0]]) g.addColorStop(p, `rgba(${cg},${v * Math.min(1, b)})`); x.fillStyle = g; x.beginPath(); x.arc(0, 0, 1, 0, 7); x.fill(); x.restore(); }
      const w = li.width * z, h = li.height * z, X = (W - w) / 2, Y = cy - h / 2; x.drawImage(esc, X, Y, w, h); let fim = li;
      if (t > .95 && t < 1.9) { bx.globalCompositeOperation = 'copy'; bx.drawImage(li, 0, 0); bx.globalCompositeOperation = 'source-atop'; const p = -200 + (t - .95) / .85 * (li.width + li.height * .45 + 400), g = bx.createLinearGradient(p - 120, 0, p + 120, 0); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(.5, 'rgba(255,255,255,.75)'); g.addColorStop(1, 'rgba(255,255,255,0)'); bx.setTransform(1, 0, -.45, 1, 0, 0); bx.fillStyle = g; bx.fillRect(-400, 0, li.width + li.height + 800, li.height); bx.setTransform(1, 0, 0, 1, 0, 0); fim = bri; }
      x.globalAlpha = on; x.drawImage(fim, X, Y, w, h); x.globalAlpha = 1;
    }
    B.forEach((q, k) => { const e = ss((t - .95 - k * .14) / .4); if (e <= 0) return; const p = q.c.width !== W && t > 2.1 ? 1 + .035 * Math.max(0, Math.sin((t - 2.1) * 4.2)) : 1, w = q.c.width * p, h = q.c.height * p; x.globalAlpha = e; x.drawImage(q.c, (W - w) / 2, topo + q.y + (1 - e) * 46 - (h - q.c.height) / 2, w, h); x.globalAlpha = 1; });
  }
  return { cores: [c1, c2, c3].flat().map(v => v / 255), desenha, ativa };
}
/* ---------- placa de vídeo: junta base, mapas e logo ---------- */
/* modo: falso = mapas em quatro partes; 1 = prévia, tudo num vídeo só; 2 = mapas em vermelho, verde e azul, como vêm no ZIP */
export function pintor(cv, modo) {
  const gl = cv.getContext('webgl', { alpha: false, preserveDrawingBuffer: true, antialias: false }); if (!gl) throw new Error('Este navegador não consegue montar o vídeo. Use o Chrome atualizado.');
  const sh = (t, s) => { const q = gl.createShader(t); gl.shaderSource(q, s); gl.compileShader(q); return q; }, p = gl.createProgram();
  gl.attachShader(p, sh(gl.VERTEX_SHADER, 'attribute vec2 a;varying vec2 u;void main(){u=vec2(a.x*.5+.5,.5-a.y*.5);gl_Position=vec4(a,0.,1.);}'));
  gl.attachShader(p, sh(gl.FRAGMENT_SHADER, `precision highp float;varying vec2 u;uniform sampler2D b,m,o;uniform mat3 c;uniform float j;
    float q(vec2 k){vec2 v=clamp(u,.003,.997)*.5+k*.5;return j>.5?texture2D(b,vec2(.5+v.x*.5,v.y)).r:texture2D(m,v).r;}
    void main(){vec3 f=j>.5&&j<1.5?texture2D(b,vec2(clamp(u.x,.002,.998)*.5,u.y)).rgb:texture2D(b,u).rgb;f=min(f+c*(j>1.5?texture2D(m,u).rgb:vec3(q(vec2(0.)),q(vec2(1.,0.)),q(vec2(0.,1.)))),1.);vec4 l=texture2D(o,u);gl_FragColor=vec4(l.rgb+f*(1.-l.a),1.);}`));
  gl.linkProgram(p); gl.useProgram(p); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW); const a = gl.getAttribLocation(p, 'a'); gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
  ['b', 'm', 'o'].forEach((n, i) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, gl.createTexture()); for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE); for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.LINEAR); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4)); gl.uniform1i(gl.getUniformLocation(p, n), i); });
  gl.uniform1f(gl.getUniformLocation(p, 'j'), +modo || 0); const uc = gl.getUniformLocation(p, 'c'), ov = tela(cv.width, cv.height), ox = ov.getContext('2d'); ox.scale(cv.width / W, cv.height / H); let cam, limpa;
  return {
    marca(c) { cam = c; limpa = false; gl.uniformMatrix3fv(uc, false, c.cores); },
    quadro(t, base, mapas) {
      const sobe = (i, s) => { gl.activeTexture(gl.TEXTURE0 + i); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, s); };
      sobe(0, base); if (mapas) sobe(1, mapas); if (cam.ativa(t) || !limpa) { limpa = !cam.ativa(t); cam.desenha(ox, t); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); sobe(2, ov); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); }
      gl.viewport(0, 0, cv.width, cv.height); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); if (gl.isContextLost()) throw new Error('Faltou memória no aparelho. Feche outros aplicativos e tente de novo.');
    },
    fecha() { gl.getExtension('WEBGL_lose_context')?.loseContext(); }
  };
}
/* ---------- arquivos do modelo: baixa uma vez e guarda no aparelho ---------- */
async function pega(u, soma) {
  let g; try { g = await caches.open('modelos-1'); const r = await g.match(u); if (r) { const b = await r.blob(); soma(b.size); return b; } } catch {}
  let r; try { r = await fetch(u); } catch { throw new Error('Sem internet. Tente de novo.'); } if (!r.ok) throw new Error('O modelo não carregou. Tente de novo.');
  const p = [], l = r.body.getReader(); try { for (; ;) { const { done, value } = await l.read(); if (done) break; p.push(value); soma(value.length); } } catch { throw new Error('A internet caiu no meio. Tente de novo.'); } const b = new Blob(p); try { await g?.put(u, new Response(b)); } catch {} return b;
}
/* conta(etapa, 0 a 1); para() devolve true quando a pessoa saiu da tela */
export async function montaVideo(mo, m, conta, para) {
  if (!('VideoEncoder' in window)) throw new Error('Este navegador não monta vídeo. Abra no Chrome atualizado.');
  const M = await import('/mediabunny.mjs'), dir = `/modelos/${mo.id}/`; let tem = 0; const soma = n => { tem += n; conta('Baixando o modelo', Math.min(1, tem / mo.bytes)); };
  let bs = [], mapas, som; if (mo.blobs) { bs = [mo.blobs.base]; ({ mapas, som } = mo.blobs); } else { for (const b of mo.base) bs.push(await pega(dir + b, soma)); mapas = await pega(dir + 'mapas.mp4', soma); som = await pega(dir + 'audio.m4a', soma); } if (para()) return null;
  let esc = 0; for (const [w, h, r] of [[1080, 1920, 9e6], [720, 1280, 5e6]]) if (await M.canEncodeVideo('avc', { width: w, height: h, bitrate: r })) { esc = [w, h, r]; break; } if (!esc) throw new Error('Este aparelho não consegue gravar o vídeo em MP4. Tente pelo Chrome do computador.');
  const cv = tela(esc[0], esc[1]), pt = pintor(cv, mo.cheio ? 2 : 0), abre = b => new M.Input({ source: new M.BlobSource(b), formats: M.ALL_FORMATS }), I = [new Blob(bs), mapas, som].map(abre); let trava, out, A, B; try { trava = await navigator.wakeLock?.request('screen'); } catch {}
  try {
    pt.marca(await camada(m, mo)); const [tb, tm, ts] = [await I[0].getPrimaryVideoTrack(), await I[1].getPrimaryVideoTrack(), await I[2].getPrimaryAudioTrack()];
    out = new M.Output({ format: new M.Mp4OutputFormat({ fastStart: 'in-memory' }), target: new M.BufferTarget() }); const vs = new M.CanvasSource(cv, { codec: 'avc', bitrate: esc[2], keyFrameInterval: 2 }), as = new M.EncodedAudioPacketSource('aac'); out.addVideoTrack(vs, { frameRate: FPS }); out.addAudioTrack(as); await out.start();
    const voz = (async () => { const meta = { decoderConfig: await ts.getDecoderConfig() }; for await (const k of new M.EncodedPacketSink(ts).packets()) await as.add(k, meta); as.close(); })(); voz.catch(() => {});
    A = new M.VideoSampleSink(tb).samples(); B = new M.VideoSampleSink(tm).samples(); let n = 0;
    for (; n < mo.quadros; n++) {
      const [a, b] = await Promise.all([A.next(), B.next()]); if (a.done || b.done) { a.value?.close(); b.value?.close(); break; }
      const fa = a.value.toVideoFrame(), fb = b.value.toVideoFrame(); try { pt.quadro(n / FPS, fa, fb); } finally { fa.close(); fb.close(); a.value.close(); b.value.close(); }
      await vs.add(n / FPS, 1 / FPS); if (n % 6 === 0) { conta('Montando o vídeo', n / mo.quadros); if (para()) { await out.cancel(); return null; } }
    }
    if (n < mo.quadros - 15) throw new Error('O vídeo parou no meio. Tente de novo.'); vs.close(); await voz; conta('Finalizando', 1); await out.finalize(); return new Blob([out.target.buffer], { type: 'video/mp4' });
  } catch (e) { try { if (out && out.state !== 'finalized') await out.cancel(); } catch {} console.error(e); throw /^[A-ZÀ-Ú][a-zà-ú]+ .*\.$/.test(e?.message || '') && !/[A-Z]{2}|Error/.test(e.message) ? e : new Error('Não deu para montar neste aparelho. Feche outros aplicativos e tente de novo.'); }
  finally { try { await A?.return(); await B?.return(); } catch {} pt.fecha(); try { await trava?.release(); } catch {} }
}
