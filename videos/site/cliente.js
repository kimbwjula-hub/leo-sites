import { fonte, player, copia } from '/player.js';
const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)], v = $('#v');
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const K = location.hash.slice(1), BASE = `/api/c/${K}/arquivo/`, MES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const dia = d => `${+d.slice(8)} de ${MES[+d.slice(5, 7) - 1]}`, quando = t => dia(new Date(t - 108e5).toISOString().slice(0, 10)), R = n => n.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
let D, aberto = 0;
async function api(r, b) {
  let x; try { x = await fetch(`/api/c/${K}${r}`, b ? { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(b) } : { cache: 'no-store' }); } catch { throw new Error('Sem internet. Tente de novo.'); }
  const j = await x.json().catch(() => ({ erro: 'Algo deu errado. Tente de novo.' })); if (!x.ok) throw Object.assign(new Error(j.erro), { fim: x.status === 404 }); return D = j;
}
let tt; const diz = t => { const o = $('#to'); o.textContent = t; o.classList.add('o'); clearTimeout(tt); tt = setTimeout(() => o.classList.remove('o'), 3000); };
const titulo = e => esc(e.nome || 'Vídeo de ' + quando(e.criado));
const miolo = e => { const f = fonte(e, BASE); return `${player(e, BASE)}${e.estado === 'ajuste' ? `<p class="at">Você pediu: ${esc(e.pedido)}</p>` : ''}${e.legenda ? `<div class="lgd"><h3>Legenda</h3><p class="tx">${esc(e.legenda)}</p></div><button class="bt s" data-cl="${e.id}">Copiar legenda</button>` : ''}${f?.baixar ? `<a class="bt s" href="${f.baixar}"${f.tipo === 'arq' ? ' download' : ' target="_blank" rel="noopener"'}>Baixar vídeo</a>` : ''}`; };
const card = e => `<article class="vc"><h2>${titulo(e)}</h2><p class="sb">Enviado em ${quando(e.criado)}</p>${miolo(e)}${e.estado === 'novo' ? `<div class="d2"><button class="bt" data-ok="${e.id}">Aprovar</button><button class="bt s" data-aj="${e.id}">Pedir ajuste</button></div>` : `<button class="lk" data-aj="${e.id}">Mudar o pedido</button>`}</article>`;
const linha = e => `<details class="vd1" data-d="${e.id}"${aberto === e.id ? ' open' : ''}><summary><span><b>${titulo(e)}</b><small>Enviado em ${quando(e.criado)}</small></span><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg></summary><div class="vc">${aberto === e.id ? miolo(e) + pede(e) : ''}</div></details>`;
const pede = e => `<button class="lk" data-aj="${e.id}">Pedir ajuste</button>`;
function pix() {
  const p = D.pix; if (!p) return ''; const venc = p.vence < D.hoje;
  return `<section class="px"><div><h2>Mensalidade</h2><p class="vl">${R(p.valor)}</p><p class="${venc ? 'er' : 'sb'}">${venc ? 'Venceu' : 'Vence'} em ${dia(p.vence)}</p><button class="bt" id="px">Copiar código Pix</button><p class="sb pq2">No app do banco, escolha Pix copia e cola. Quem recebe é ${esc(p.nome)}.</p></div><div id="qr" class="qr" role="img" aria-label="QR code do Pix"></div></section>`;
}
function tela() {
  const novos = D.videos.filter(e => e.estado === 'novo'), aj = D.videos.filter(e => e.estado === 'ajuste'), ok = D.videos.filter(e => e.estado === 'aprovado');
  const perto = D.pix && (new Date(D.pix.vence) - new Date(D.hoje)) / 864e5 <= 5, bloco = (t, l) => l.length ? `<section class="ls"><h2 class="tt">${t}</h2><div class="gv">${l.map(card).join('')}</div></section>` : '';
  document.title = 'Vídeos: ' + D.nome;
  v.innerHTML = `<header class="cb">${D.logo ? `<img class="lo g" src="${BASE}${D.logo}" alt="">` : `<span class="lo g" aria-hidden="true">${esc(D.nome[0].toUpperCase())}</span>`}<div><h1>${esc(D.nome)}</h1><p class="sb" style="margin-top:3px">${novos.length ? `${novos.length} ${novos.length === 1 ? 'vídeo' : 'vídeos'} para aprovar` : 'Seus vídeos'}</p></div></header>${perto ? pix() : ''}${D.videos.length ? '' : '<div class="vz"><h2>Nenhum vídeo ainda</h2><p class="sb">Quando ficar pronto, ele aparece aqui.</p></div>'}${bloco('Para aprovar', novos)}${bloco('Em ajuste', aj)}${ok.length ? `<section class="ls"><h2 class="tt">Aprovados</h2>${ok.map(linha).join('')}</section>` : ''}${perto ? '' : pix()}`;
  $$('details').forEach(d => d.addEventListener('toggle', () => { const c = d.querySelector('.vc'), e = D.videos.find(y => y.id == d.dataset.d); if (d.open && !c.innerHTML) { c.innerHTML = miolo(e) + pede(e); liga(c); } else if (!d.open) c.innerHTML = ''; }));
  liga(v); const b = $('#px'); if (b) b.onclick = async () => diz(await copia(D.pix.codigo) ? 'Código Pix copiado.' : 'Não deu para copiar. Tente de novo.');
  if ($('#qr') && matchMedia('(min-width:760px)').matches) import('/qr.js').then(m => { const q = m.default(0, 'M'); q.addData(D.pix.codigo); q.make(); $('#qr').innerHTML = q.createSvgTag({ cellSize: 4, margin: 0, scalable: true }); }).catch(() => {});
}
function liga(o) {
  const cada = (n, f) => o.querySelectorAll(`[data-${n}]`).forEach(b => b.onclick = () => f(D.videos.find(e => e.id == b.getAttribute('data-' + n)), b));
  cada('cl', async e => diz(await copia(e.legenda) ? 'Legenda copiada.' : 'Não deu para copiar. Tente de novo.'));
  cada('ok', async (e, b) => { b.disabled = true; try { await api('/aprovar', { video: e.id }); aberto = e.id; tela(); $(`[data-d="${e.id}"]`)?.scrollIntoView({ block: 'center' }); diz('Vídeo aprovado.'); } catch (x) { b.disabled = false; diz(x.message); } });
  cada('aj', e => {
    const d = $('#fo'); d.innerHTML = `<h2>O que você quer mudar?</h2><label class="cp"><span hidden>Pedido</span><textarea id="pd" maxlength="1000" placeholder="Trocar a música, corrigir o telefone">${esc(e.pedido)}</textarea></label><p class="er" role="alert"></p><div class="rp"><button class="bt" id="lo">Enviar pedido</button><button class="lk" id="vo">Voltar</button></div>`; d.showModal();
    $('#vo').onclick = () => d.close(); $('#lo').onclick = async ev => { const b = ev.currentTarget; b.disabled = true; try { await api('/ajuste', { video: e.id, pedido: $('#pd').value }); d.close(); aberto = 0; tela(); diz('Pedido enviado.'); } catch (x) { b.disabled = false; $('#fo .er').textContent = x.message; } };
  });
}
async function abre() { try { await api(''); tela(); } catch (e) { v.innerHTML = `<div class="vz"><h2>${esc(e.message)}</h2>${e.fim ? '' : '<p class="sb"></p><button class="bt" id="dn">Tentar de novo</button>'}</div>`; const b = $('#dn'); if (b) b.onclick = abre; } }
addEventListener('hashchange', () => location.reload()); abre();
