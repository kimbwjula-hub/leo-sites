// Campos de logo, cor e fundo, com amostra ao vivo. Usados no painel do barbeiro e no de quem vende.
import { CORES, FUNDOS, marca, partes, estilo, combina } from '/visual.js';
const esc = s => String(s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
export const camposV = v => `<div class="cp">Logo<label class="lgo am"><span id="vl"></span><b>Escolher logo</b><input type="file" accept="image/*" id="vi" aria-label="Logo"></label></div>
<div class="cp">Cor<div class="cr0" id="vc"></div></div><div class="cp">Fundo<div class="cr0" id="vf">${FUNDOS.map(f => `<button type="button" data-fu="${f[1]}" style="background:${f[1]}" aria-label="Fundo ${f[0]}" aria-pressed="${v.fundo === f[1]}"></button>`).join('')}</div></div>`;
export const amostra = l => { const [a, b] = partes(l.nome || 'Nome da barbearia'); return `<div class="mst" style="${estilo(l.cor, l.fundo)}" aria-hidden="true"><div class="t"><img src="${marca({ ...l, nome: l.nome || 'B' })}" alt=""><div><span>${esc(a)}</span><b>${esc(b)}</b></div></div><div class="s">Corte de cabelo<i>R$ 30</i></div><div class="k">Agendar</div></div>`; };
/* Logo vira quadrado de 512. Se tiver fundo transparente, ganha preto ou branco, o que aparecer melhor. */
export async function leLogo(a) {
  const b = await createImageBitmap(a), n = 512, c = document.createElement('canvas'); c.width = c.height = n; const x = c.getContext('2d', { willReadFrequently: true });
  const k = Math.min(n / b.width, n / b.height), w = b.width * k, h = b.height * k, p = [(n - w) / 2, (n - h) / 2, w, h]; x.drawImage(b, ...p);
  const d = x.getImageData(0, 0, n, n).data, px = (X, Y) => { const i = (Math.round(Y) * n + Math.round(X)) * 4; return [d[i], d[i + 1], d[i + 2], d[i + 3]]; };
  const cantos = [[p[0] + 3, p[1] + 3], [p[0] + w - 4, p[1] + 3], [p[0] + 3, p[1] + h - 4], [p[0] + w - 4, p[1] + h - 4]].map(q => px(...q));
  let soma = 0, qt = 0; const conta = {};
  for (let i = 0; i < d.length; i += 64) { if (d[i + 3] < 128) continue; const [r, g, l] = [d[i], d[i + 1], d[i + 2]]; soma += .3 * r + .59 * g + .11 * l; qt++; const M = Math.max(r, g, l), m = Math.min(r, g, l); if (M - m > 45 && M > 60) { const q = [r, g, l].map(v => Math.round(v / 32)).join(); (conta[q] ??= [0, 0, 0, 0]).forEach((_, j, t) => t[j] += [r, g, l, M - m][j]); conta[q].n = (conta[q].n || 0) + 1; } }
  const vazio = cantos.some(q => q[3] < 128), fu = vazio ? (soma / (qt || 1) > 128 ? '#000' : '#fff') : `rgb(${cantos[0].slice(0, 3)})`;
  const hex = t => '#' + t.map(v => Math.round(v).toString(16).padStart(2, '0')).join('');
  const cs = Object.values(conta).filter(t => t.n * 64 / 4 > n * n * .004).sort((s, t) => t.n * (t[3] / t.n) - s.n * (s[3] / s.n)), sug = [];
  for (const t of cs) { const q = [t[0] / t.n, t[1] / t.n, t[2] / t.n]; if (!sug.some(o => Math.hypot(...o.map((v, i) => v - q[i])) < 80)) sug.push(q); if (sug.length === 3) break; }
  x.globalCompositeOperation = 'destination-over'; x.fillStyle = fu; x.fillRect(0, 0, n, n);
  // a cor de fundo do próprio logo não serve de destaque, se houver outra
  const fd = vazio ? null : cantos[0].slice(0, 3), dif = q => !fd || Math.hypot(...q.map((v, i) => v - fd[i])) > 90, s2 = sug.filter(dif), s3 = s2.length ? s2 : fd && Math.max(...fd) < 90 ? [] : sug, cor = s3[0] ? hex(s3[0]) : '#e8e8ea';
  return { logo: c.toDataURL('image/jpeg', .9), cores: s3.map(hex), cor, fundo: combina(cor, fd) };
}
export function ligaV(raiz, v, muda, avisa) {
  const $ = s => raiz.querySelector(s); let sug = [];
  const pinta = () => { const l = [...new Set([...sug, ...(sug.includes(v.cor) || CORES.includes(v.cor) ? [] : [v.cor]), ...CORES])].slice(0, 11); $('#vc').innerHTML = l.map(c => `<button type="button" data-co="${c}" style="background:${c}" aria-label="Cor ${c}" aria-pressed="${c === v.cor}"></button>`).join('') + `<label title="Outra cor"><input type="color" value="${v.cor}" aria-label="Outra cor"></label>`; raiz.querySelectorAll('[data-fu]').forEach(b => b.setAttribute('aria-pressed', b.dataset.fu === v.fundo)); $('#vl').innerHTML = v.logo || v.atual ? `<img src="${v.logo || v.atual}" alt="">` : ''; muda(); };
  $('#vc').onclick = e => { const b = e.target.closest('[data-co]'); if (b) { v.cor = b.dataset.co; pinta(); } };
  $('#vc').onchange = e => { if (e.target.type === 'color') { v.cor = e.target.value; pinta(); } };
  $('#vf').onclick = e => { const b = e.target.closest('[data-fu]'); if (b) { v.fundo = b.dataset.fu; pinta(); } };
  $('#vi').onchange = async e => { const a = e.target.files[0]; if (!a) return; try { const r = await leLogo(a); v.logo = r.logo; sug = r.cores; v.cor = r.cor; v.fundo = r.fundo; pinta(); } catch { avisa('Não consegui abrir esse logo. Tente outro.'); } };
  pinta();
}
