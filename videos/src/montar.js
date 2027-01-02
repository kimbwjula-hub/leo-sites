/* Montar e baixar: a tela vai amanhecendo na cor da empresa enquanto o vídeo fica pronto. */
import { $, I, esc, IOS, CEL, salvaArquivo, copia, copiaDiz, diz, Falha } from './comum.js';
const espera = t => new Promise(r => setTimeout(r, t)), mostra = () => document.hidden ? new Promise(r => document.addEventListener('visibilitychange', function f() { if (!document.hidden) { document.removeEventListener('visibilitychange', f); r(); } })) : 0;
let aberta = false; export const montando = () => aberta;
addEventListener('beforeunload', e => { if (aberta) e.preventDefault(); });
/* o: {M, mo, prep, capa, pede(): autorização, nome (arquivo), texto(): post, autor, fim(r): chamado quando salva, falhou(r, porque), ajuda(): manda para o suporte, resta(): linha do fim} */
export async function monta(o) {
  if (aberta) return; const d = document.createElement('dialog'), ab = new AbortController(); let trava, r, url;
  d.className = 'mo'; d.setAttribute('aria-label', 'Preparando o vídeo'); d.innerHTML = `<div class="am"><img alt=""><img alt="" class="luz"><i></i></div><div class="mt"><p class="nu" aria-hidden="true">0%</p><p class="mq"><b>${CEL ? 'Fique nesta tela' : 'Deixe esta aba aberta'}</b><span>Leva cerca de 1 minuto.</span></p><div class="so" role="progressbar" aria-label="Preparando o vídeo" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0"></div><button class="lk">Cancelar</button></div>`;
  if (o.capa) $('.am', d).querySelectorAll('img').forEach(i => i.src = o.capa); document.body.append(d); d.showModal(); aberta = true; const nu = $('.nu', d), bar = $('[role=progressbar]', d), fr = $('.mq span', d); let p0 = 0;
  const conta = k => { const p = Math.max(p0, Math.min(99, Math.round(k * 100))); if (p === p0 && p) return; p0 = p; d.style.setProperty('--p', p); nu.textContent = p + '%'; if (p % 5 === 0) bar.setAttribute('aria-valuenow', p); };
  const tranca = async () => { try { if (!document.hidden) trava = await navigator.wakeLock?.request('screen'); } catch {} }, aovoltar = () => { if (!document.hidden && aberta) tranca(); }; document.addEventListener('visibilitychange', aovoltar); tranca();
  const solta = () => { aberta = false; trava?.release?.().catch(() => {}); document.removeEventListener('visibilitychange', aovoltar); }, fecha = () => { solta(); if (url) setTimeout(() => URL.revokeObjectURL(url), 1e3); d.close(); d.remove(); };
  const desiste = () => { ab.abort(); fecha(); }; $('.lk', d).onclick = desiste; d.addEventListener('cancel', e => { e.preventDefault(); if (!aberta) fecha(); else diz('Ainda está preparando.', 'Parar', desiste); });
  let erro; for (let vez = 0; vez < 3; vez++) {
    try {
      if (vez) { await mostra(); await espera(600); fr.textContent = 'Parou no meio. Tentando de novo.'; p0 = 0; } if (ab.signal.aborted) return; r ||= await o.pede(); const b = await o.M.baixaModelo(o.mo, r.arq, { texto: r.texto, bytes: r.bytes, sinal: ab.signal, conta: k => conta(k * .35) });
      const v = await o.M.montaVideo(o.mo, b, { ...o.prep, selo: '' }, { sinal: ab.signal, conta: k => conta(.35 + k * .64), numero: r.numero, titulo: o.mo.nome, autor: o.autor }); if (ab.signal.aborted) return; solta(); return fim(v);
    } catch (e) { if (ab.signal.aborted || e.name === 'AbortError') return; erro = e; console.error(e); if (e instanceof Falha && !e.rede) break; if (/venceu/.test(e.message)) r = null; }
  }
  solta(); if (erro instanceof Falha && !r) { fecha(); throw erro; } const m = erro instanceof Falha || erro instanceof o.M.Aviso ? erro.message : 'O aparelho não terminou o vídeo.'; o.falhou?.(r, erro.message);
  d.classList.add('er0'); d.innerHTML = `<div class="mt"><h2>Não deu para preparar</h2><p>${esc(m)} ${r ? 'Este vídeo não gasta de novo.' : ''}</p><p class="ap">Feche os outros aplicativos, confira a internet e tente outra vez.</p><div class="pil"><button class="bt m">Tentar de novo</button>${o.ajuda ? '<button class="bt s">Pedir para mandarem pronto</button>' : ''}<button class="lk c">Fechar</button></div></div>`;
  $('.bt.m', d).onclick = () => { fecha(); monta(o).catch(e => diz(e.message)); }; if (o.ajuda) $('.bt.s', d).onclick = o.ajuda; $('.lk', d).onclick = fecha;

  async function fim(v) {
    const arq = new File([v], o.nome, { type: 'video/mp4' }), manda = navigator.canShare?.({ files: [arq] }), so = IOS && manda; url = URL.createObjectURL(v); d.style.setProperty('--p', 100); d.classList.add('ok'); d.setAttribute('aria-label', 'Vídeo pronto'); if (!so) salvaArquivo(v, o.nome); const txt = o.texto?.();
    d.innerHTML = `<div class="pf"><video src="${url}" controls playsinline loop></video></div><div class="mt"><h2 tabindex="-1">${so ? 'Seu vídeo está pronto' : 'Vídeo salvo'}</h2><p>${so ? 'Toque no botão e escolha Salvar vídeo ou Instagram.' : CEL ? 'Ele está na galeria ou em Downloads.' : 'Ele está na pasta Downloads.'}</p><div class="pil">${so ? '<button class="bt m" data-m>Salvar ou postar</button>' : manda ? `<button class="bt m" data-m>${I('manda')}Postar no Instagram</button>` : `<a class="bt m" href="https://www.instagram.com/" target="_blank" rel="noopener">${I('insta')}Abrir o Instagram</a>`}${txt ? `<button class="bt s" data-t>${I('copia')}Copiar texto do post</button>` : ''}<div class="lkk">${so ? '' : '<button class="lk" data-s>Salvar de novo</button>'}<button class="lk" data-f>Fechar</button></div></div></div>`; $('h2', d).focus({ preventScroll: true });
    $('[data-m]', d)?.addEventListener('click', () => { if (txt) copia(txt); navigator.share({ files: [arq] }).then(() => { if (txt) diz('O texto do post já está copiado. É só colar.'); }).catch(e => { if (e.name !== 'AbortError') { salvaArquivo(v, o.nome); diz('Vídeo salvo no aparelho.'); } }); });
    $('[data-t]', d)?.addEventListener('click', () => copiaDiz(txt, 'Texto copiado. Cole na hora de postar.')); $('[data-s]', d)?.addEventListener('click', () => { salvaArquivo(v, o.nome); diz('Vídeo salvo.'); }); $('[data-f]', d).onclick = fecha; const l = await Promise.resolve(o.fim?.(r)).catch(() => ''); if (l && d.isConnected) $('.mt p', d).insertAdjacentHTML('afterend', `<p class="ap">${esc(l)}</p>`); return true;
  }
}
