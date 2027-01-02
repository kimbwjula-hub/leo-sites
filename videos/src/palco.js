/* Palco: capa com a marca, vídeo ao vivo, linha do tempo e som. Serve para o celular, o computador e o painel. */
import { I, diz } from './comum.js';
let comSom = true; // começa com som. Se o navegador barrar, toca mudo e liga no primeiro toque na tela
const mmss = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
export function fazPalco(cx, { motor, capa, muda = () => {}, viu }) {
  cx.innerHTML = `<div class="pa" data-e="parado"><img class="ca" alt="" draggable="false"><canvas width="540" height="960" aria-hidden="true"></canvas><button class="tq" aria-label="Tocar o vídeo"><span>${I('toca')}</span></button><i class="cg"></i></div><div class="tl"><input type="range" min="0" max="1000" value="0" step="1" aria-label="Ponto do vídeo"></div>`;
  const pa = cx.firstChild, img = pa.children[0], cv = pa.children[1], bt = pa.children[2], cg = pa.children[3], li = cx.querySelector('input'); let T, M, prep, mo, vez = 0, visto = 0, mexendo = false, total = 0;
  const estado = e => { if (pa.dataset.e !== e) { pa.dataset.e = e; bt.setAttribute('aria-label', e === 'tocando' ? 'Pausar o vídeo' : 'Tocar o vídeo'); muda(); } }, linha = k => { li.value = k * 1000; li.style.setProperty('--p', k * 100 + '%'); li.setAttribute('aria-valuetext', `${mmss(k * total)} de ${mmss(total)}`); };
  const passa = s => { if (pa.dataset.e === 'parado' || pa.dataset.e === 'carregando') return; total = s.total; if (viu && visto !== vez && s.tocando && s.t > 3) { visto = vez; viu(mo); } if (!mexendo) linha(s.total ? s.t / s.total : 0); if (!mexendo) estado(s.tocando ? 'tocando' : 'pausado'); };
  async function toca() {
    const n = vez; if (T?.modelo === mo && ['pausado', 'tocando'].includes(pa.dataset.e)) return T.tocando ? T.pausa() : T.toca().catch(() => {}); if (pa.dataset.e === 'carregando' || !mo) return; estado('carregando'); cg.style.setProperty('--p', '4%');
    try { M ||= await motor(); if (n !== vez) return; T ||= M.fazTocador(cv, { muda: passa }); T.marca(prep); T.som(comSom); const ok = await T.abre(mo, { avisa: b => cg.style.setProperty('--p', Math.min(96, 4 + b / 4.2e4) + '%') }); if (!ok || n !== vez) return; total = T.video.duration; if (T.video.paused) await T.toca().catch(() => { T.som(comSom = false); muda(); addEventListener('pointerdown', e => { if (!comSom && !e.target.closest?.('[data-s],#sm')) { T?.som(comSom = true); muda(); } }, { once: true, capture: true }); return T.toca().catch(() => {}); }); estado(T.tocando ? 'tocando' : 'pausado'); }
    catch (e) { if (e.name === 'AbortError' || n !== vez) return; estado('parado'); diz(e instanceof M?.Aviso ? e.message : 'O vídeo não carregou. Toque de novo.'); }
  }
  bt.onclick = toca; li.oninput = () => { if (!T || !total || pa.dataset.e === 'parado') return linha(0); if (!mexendo) { mexendo = true; li.volta = T.tocando; T.video.pause(); } const k = li.value / 1000; linha(k); T.ir(Math.min(total - .05, k * total)); }; li.onchange = () => { if (!mexendo) return; mexendo = false; if (li.volta) T.toca().catch(() => {}); };
  return {
    marca(p) { prep = p; if (T) T.marca(p); },
    /* troca de vídeo: a capa entra na hora; o vídeo só carrega quando a pessoa toca */
    async mostra(m, { toca: ja } = {}) {
      vez++; const n = vez; T?.pausa(); mo = m; mexendo = false; estado('parado'); linha(0); img.classList.remove('v'); li.disabled = false; if (ja) toca(); try { const u = await capa(m); if (n !== vez) return; img.src = u; await img.decode().catch(() => {}); if (n === vez) img.classList.add('v'); } catch {}
    },
    alterna: toca, get tocando() { return pa.dataset.e === 'tocando' || pa.dataset.e === 'carregando'; }, get comSom() { return comSom; }, som() { comSom = !comSom; T?.som(comSom); muda(); return comSom; }, pausa() { T?.pausa(); }, anda(s) { if (total && T) T.ir(Math.max(0, Math.min(total - .05, T.video.currentTime + s))); },
    get modelo() { return mo; }, el: pa, fecha() { vez++; T?.fecha(); cx.innerHTML = ''; }
  };
}
