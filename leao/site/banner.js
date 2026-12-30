/* Desenha o banner dos horários vagos no próprio celular. Monta de baixo para cima: rodapé, horas, dia e o leão no espaço que sobra. */
const OU = '#dfb25a', LADO = 72;
let leao;
async function prepara(src) {
  leao ??= await new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => { leao = undefined; no(new Error('Sem internet. Tente de novo.')); }; i.src = src; });
  await Promise.all(['900 100px Archivo', '700 40px Archivo', '400 60px Marcellus'].map(f => document.fonts.load(f, 'HOJE 0123456789 ãáç')));
}
export async function banner({ palavra, chamada, data, horas, site, zap, story, logo }) {
  await prepara(logo);
  const W = 1080, H = story ? 1920 : 1350, c = document.createElement('canvas'), x = c.getContext('2d'); c.width = W; c.height = H;
  const fonte = (p, t, est = 'normal', f = 'Archivo') => { x.font = `${p} ${t}px ${f}, sans-serif`; if ('fontStretch' in x) x.fontStretch = est; };
  const larg = W - LADO * 2, cabe = (tx, p, t, max, est) => { for (fonte(p, t, est); x.measureText(tx).width > max && t > 20; t -= 2) fonte(p, t - 2, est); return t; };
  x.fillStyle = '#000'; x.fillRect(0, 0, W, H); x.textBaseline = 'alphabetic';
  // rodapé
  const pe = story ? 400 : 196, yp = H - pe;
  // horas
  const n = horas.length, col = n <= 3 ? n : n === 4 ? 2 : [3, 4, 5, 6].filter(k => Math.ceil(n / k) <= (story ? 6 : 5)).map(k => [Math.abs(n / k - (n > 12 ? 4 : 2.6)) + (k - 1 - (n - 1) % k) * .45, k]).sort((a, b) => a[0] - b[0])[0]?.[1] ?? 6, lin = Math.ceil(n / col), g = 14, w = (larg - g * (col - 1)) / col;
  const h = Math.min(lin === 1 ? 190 : lin === 2 ? 146 : lin === 3 ? 118 : lin === 4 ? 98 : story ? 94 : 80, w * .8), yg = yp - (story ? 64 : 46) - (lin * h + g * (lin - 1));
  // dia
  fonte(900, 100, 'extra-condensed'); const sobe = x.measureText(palavra).actualBoundingBoxAscent / 100, minT = story ? 640 : 352, tp = Math.max(150, Math.min(cabe(palavra, 900, 560, larg, 'extra-condensed'), (yg - 116 - minT) / sobe)); // letra com acento precisa de mais espaço em cima
  fonte(900, tp, 'extra-condensed');
  const m = x.measureText(palavra), alt = m.actualBoundingBoxAscent, yd = yg - 42, yw = yd - 72, topo = yw - alt;
  // leão: enche o alto e passa por trás do dia
  const L = story ? Math.min(1080, topo + alt * .5 - 110) : Math.min(860, Math.max(560, topo + alt * .55)), xl = W - L * .9, yl = story ? topo + alt * .5 - L : -L * .03;
  x.imageSmoothingQuality = 'high'; x.drawImage(leao, xl, yl, L, L);
  const s = x.createLinearGradient(0, topo - 60, 0, yw); s.addColorStop(0, '#0000'); s.addColorStop(1, '#000'); x.fillStyle = s; x.fillRect(0, topo - 60, W, yw - topo + 61); x.fillStyle = '#000'; x.fillRect(0, yw, W, H - yw);
  // marca
  const ym = story ? 250 : 104; x.fillStyle = '#fff'; fonte(560, 30); x.fillText('Barbearia', LADO, ym); fonte(400, 74, 'normal', 'Marcellus'); x.fillText('Leão Arte', LADO - 3, ym + 74);
  // chamada e dia
  const e = x.createLinearGradient(LADO, 0, 620, 0); e.addColorStop(0, '#000'); e.addColorStop(.62, '#000c'); e.addColorStop(1, '#0000'); x.fillStyle = e; x.fillRect(0, topo - 132, 620, 118);
  x.fillStyle = '#fff'; fonte(700, 46, 'semi-condensed'); chamada.forEach((t, i) => x.fillText(t, LADO, topo - 34 - (chamada.length - 1 - i) * 52));
  fonte(900, tp, 'extra-condensed'); x.fillText(palavra, LADO + m.actualBoundingBoxLeft, yw);
  x.fillStyle = OU; fonte(760, cabe(data, 760, 54, larg)); x.fillText(data, LADO, yd);
  // quadros das horas
  x.textAlign = 'center'; const th = Math.min(h * .66, (() => { fonte(860, 100, 'condensed'); return w * .8 / x.measureText('00:00').width * 100; })());
  horas.forEach((t, i) => { const X = LADO + (i % col) * (w + g), Y = yg + (i / col | 0) * (h + g); x.fillStyle = '#fff'; x.beginPath(); x.roundRect ? x.roundRect(X, Y, w, h, 12) : x.rect(X, Y, w, h); x.fill(); x.fillStyle = '#000'; fonte(860, th, 'condensed'); x.fillText(t, X + w / 2, Y + h / 2 + x.measureText('0').actualBoundingBoxAscent / 2); });
  x.textAlign = 'left';
  // rodapé
  x.fillStyle = OU; x.fillRect(0, yp, W, pe); x.fillStyle = '#000'; const y0 = yp + (story ? 116 : 88); fonte(850, cabe('Não deixe pra última hora.', 850, story ? 82 : 72, larg, 'semi-condensed'), 'semi-condensed'); x.fillText('Não deixe pra última hora.', LADO, y0);
  fonte(640, story ? 40 : 36); x.fillText(site, LADO, y0 + 62); x.textAlign = 'right'; x.fillText(zap, W - LADO, y0 + 62); x.textAlign = 'left';
  return c;
}
