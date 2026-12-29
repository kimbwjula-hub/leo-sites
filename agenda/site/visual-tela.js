import { abreImagem } from '/imagem.js';
// Campos de logo, cor e fundo, com amostra ao vivo. Usados no painel do barbeiro e no de quem vende.
import { CORES, FUNDOS, marca, partes, estilo, combina } from '/visual.js';
const esc = s => String(s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
export const camposV = v => `<div class="cp cplg">Logo<label class="lgo am"><span id="vl"></span><b>Escolher logo</b><input type="file" accept="image/*" id="vi" aria-label="Logo"></label><button type="button" class="ajlg" id="va" hidden>Ajustar</button></div>
<div class="cp">Cor<div class="cr0" id="vc"></div></div><div class="cp">Fundo<div class="cr0" id="vf">${FUNDOS.map(f => `<button type="button" data-fu="${f[1]}" style="background:${f[1]}" aria-label="Fundo ${f[0]}" aria-pressed="${v.fundo === f[1]}"></button>`).join('')}</div></div>`;
export const amostra = l => { const [a, b] = partes(l.nome || 'Nome da barbearia'); return `<div class="mst" style="${estilo(l.cor, l.fundo)}" aria-hidden="true"><div class="t"><img class="lg${l.quad ? ' q' : ''}" src="${marca({ ...l, nome: l.nome || 'B' })}" alt=""><div><span>${esc(a)}</span><b>${esc(b)}</b></div></div><div class="s">Corte de cabelo<i>R$ 30</i></div><div class="k">Agendar</div></div>`; };
const N = 512;
/* Desenha o logo como a pessoa encaixou (p: x, y, largura e altura em 512) e tira as cores só do que ficou dentro da forma. */
export function leLogo(b, p, quad) {
  const c = document.createElement('canvas'); c.width = c.height = N; const x = c.getContext('2d', { willReadFrequently: true }); x.imageSmoothingQuality = 'high'; x.drawImage(b, ...p);
  const d = x.getImageData(0, 0, N, N).data, px = (X, Y) => { const i = (Math.max(0, Math.min(N - 1, Math.round(Y))) * N + Math.max(0, Math.min(N - 1, Math.round(X)))) * 4; return [d[i], d[i + 1], d[i + 2], d[i + 3]]; };
  const L = Math.max(3, p[0] + 3), T = Math.max(3, p[1] + 3), R = Math.min(N - 4, p[0] + p[2] - 4), B = Math.min(N - 4, p[1] + p[3] - 4), dentro = (X, Y) => quad || (X - N / 2) ** 2 + (Y - N / 2) ** 2 < (N * .49) ** 2;
  // borda: cantos, no quadrado; volta do círculo, no redondo
  const cantos = quad ? [[L, T], [R, T], [L, B], [R, B]].map(q => px(...q)) : [...Array(16)].map((_, i) => { const a = i / 8 * Math.PI, X = N / 2 + Math.cos(a) * N * .47, Y = N / 2 + Math.sin(a) * N * .47; return px(Math.max(L, Math.min(R, X)), Math.max(T, Math.min(B, Y))); });
  let soma = 0, qt = 0; const conta = {};
  for (let i = 0; i < d.length; i += 64) { if (d[i + 3] < 128 || !dentro(i / 4 % N, i / 4 / N | 0)) continue; const [r, g, l] = [d[i], d[i + 1], d[i + 2]]; soma += .3 * r + .59 * g + .11 * l; qt++; const M = Math.max(r, g, l), m = Math.min(r, g, l); if (M - m > 45 && M > 60) { const q = [r, g, l].map(v => Math.round(v / 32)).join(); (conta[q] ??= [0, 0, 0, 0]).forEach((_, j, t) => t[j] += [r, g, l, M - m][j]); conta[q].n = (conta[q].n || 0) + 1; } }
  const longe = (q, o) => Math.hypot(...q.slice(0, 3).map((v, i) => v - o[i])), vazio = cantos.filter(q => q[3] < 128).length > cantos.length / 5;
  const bo = cantos.map(q => [cantos.filter(o => longe(q, o) < 40).length, q]).sort((s, t) => t[0] - s[0])[0][1].slice(0, 3), fu = vazio ? (soma / (qt || 1) > 128 ? '#000' : '#fff') : `rgb(${bo})`;
  const hex = t => '#' + t.map(v => Math.round(v).toString(16).padStart(2, '0')).join('');
  const cs = Object.values(conta).filter(t => t.n * 64 / 4 > N * N * .004).sort((s, t) => t[3] - s[3]), sug = [];
  for (const t of cs) { const q = [t[0] / t.n, t[1] / t.n, t[2] / t.n]; if (!sug.some(o => longe(o, q) < 80)) sug.push(q); if (sug.length === 3) break; }
  if (!quad && !vazio) { x.globalCompositeOperation = 'destination-in'; x.beginPath(); x.arc(N / 2, N / 2, N / 2, 0, 7); x.fill(); } // o que ficou fora do círculo (print do Instagram) não aparece nem no ícone
  x.globalCompositeOperation = 'destination-over'; x.fillStyle = fu; x.fillRect(0, 0, N, N);
  // a cor de fundo do próprio logo não serve de destaque, se houver outra
  const fd = vazio ? null : bo, s2 = sug.filter(q => !fd || longe(q, fd) > 90), s3 = s2.length ? s2 : fd && Math.max(...fd) < 90 ? [] : sug, cor = s3[0] ? hex(s3[0]) : '#e8e8ea';
  return { logo: c.toDataURL('image/jpeg', .9), cores: s3.map(hex), cor, fundo: combina(cor, fd) };
}
/* Encaixar o logo: arrasta, dá zoom com dois dedos ou na barra, e escolhe redondo ou quadrado. */
function encaixa(b, quad, pos) {
  return new Promise(fim => {
    const app = document.querySelector('#app'), e = document.createElement('div'), $ = s => e.querySelector(s), foco = document.activeElement; e.className = 'enc';
    e.innerHTML = `<div role="dialog" aria-modal="true" aria-label="Encaixar o logo"><h2 tabindex="-1">Encaixe o logo</h2><p>Arraste e dê zoom com os dedos.</p><div class="qd0"><canvas width="${N}" height="${N}" aria-hidden="true"></canvas><i></i></div>
<input type="range" min="0" max="1000" aria-label="Zoom"><div class="sg2"><button type="button" data-q="">Redondo</button><button type="button" data-q="1">Quadrado</button></div><button type="button" class="bt" data-k="s">Usar assim</button><button type="button" class="lk1" data-k="n">Cancelar</button></div>`;
    const cv = $('canvas'), x = cv.getContext('2d'), cabe = N / Math.max(b.width, b.height), cobre = N / Math.min(b.width, b.height), min = cabe * .7, max = cobre * 8, lm = Math.log(max / min), pt = new Map(); x.imageSmoothingQuality = 'high';
    // print de celular (bem comprido) já abre preenchendo, no alto, onde fica a foto do perfil; logo deitado abre inteiro
    let k = pos ? pos[2] / b.width : b.height / b.width > 1.5 ? cobre : cabe, cx = pos ? pos[0] + pos[2] / 2 : N / 2, cy = pos ? pos[1] + pos[3] / 2 : b.height / b.width > 1.5 ? b.height * k / 2 : N / 2;
    const p = () => [cx - b.width * k / 2, cy - b.height * k / 2, b.width * k, b.height * k];
    const des = () => { const w = b.width * k / 2, h = b.height * k / 2, f = N * .3; cx = Math.max(f - w, Math.min(N - f + w, cx)); cy = Math.max(f - h, Math.min(N - f + h, cy)); x.fillStyle = '#e9e9eb'; x.fillRect(0, 0, N, N); x.drawImage(b, ...p()); $('input').value = Math.log(k / min) / lm * 1000; };
    const zoom = (n, X = N / 2, Y = N / 2) => { n = Math.max(min, Math.min(max, n)); cx = X + (cx - X) * n / k; cy = Y + (cy - Y) * n / k; k = n; des(); };
    const forma = () => { $('.qd0').classList.toggle('q', !!quad); e.querySelectorAll('[data-q]').forEach(o => o.setAttribute('aria-pressed', !!o.dataset.q === !!quad)); };
    const lugar = o => { const r = cv.getBoundingClientRect(); return [(o.clientX - r.left) * N / r.width, (o.clientY - r.top) * N / r.height]; }, ar = $('.qd0');
    const media = () => { const l = [...pt.values()]; return [l.reduce((a, q) => a + q[0], 0) / l.length, l.reduce((a, q) => a + q[1], 0) / l.length, l.length > 1 ? Math.hypot(l[0][0] - l[1][0], l[0][1] - l[1][1]) : 0]; };
    ar.onpointerdown = o => { ar.setPointerCapture(o.pointerId); if (pt.size < 2) pt.set(o.pointerId, lugar(o)); };
    ar.onpointermove = o => { if (!pt.has(o.pointerId)) return; const a = media(); pt.set(o.pointerId, lugar(o)); const d = media(); cx += d[0] - a[0]; cy += d[1] - a[1]; a[2] && d[2] ? zoom(k * d[2] / a[2], d[0], d[1]) : des(); };
    ar.onpointerup = ar.onpointercancel = o => pt.delete(o.pointerId); ar.onwheel = o => { o.preventDefault(); zoom(k * Math.exp(-o.deltaY / 500), ...lugar(o)); };
    $('input').oninput = o => zoom(min * Math.exp(o.target.value / 1000 * lm));
    const sai = r => { e.remove(); foco?.focus?.({ preventScroll: true }); fim(r); };
    e.onclick = o => { const t = o.target.closest('button'); if (!t) return; if ('q' in t.dataset) { quad = !!t.dataset.q; return forma(); } sai(t.dataset.k === 's' ? { pos: p(), quad: !!quad } : null); };
    e.onkeydown = o => { if (o.key === 'Escape') { o.stopPropagation(); sai(null); } };
    app.append(e); forma(); des(); $('h2').focus();
  });
}
export function ligaV(raiz, v, muda, avisa) {
  const $ = s => raiz.querySelector(s); let sug = [];
  const pinta = () => { const l = [...new Set([...sug, ...(sug.includes(v.cor) || CORES.includes(v.cor) ? [] : [v.cor]), ...CORES])].slice(0, 11); $('#vc').innerHTML = l.map(c => `<button type="button" data-co="${c}" style="background:${c}" aria-label="Cor ${c}" aria-pressed="${c === v.cor}"></button>`).join('') + `<label title="Outra cor"><input type="color" value="${v.cor}" aria-label="Outra cor"></label>`; raiz.querySelectorAll('[data-fu]').forEach(b => b.setAttribute('aria-pressed', b.dataset.fu === v.fundo)); $('#vl').innerHTML = v.logo || v.atual ? `<img class="lg${v.quad ? ' q' : ''}" src="${v.logo || v.atual}" alt="">` : ''; $('#va').hidden = !(v.logo || v.atual); muda(); };
  $('#vc').onclick = e => { const b = e.target.closest('[data-co]'); if (b) { v.cor = b.dataset.co; pinta(); } };
  $('#vc').onchange = e => { if (e.target.type === 'color') { v.cor = e.target.value; pinta(); } };
  $('#vf').onclick = e => { const b = e.target.closest('[data-fu]'); if (b) { v.fundo = b.dataset.fu; pinta(); } };
  let img, pos; const abre = async novo => { const r = await encaixa(img, v.quad, novo ? null : pos); if (!r) return; pos = r.pos; v.quad = r.quad; const c = leLogo(img, pos, v.quad); v.logo = c.logo; if (novo) { sug = c.cores; v.cor = c.cor; v.fundo = c.fundo; } pinta(); };
  $('#vi').onchange = async e => { const i = e.target, a = i.files[0]; if (!a) return; let b; const q = raiz.querySelector('.lgo b'), t = q.textContent; q.textContent = 'Abrindo'; try { b = await abreImagem(a); } catch (x) { return avisa(x.message || 'Não consegui abrir esse logo. Tente outro.'); } finally { q.textContent = t; i.value = ''; } const ant = img; img = b; const l = v.logo; await abre(true); if (v.logo === l && ant) img = ant; };
  $('#va').onclick = async () => { if (!img) try { img = await abreImagem(await (await fetch(v.logo || v.atual)).blob()); pos = [0, 0, N, N]; } catch { return avisa('Não consegui abrir o logo. Escolha de novo.'); } abre(false); };
  pinta();
}
