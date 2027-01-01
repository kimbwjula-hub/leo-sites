/* Tela Vídeos prontos: mostra o modelo com a marca do cliente na hora e monta o MP4 no aparelho. */
import { camada, pintor, montaVideo, coresDaLogo } from '/monta.js';
import { copia } from '/player.js';
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
export const MODELOS = ['01'];
export async function abrePronto(v, { c, marca, src, salva, diz, cabeca }) {
  const mo = await (await fetch('/modelos/01/modelo.json')).json(); mo.bytes = 37388256;
  const img = new Image(); img.src = src; try { await img.decode(); } catch { throw new Error('A logo não abriu. Troque a logo em Dados.'); }
  const sug = coresDaLogo(img), m = { img, nome: c.nome, zap: c.wa, insta: c.insta, cidade: c.cidade, frase: marca?.frase || '', cor1: marca?.cor1 || sug[0] || '#1462f0', cor2: marca?.cor2 || sug[1] || '' }; m.cor2 ||= m.cor1;
  const legenda = mo.legenda.replaceAll('[empresa]', c.nome).replace(c.cidade ? '[cidade]' : '📍 [cidade]\n', c.cidade || '').replace(c.wa ? '[whatsapp]' : ': [whatsapp]', c.wa ? c.wa.replace(/^(\d\d)(\d+)(\d{4})$/, '($1) $2-$3') : '');
  v.innerHTML = `${cabeca}<h1>Vídeos prontos</h1><p class="sb">${esc(mo.nome)}</p><div class="pv"><canvas id="pc" width="540" height="960"></canvas><button id="pb" aria-label="Tocar com som"><svg viewBox="0 0 24 24"><path d="M8 5v14l11-7z"/></svg><span>Ver com som</span></button></div><video id="ve" src="/modelos/01/previa.mp4" muted loop playsinline preload="auto" hidden></video>
<div class="cr"><label>Cor principal<input type="color" id="k1" value="${m.cor1}"></label><label>Cor de apoio<input type="color" id="k2" value="${m.cor2}"></label></div><label class="cp">Frase da tela final <small>(se quiser)</small><input id="fr" maxlength="60" autocomplete="off" value="${esc(m.frase)}" placeholder="Energia que nasce no seu telhado."></label>
<p class="er" role="alert"></p><div class="pg" id="bg" hidden><i></i></div><div class="rp" id="ac"><button class="bt" id="mt">Criar vídeo</button></div><div class="lgd" style="margin-top:22px"><h3>Legenda</h3><p class="tx">${esc(legenda)}</p></div><button class="bt s" id="lc" style="margin-top:10px">Copiar legenda</button>`;
  const $ = s => v.querySelector(s), ve = $('#ve'), pt = pintor($('#pc'), true), vivo = () => ve.isConnected; let pronta = false, montando = false, url, adia, vez = 0;
  const refaz = async () => { const n = ++vez, k = await camada(m, mo); if (n === vez && vivo()) { pt.marca(k); pronta = true; suja = true; } }; let suja = true;
  await refaz(); (function gira() { if (!vivo()) { pt.fecha(); ve.pause(); if (url) URL.revokeObjectURL(url); return; } if (pronta && ve.readyState >= 2 && !montando && (!ve.paused || suja)) { suja = false; try { pt.quadro(ve.currentTime, ve); } catch {} } requestAnimationFrame(gira); })();
  ve.play().catch(() => {}); ve.onseeked = ve.onloadeddata = () => suja = true;
  const bo = $('#pb'), rot = t => bo.querySelector('span').textContent = t; bo.onclick = () => { if (ve.muted) { ve.muted = false; ve.currentTime = 0; ve.play().catch(() => diz('Toque de novo para ouvir.')); rot('Pausar'); } else if (ve.paused) { ve.play(); rot('Pausar'); } else { ve.pause(); rot('Continuar'); } bo.classList.add('m'); };
  const volta = () => { if (url) { URL.revokeObjectURL(url); url = null; } if (!montando) { $('#ac').innerHTML = '<button class="bt" id="mt">Criar vídeo</button>'; $('#mt').onclick = cria; } };
  const mudou = () => { clearTimeout(adia); volta(); adia = setTimeout(() => { refaz().catch(e => diz(e.message)); salva({ cor1: m.cor1, cor2: m.cor2, frase: m.frase }).catch(e => diz(e.message)); }, 350); };
  $('#k1').oninput = e => { m.cor1 = e.target.value; mudou(); }; $('#k2').oninput = e => { m.cor2 = e.target.value; mudou(); }; $('#fr').oninput = e => { m.frase = e.target.value.trim(); mudou(); };
  $('#lc').onclick = async () => diz(await copia(legenda) ? 'Legenda copiada.' : 'Não deu para copiar. Tente de novo.');
  async function cria() {
    if (montando) return; montando = true; ve.pause(); rot('Continuar'); const b = $('#mt'), er = $('.er'), bg = $('#bg'), campos = v.querySelectorAll('.cr input,#fr'), t0 = performance.now(); er.textContent = ''; b.disabled = true; bg.hidden = false; campos.forEach(i => i.disabled = true); b.textContent = 'Preparando';
    try {
      const a = await montaVideo(mo, { ...m }, (e, p) => { if (!vivo()) return; b.textContent = e === 'Finalizando' ? e : `${e}: ${Math.round(p * 100)}%`; bg.firstChild.style.width = Math.round((e[0] === 'B' ? p * .3 : .3 + p * .7) * 100) + '%'; }, () => !vivo()); if (!a || !vivo()) return;
      url = URL.createObjectURL(a); const nome = `${c.nome.normalize('NFD').replace(/[^\w ]/g, '').trim() || 'video'} - energia solar.mp4`, arq = new File([a], nome, { type: 'video/mp4' }), manda = navigator.canShare?.({ files: [arq] });
      $('#ac').innerHTML = `<p class="sb">Pronto em ${Math.round((performance.now() - t0) / 1000)} segundos, com ${Math.round(a.size / 1e6)} MB.</p><a class="bt" href="${url}" download="${esc(nome)}">Baixar vídeo</a>${manda ? '<button class="bt s" id="cm">Compartilhar</button>' : ''}`; if (manda) $('#cm').onclick = () => navigator.share({ files: [arq] }).catch(() => {});
    } catch (e) { er.textContent = e.message; if (vivo()) { b.disabled = false; b.textContent = 'Tentar de novo'; } }
    finally { montando = false; if (vivo()) { bg.hidden = true; campos.forEach(i => i.disabled = false); suja = true; } }
  }
  $('#mt').onclick = cria;
}
