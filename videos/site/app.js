import { abreImagem } from '/imagem.js';
import { vigia } from '/nova.js';
import { player, copia } from '/player.js';
import { sobeVideo, mimeV } from '/envia.js';
const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)], v = $('#v');
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const P = { mais: '<path d="M12 5v14M5 12h14"/>', men: '<path d="M5 12h14"/>', vol: '<path d="m14.500 5-7 7 7 7"/>', dir: '<path d="m9.500 5 7 7-7 7"/>', x: '<path d="m6 6 12 12M18 6 6 18"/>', zap: '<path d="M4 20l1.200-4.200A8 8 0 1 1 8.300 18.900z"/>', ins: '<rect x="4" y="4" width="16" height="16" rx="5"/><circle cx="12" cy="12" r="3.600"/><path d="M16.700 7.300h.01"/>', foto: '<rect x="3.500" y="5" width="17" height="14" rx="3"/><circle cx="9" cy="10" r="1.600"/><path d="m4.500 17 5-4.500 3.500 3 3-2.500 4 3.500"/>', link: '<path d="M10 14a4 4 0 0 0 5.700 0l3-3A4 4 0 0 0 13 5.300l-1 1M14 10a4 4 0 0 0-5.700 0l-3 3A4 4 0 0 0 11 18.700l1-1"/>', play: '<path d="M8 5.500v13l10.500-6.500z"/>', ok: '<path d="m5 12.500 4.800 4.800L19.500 7.500"/>' };
const I = n => `<svg viewBox="0 0 24 24" aria-hidden="true">${P[n]}</svg>`;
const R = n => n.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', minimumFractionDigits: n % 1 ? 2 : 0 }), MES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const dia = d => `${+d.slice(8)} de ${MES[+d.slice(5, 7) - 1]}`, quando = t => dia(new Date(t - 108e5).toISOString().slice(0, 10)), tel = w => w ? `(${w.slice(0, 2)}) ${w.slice(2, -4)}-${w.slice(-4)}` : '', q = (n, s, p = s + 's') => `${n} ${n === 1 ? s : p}`;
const maisMes = d => { const [a, m, x] = d.split('-').map(Number), u = new Date(Date.UTC(a, m + 1, 0)).getUTCDate(); return new Date(Date.UTC(a, m, Math.min(x, u))).toISOString().slice(0, 10); };
let L = [], HOJE = '', VID = false, PIX = false, F = null, aba = 'videos', novo = null;
const ENV = e => e.estado === 'ajuste' ? `<small class="aj">Pediu ajuste: ${esc(e.pedido)}</small>` : e.estado === 'aprovado' ? '<small class="ok">Aprovado</small>' : `<small>${e.arquivo || e.url ? 'Esperando o cliente aprovar' : 'Entregue em ' + quando(e.criado)}</small>`;
const total = c => c.videos + c.sobra, falta = c => Math.max(0, total(c) - c.feitos), atraso = c => c.ativa && c.vence < HOJE;

async function api(rota, b) {
  let r; try { r = await fetch('/api/' + rota, b ? { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(b) } : { cache: 'no-store' }); } catch { throw new Error('Sem internet. Tente de novo.'); }
  const j = await r.json().catch(() => ({ erro: 'Algo deu errado. Tente de novo.' })); if (!r.ok) { if (j.sair) entrar(); throw new Error(j.erro); }
  if (j.l) { L = j.l; HOJE = j.hoje; VID = j.video; PIX = j.pix; } if (j.id && j.entregas) F = { ...j, c: j.l.find(c => c.id === j.id) }; return j;
}
let tt; function diz(t, des) { const o = $('#to'); o.textContent = t; if (des) { const b = document.createElement('button'); b.textContent = 'Desfazer'; b.onclick = () => { o.classList.remove('o'); des(); }; o.append(b); } o.classList.add('o'); clearTimeout(tt); tt = setTimeout(() => o.classList.remove('o'), des ? 6000 : 3000); }
/* roda uma ação com o botão travado e mostra o erro perto dele */
async function faz(b, f, er) { if (b) b.disabled = true; if (er) er.textContent = ''; try { return await f(); } catch (e) { if (er?.isConnected) er.textContent = e.message; else diz(e.message); } finally { if (b) b.disabled = false; } }
const vai = h => { if (location.hash === h) rota(); else location.hash = h; }, volta = (h, t = 'Voltar') => `<a class="vt" href="${h}">${I('vol')}${t}</a>`;
const logo = (c, g = '') => c.logo ? `<img class="lo ${g}" src="/api/arquivo/${c.logo}" alt="">` : `<span class="lo ${g}" aria-hidden="true">${esc(c.nome[0]?.toUpperCase())}</span>`;
const barra = c => { const t = total(c); return t > 31 ? '' : `<div class="ba" aria-hidden="true">${Array.from({ length: t }, (_, i) => `<i${i < c.feitos ? ' class="k"' : ''}></i>`).join('')}</div>`; };
function tela(h, lg) { v.className = lg ? 'lg' : ''; v.innerHTML = h; scrollTo(0, 0); }
function folha(h) { const d = $('#fo'); d.innerHTML = h; if (!d.open) d.showModal(); $$('#fo [data-x]').forEach(b => b.onclick = () => d.close()); return d; }
$('#fo').addEventListener('click', e => { if (e.target === e.currentTarget) e.currentTarget.close(); });

/* ---------- entrada ---------- */
function entrar() {
  const cv = new URLSearchParams(location.search).get('convite'); $$('dialog[open]').forEach(d => d.close());
  tela(`<form class="ent"><h1>${cv ? 'Crie a sua senha' : 'Entrar'}</h1><p class="sb">${cv ? 'Você vai usar esta senha para entrar aqui.' : 'Clientes e assinaturas de vídeo'}</p><input name="username" autocomplete="username" value="Nitro Vídeos" hidden><label class="cp">Senha<input type="password" id="s1" autocomplete="${cv ? 'new-password' : 'current-password'}" required></label>${cv ? '<label class="cp">Repita a senha<input type="password" id="s2" autocomplete="new-password" required></label>' : ''}<p class="er" role="alert"></p><div class="rp"><button class="bt">${cv ? 'Criar senha' : 'Entrar'}</button></div></form>`);
  $('.ent').onsubmit = e => { e.preventDefault(); const er = $('.er'), s = $('#s1').value; if (cv && s !== $('#s2').value) return er.textContent = 'As senhas não estão iguais.';
    faz($('.ent .bt'), async () => { await api(cv ? 'criar-senha' : 'entrar', { senha: s, convite: cv }); if (cv) history.replaceState(null, '', '/'); await rota(); }, er); };
}

/* ---------- início ---------- */
function inicio() {
  F = null; const at = L.filter(c => c.ativa), pa = L.filter(c => !c.ativa), f = at.reduce((a, c) => a + falta(c), 0);
  at.sort((a, b) => (b.pedidos > 0) - (a.pedidos > 0) || atraso(b) - atraso(a) || (falta(b) > 0) - (falta(a) > 0) || a.vence.localeCompare(b.vence));
  const li = c => `<a class="cl" href="#c/${c.id}">${logo(c)}<span class="n"><b>${esc(c.nome)}</b>${!c.ativa ? '<small>Assinatura pausada</small>' : `${c.pedidos ? `<small class="ve">Pediu ajuste em ${q(c.pedidos, 'vídeo')}</small>` : ''}${atraso(c) ? `<small class="ve">Pagamento venceu dia ${c.vence.slice(8)}/${c.vence.slice(5, 7)}</small>` : ''}<small${falta(c) ? '' : ' class="ok"'}>${falta(c) ? `${c.feitos} de ${q(total(c), 'vídeo entregue', 'vídeos entregues')}` : 'Tudo entregue este mês'}</small>${barra(c)}`}</span>${I('dir')}</a>`;
  tela(`<div class="tp"><h1>Clientes</h1>${L.length ? `<a class="bt" href="#novo">${I('mais')}Novo</a>` : ''}</div>${L.length ? `<section class="rs"><div class="g"><b>${f}</b><span>${f === 1 ? 'vídeo' : 'vídeos'}<br>para entregar</span></div><div><b>${at.length}</b><span>${at.length === 1 ? 'assinatura ativa' : 'assinaturas ativas'}</span></div><div><b>${R(at.reduce((a, c) => a + c.preco, 0))}</b><span>por mês</span></div></section><div class="gl">${at.map(li).join('')}</div>${pa.length ? `<div class="ls"><h2>Pausados</h2><div class="gl">${pa.map(li).join('')}</div></div>` : ''}` : `<div class="vz"><h2>Nenhum cliente ainda</h2><p class="sb">Cadastre o primeiro para começar.</p><a class="bt" href="#novo">Cadastrar cliente</a></div>`}<a class="bt s" href="/estudio" style="margin-top:28px">Subir modelo de vídeo</a><a class="bt s" href="#pix" style="margin-top:10px">${PIX ? 'Meu Pix' : 'Cadastrar meu Pix'}</a><button class="lk pq" id="sai">Sair</button>`, 1);
  $('#sai').onclick = e => faz(e.currentTarget, async () => { await api('sair', {}); entrar(); });
}

/* ---------- campos ---------- */
const inp = (id, r, val, x = '', op) => `<label class="cp">${r}${op ? ' <small>(se quiser)</small>' : ''}<input id="${id}" value="${esc(val)}" ${x}></label>`;
const cDados = c => `<label class="lg0"><span id="lgv">${c.dlogo ? `<img class="lo g" src="${c.dlogo}" alt="">` : c.logo ? logo(c, 'g') : `<span class="lo g">${I('foto')}</span>`}</span><b id="lgt">${c.logo || c.dlogo ? 'Trocar logo' : 'Colocar logo'}</b><input type="file" accept="image/*" id="lg"></label>${inp('no', 'Nome da empresa', c.nome, 'autocomplete="off" maxlength="60"')}${inp('ra', 'Ramo', c.ramo, 'autocomplete="off" maxlength="60" placeholder="Energia solar"', 1)}${inp('wa', 'WhatsApp', tel(c.wa || ''), 'type="tel" inputmode="numeric" autocomplete="off" placeholder="(77) 90000-0000"', 1)}${inp('ig', 'Instagram', c.insta ? '@' + c.insta.replace(/^@/, '') : '', 'autocomplete="off" autocapitalize="none" spellcheck="false" placeholder="@empresa"', 1)}${inp('ci', 'Cidade', c.cidade, 'autocomplete="off" maxlength="60"', 1)}<p class="er" role="alert"></p>`;
function ligaDados(c) {
  $('#wa').oninput = e => { const d = e.target.value.replace(/\D/g, '').replace(/^55(?=\d{10})/, '').slice(0, 11); if (e.inputType?.startsWith('delete')) return; e.target.value = d.length > 6 ? `(${d.slice(0, 2)}) ${d.slice(2, d.length > 10 ? 7 : 6)}-${d.slice(d.length > 10 ? 7 : 6)}` : d.length > 2 ? `(${d.slice(0, 2)}) ${d.slice(2)}` : d; };
  $('#lg').onchange = e => { const a = e.target.files[0]; e.target.value = ''; if (a) faz(null, async () => { const k = await abreImagem(a, 700); c.dlogo = k.toDataURL('image/png'); if (c.dlogo.length > 88e4) c.dlogo = k.toDataURL('image/jpeg', .9); $('#lgv').innerHTML = `<img class="lo g" src="${c.dlogo}" alt="">`; $('#lgt').textContent = 'Trocar logo'; }, $('.er')); };
}
const leDados = c => Object.assign(c, { nome: $('#no').value.trim(), ramo: $('#ra').value.trim(), wa: $('#wa').value.replace(/\D/g, ''), insta: $('#ig').value.trim(), cidade: $('#ci').value.trim() });
/* os planos que ele já usa viram atalho */
const usados = () => [...new Map(L.map(c => [c.videos + '|' + c.preco, c])).values()].slice(0, 4);
const cPlano = c => `${usados().length ? `<div class="us">${usados().map(u => `<button type="button" data-u="${u.videos}|${u.preco}">${q(u.videos, 'vídeo')}, ${R(u.preco)}</button>`).join('')}</div>` : ''}<div class="cp"><label for="vi">Vídeos por mês</label><div class="st"><button type="button" data-s="-1" aria-label="Menos">${I('men')}</button><input id="vi" type="number" inputmode="numeric" min="1" max="200" value="${c.videos}"><button type="button" data-s="1" aria-label="Mais">${I('mais')}</button></div></div>${inp('pr', 'Valor por mês', c.preco === '' || c.preco == null ? '' : String(c.preco).replace('.', ','), 'inputmode="decimal" autocomplete="off" placeholder="R$ 0"')}<label class="cp">Próximo pagamento<input id="vc" type="date" value="${c.vence}"></label><p class="er" role="alert"></p>`;
function ligaPlano() { $$('[data-s]').forEach(b => b.onclick = () => $('#vi').value = Math.max(1, Math.min(200, (+$('#vi').value || 0) + +b.dataset.s))); $$('[data-u]').forEach(b => b.onclick = () => { const [n, p] = b.dataset.u.split('|'); $('#vi').value = n; $('#pr').value = p.replace('.', ','); }); }
function lePlano(c) { const p = $('#pr').value.replace(/[^\d,.]/g, ''); return Object.assign(c, { videos: +$('#vi').value, preco: p === '' ? '' : +(p.includes(',') ? p.replace(/\./g, '').replace(',', '.') : p.replace(/\.(?=\d{3}(\D|$))/g, '')), vence: $('#vc').value }); }

/* ---------- novo cliente: dados, plano, materiais ---------- */
const passo = n => `<div class="ps" role="img" aria-label="Passo ${n} de 3">${[1, 2, 3].map(i => `<i${i <= n ? ' class="k"' : ''}></i>`).join('')}</div>`;
function novo1() {
  novo ??= { nome: '', videos: 8, preco: '', vence: maisMes(HOJE), info: '' };
  tela(volta('#', 'Clientes') + passo(1) + '<h1>Novo cliente</h1>' + cDados(novo) + '<div class="rp"><button class="bt" id="ok">Continuar</button></div>'); ligaDados(novo);
  $('#ok').onclick = () => { leDados(novo); const er = $('.er'); if (novo.nome.length < 2) return er.textContent = 'Escreva o nome da empresa.'; if (novo.wa && !/^[1-9]\d{9,10}$/.test(novo.wa)) return er.textContent = 'Escreva o WhatsApp com o DDD.'; vai('#novo/plano'); };
}
function novo2() {
  if (!novo?.nome) return vai('#novo');
  tela(volta('#novo') + passo(2) + `<h1>Assinatura</h1><p class="sb">${esc(novo.nome)}</p>` + cPlano(novo) + '<div class="rp"><button class="bt" id="ok">Salvar cliente</button></div>'); ligaPlano();
  $('#ok').onclick = e => { lePlano(novo); faz(e.currentTarget, async () => { const { dlogo, ...b } = novo, j = await api('criar', { ...b, logo: dlogo }); novo = null; history.replaceState(null, '', '#novo/' + j.id); novo3(); }, $('.er')); };
}
function novo3() {
  const c = F.c; tela(passo(3) + `<h1>Materiais</h1><p class="sb">${esc(c.nome)} já está salvo. Coloque o que você tiver agora.</p>` + cMat() + `<label class="cp">Informações da empresa<textarea id="inf" maxlength="4000" placeholder="O que ela faz, diferencial, promoção, jeito de falar">${esc(c.info)}</textarea></label><p class="er" role="alert"></p><div class="rp"><button class="bt" id="ok">Concluir</button></div>`); const txt = () => $('#inf').value; ligaMat(() => { const t = txt(); novo3(); $('#inf').value = t; });
  $('#ok').onclick = e => faz(e.currentTarget, async () => { if (txt().trim() !== c.info) await api('info', { id: c.id, info: txt() }); aba = 'videos'; history.replaceState(null, '', '#c/' + c.id); cliente(); diz('Cliente cadastrado.'); }, $('.er'));
}

/* ---------- materiais ---------- */
const cMat = () => { const l = F.mat.filter(a => a.tipo === 'link'), g = F.mat.filter(a => a.tipo !== 'link'); return `<div class="gd">${g.map(a => `<button data-ar="${a.id}" class="${a.tipo === 'video' ? 'vd' : ''}" aria-label="Abrir ${esc(a.nome || a.tipo)}">${a.tipo === 'video' ? I('play') : `<img src="/api/mini/${a.id}" alt="" loading="lazy">`}</button>`).join('')}</div><div class="d2"><label class="bt s">${I('foto')}<span id="upt">${VID ? 'Fotos e vídeos' : 'Fotos'}</span><input type="file" accept="image/*${VID ? ',video/*' : ''}" multiple id="up"></label><button class="bt s" id="lk">${I('link')}Link</button></div>${l.length ? `<div class="ls">${l.map(a => `<div class="li">${I('link')}<span><a href="${esc(a.url)}" target="_blank" rel="noopener noreferrer"><b>${esc(a.nome)}</b><small>${esc(new URL(a.url).hostname.replace(/^www\./, ''))}</small></a></span><button class="x" data-tm="${a.id}" aria-label="Tirar ${esc(a.nome)}">${I('x')}</button></div>`).join('')}</div>` : ''}`; };
const reduz = (k, max, ql) => { const e = Math.min(1, max / Math.max(k.width, k.height)), c = document.createElement('canvas'); c.width = Math.round(k.width * e) || 1; c.height = Math.round(k.height * e) || 1; const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.imageSmoothingQuality = 'high'; x.drawImage(k, 0, 0, c.width, c.height); return c.toDataURL('image/jpeg', ql); };
let subindo = false;
function ligaMat(de) {
  const id = F.c.id, atual = async () => { await api('cliente?id=' + id); de(); };
  $('#up').onchange = async e => {
    const fs = [...e.target.files]; e.target.value = ''; if (!fs.length || subindo) return; subindo = true; const inp = e.target, t = $('#upt'); inp.disabled = true; let n = 0, erro = '';
    for (const f of fs) { if (t.isConnected) t.textContent = `Enviando ${++n} de ${fs.length}`;
      try {
        if (mimeV(f)) { if (!VID) throw new Error('Para vídeo, use o botão Link por enquanto.'); await sobeVideo(api, f, id, 'video', p => { if (t.isConnected) t.textContent = `Enviando ${n} de ${fs.length}: ${p}%`; }); }
        else { const k = await abreImagem(f, 2200); let d; for (const [m, ql] of [[2200, .86], [1800, .8], [1400, .75], [1100, .7]]) { d = reduz(k, m, ql); if (d.length < 175e4) break; } await api('foto', { id, nome: f.name, dado: d, mini: reduz(k, 340, .72) }); }
      } catch (x) { erro = x.message; } }
    subindo = false; if (F?.c.id !== id || !inp.isConnected) return; await faz(null, atual); diz(erro || (fs.length > 1 ? 'Materiais salvos.' : 'Material salvo.'));
  };
  $('#lk').onclick = () => { const d = folha(`<h2>Adicionar link</h2><p class="sb">Pasta do Drive, vídeo ou site.</p>${inp('lu', 'Link', '', 'type="url" inputmode="url" autocapitalize="none" placeholder="https://"')}${inp('ln', 'Nome', '', 'maxlength="80" placeholder="Vídeos da obra"', 1)}<p class="er" role="alert"></p><div class="rp"><button class="bt" id="lo">Salvar</button><button class="lk" data-x>Voltar</button></div>`); $('#lo').onclick = e => faz(e.currentTarget, async () => { await api('link', { id, url: $('#lu').value, nome: $('#ln').value }); d.close(); de(); }, $('#fo .er')); };
  const tira = a => { const d = folha(`<h2>Tirar este material?</h2><p class="sb">Ele sai do cadastro e não volta.</p><div class="rp"><button class="bt r" id="lo">Tirar</button><button class="lk" data-x>Voltar</button></div>`); $('#lo').onclick = e => faz(e.currentTarget, async () => { await api('tirar-material', { id, arquivo: a }); d.close(); $('#ve').close(); de(); }); };
  $$('[data-tm]').forEach(b => b.onclick = () => tira(b.dataset.tm));
  $$('[data-ar]').forEach(b => b.onclick = () => { const a = F.mat.find(y => y.id === b.dataset.ar), d = $('#ve'), u = '/api/arquivo/' + a.id; d.innerHTML = `<button class="vt" data-f>${I('vol')}Voltar</button>${a.tipo === 'video' ? `<video src="${u}" controls playsinline></video>` : `<img src="${u}" alt="${esc(a.nome)}">`}<div class="d2"><a class="bt" href="${u}?baixar" download>Baixar</a><button class="bt s" id="ta">Tirar</button></div>`; d.showModal(); $('#ve [data-f]').onclick = () => d.close(); $('#ta').onclick = () => tira(a.id); });
}
$('#ve').addEventListener('close', () => $('#ve').innerHTML = '');

/* ---------- cliente ---------- */
const ABAS = [['videos', 'Vídeos'], ['plano', 'Assinatura'], ['mat', 'Materiais'], ['dados', 'Dados']];
const corpo = {
  videos(c) {
    const f = falta(c), a = c.feitos - total(c), ag = F.entregas.filter(e => e.ciclo === c.vence), an = F.entregas.filter(e => e.ciclo !== c.vence), li = e => `<a class="li v" href="#c/${c.id}/video/${e.id}"><span><b>${esc(e.nome || 'Vídeo de ' + quando(e.criado))}</b>${ENV(e)}</span>${I('dir')}</a>`;
    return `<section class="g1"><div class="gr"><b>${f}</b><span>${f === 1 ? 'vídeo para entregar' : f ? 'vídeos para entregar' : 'Tudo entregue'}<small>${c.feitos} de ${total(c)} até ${dia(c.vence)}${a > 0 ? `, ${a} a mais` : ''}</small></span></div>${barra(c)}<a class="bt" href="#c/${c.id}/video">Enviar vídeo</a><a class="bt s" href="#c/${c.id}/pronto">Vídeos prontos</a><button class="bt s" id="ar">Área do cliente</button></section>${c.sobra ? `<p class="sb" style="margin-top:14px">${q(c.videos, 'vídeo')} do plano e ${c.sobra} que ${c.sobra === 1 ? 'ficou' : 'ficaram'} do mês passado.</p>` : ''}${ag.length ? `<div class="ls"><h2>Deste mês</h2>${ag.map(li).join('')}</div>` : ''}${an.length ? `<div class="ls"><h2>Meses anteriores</h2>${an.map(li).join('')}</div>` : ''}`;
  },
  plano(c) { return `${!c.ativa ? '<p class="at">Assinatura pausada. Ela não conta no total.</p>' : atraso(c) ? `<p class="at">O pagamento venceu em ${dia(c.vence)}.</p>` : ''}<div class="li"><span>Vídeos por mês</span><strong>${c.videos}</strong></div><div class="li"><span>Valor</span><strong>${R(c.preco)}</strong></div><div class="li"><span>Próximo pagamento</span><strong>${dia(c.vence)}</strong></div><div class="rp">${c.ativa ? '<button class="bt" id="re">Recebi o pagamento</button>' : '<button class="bt" id="pa">Voltar assinatura</button>'}<button class="bt s" id="mp">Mudar assinatura</button>${c.ativa ? '<button class="lk" id="pa" style="margin-top:8px">Pausar assinatura</button>' : ''}</div>${F.pagos.length ? `<div class="ls"><h2>Pagamentos recebidos</h2>${F.pagos.map(p => `<div class="li"><span><b>${R(p.valor)}</b><small>Venceu em ${dia(p.ciclo)}</small></span><small>${quando(p.criado)}</small></div>`).join('')}</div>` : ''}`; },
  mat: () => `${F.mat.length ? '' : '<h2>Nenhum material ainda</h2><p class="sb">Coloque as fotos das obras, da equipe e da loja.</p>'}${cMat()}`,
  dados(c) { return `<div class="d2" style="margin-bottom:12px">${c.wa ? `<a class="bt s" href="https://wa.me/55${c.wa}" target="_blank" rel="noopener">${I('zap')}WhatsApp</a>` : ''}${c.insta ? `<a class="bt s" href="https://www.instagram.com/${esc(c.insta)}/" target="_blank" rel="noopener">${I('ins')}Instagram</a>` : ''}</div>${[['Ramo', c.ramo], ['WhatsApp', tel(c.wa)], ['Instagram', c.insta && '@' + c.insta], ['Cidade', c.cidade]].map(x => `<div class="li"><span>${x[0]}</span><strong>${esc(x[1]) || 'Falta colocar'}</strong></div>`).join('')}<div class="rp"><button class="bt" id="ed">Mudar dados</button></div><div class="ls"><h2 style="margin-bottom:12px">Informações da empresa</h2>${c.info ? `<p class="tx">${esc(c.info)}</p>` : ''}<button class="bt s" id="in">${c.info ? 'Mudar informações' : 'Escrever informações'}</button></div><button class="lk r pq" id="ap">Apagar cliente</button>`; }
};
function cliente() {
  const c = F.c, id = c.id;
  tela(volta('#', 'Clientes') + `<header class="cb">${logo(c, 'g')}<div><h1>${esc(c.nome)}</h1>${c.cidade ? `<p class="sb" style="margin-top:3px">${esc(c.cidade)}</p>` : ''}</div></header><div class="ab" role="tablist">${ABAS.map(a => `<button role="tab" data-ab="${a[0]}" aria-selected="${a[0] === aba}">${a[1]}</button>`).join('')}</div><div role="tabpanel">${corpo[aba](c)}</div>`);
  $$('[data-ab]').forEach(b => b.onclick = () => { aba = b.dataset.ab; const y = $('.ab').scrollLeft; cliente(); $('.ab').scrollLeft = y; });
  const on = (s, f) => { const b = $(s); if (b) b.onclick = f; }, seg = f => async () => faz(null, async () => { await f(); cliente(); });
  if (aba === 'mat') ligaMat(cliente);
  on('#ar', () => areaCli(c));
  on('#re', () => { const f = falta(c), nv = dia(maisMes(c.vence)), d = folha(`<h2>Recebeu ${R(c.preco)}?</h2><p class="sb">Começa um mês novo, até ${nv}.${f ? ` ${f === 1 ? 'Ficou 1 vídeo sem entregar.' : `Ficaram ${f} vídeos sem entregar.`}` : ''}</p><p class="er" role="alert"></p><div class="rp">${f ? `<button class="bt" data-r="1">Recebi, somar ${f === 1 ? 'o que faltou' : 'os que faltaram'}</button><button class="bt s" data-r="0">Recebi, começar do zero</button>` : '<button class="bt" data-r="0">Recebi</button>'}<button class="lk" data-x>Voltar</button></div>`); $$('[data-r]').forEach(b => b.onclick = () => faz(b, async () => { await api('recebi', { id, vence: c.vence, somar: b.dataset.r === '1' }); d.close(); cliente(); diz('Pagamento marcado.', seg(() => api('desfazer-pagamento', { id }))); }, $('#fo .er'))); });
  on('#pa', () => c.ativa ? (d => $('#lo').onclick = e => faz(e.currentTarget, async () => { await api('ativa', { id, ativa: false }); d.close(); cliente(); diz('Assinatura pausada.'); }))(folha(`<h2>Pausar assinatura?</h2><p class="sb">Ela deixa de contar no total. O cadastro continua salvo.</p><div class="rp"><button class="bt" id="lo">Pausar</button><button class="lk" data-x>Voltar</button></div>`)) : faz($('#pa'), async () => { await api('ativa', { id, ativa: true }); cliente(); diz('Assinatura ativa.'); }));
  on('#mp', () => vai(`#c/${id}/plano`)); on('#ed', () => vai(`#c/${id}/dados`)); on('#in', () => vai(`#c/${id}/info`));
  on('#ap', () => { const d = folha(`<h2>Apagar ${esc(c.nome)}?</h2><p class="sb">Some tudo: dados, materiais e pagamentos. Não tem volta. Para parar um tempo, use Pausar em Assinatura.</p>${inp('cn', 'Escreva o nome da empresa', '', 'autocomplete="off"')}<p class="er" role="alert"></p><div class="rp"><button class="bt r" id="lo">Apagar</button><button class="lk" data-x>Voltar</button></div>`); $('#lo').onclick = e => faz(e.currentTarget, async () => { await api('apagar', { id, nome: $('#cn').value }); d.close(); vai('#'); diz('Cliente apagado.'); }, $('#fo .er')); });
}
/* ---------- vídeo do cliente ---------- */
const linkCli = c => `${location.origin}/cliente#${c.chave}`, zap = (c, t) => `https://wa.me/${c.wa ? '55' + c.wa : ''}?text=${encodeURIComponent(t)}`;
function areaCli(c, novoV) {
  const u = linkCli(c), t = novoV ? `Oi! Tem vídeo novo para você ver e aprovar. A legenda já está junto:\n${u}` : `Oi! Aqui ficam os seus vídeos, com a legenda pronta para copiar:\n${u}`;
  folha(`<h2>${novoV ? 'Vídeo salvo' : 'Área do cliente'}</h2><p class="sb">${novoV ? 'Avise o cliente. O link é sempre o mesmo.' : 'O cliente entra por este link, sem senha. Mande só para ele.'}${PIX ? '' : ' Para ele pagar por lá, cadastre o seu Pix na tela de clientes.'}</p><div class="rp"><a class="bt" href="${esc(zap(c, t))}" target="_blank" rel="noopener">${I('zap')}${novoV ? 'Avisar no WhatsApp' : 'Mandar no WhatsApp'}</a><button class="bt s" id="cp">Copiar link</button><a class="bt s" href="${u}" target="_blank" rel="noopener">Ver como o cliente</a><button class="lk" data-x>Fechar</button></div>`);
  $('#cp').onclick = async e => { const b = e.currentTarget; b.textContent = await copia(u) ? 'Link copiado' : 'Não deu para copiar'; };
}
function videoCli(eid) {
  const c = F.c, id = c.id, e = eid ? F.entregas.find(y => y.id === eid) : null; if (eid && !e) return vai('#c/' + id); let arq = null, pronto = null;
  tela(volta('#c/' + id) + `<h1>${e ? 'Vídeo' : 'Enviar vídeo'}</h1><p class="sb">${esc(c.nome)}</p>${e?.estado === 'ajuste' ? `<p class="at" style="margin-top:16px">Pediu ajuste: ${esc(e.pedido)}</p>` : ''}<div id="pv" style="margin-top:18px">${e ? player(e, '/api/arquivo/') : ''}</div>${VID ? `<label class="bt s" style="margin-top:12px">${I('play')}<span id="vt">${e && (e.arquivo || e.url) ? 'Trocar vídeo' : 'Escolher vídeo'}</span><input type="file" accept="video/*" id="vf"></label><div class="pg" id="pg" hidden><i></i></div>` : ''}${inp('vu', VID ? 'Ou cole o link' : 'Link do vídeo', e?.url || '', 'type="url" inputmode="url" autocapitalize="none" autocomplete="off" placeholder="https://"')}<p class="sb">No Drive, deixe o vídeo como “qualquer pessoa com o link”.</p>${inp('nv', 'Nome do vídeo', e?.nome, 'maxlength="80" autocomplete="off" placeholder="Obra pronta"', 1)}<label class="cp">Legenda <small>(o cliente copia)</small><textarea id="lgx" maxlength="3000">${esc(e?.legenda)}</textarea></label><p class="er" role="alert"></p><div class="rp"><button class="bt" id="ok">${e ? 'Salvar' : 'Enviar para o cliente'}</button></div>${e ? '<button class="lk r pq" id="tv">Tirar vídeo</button>' : ''}`);
  let mostra; if (VID) $('#vf').onchange = ev => {
    const a = ev.target.files[0]; ev.target.value = ''; if (!a) return; const er = $('.er'); er.textContent = '';
    if (!/\/(mp4|quicktime|webm)$/.test(mimeV(a))) return er.textContent = 'Esse formato não serve. Escolha o vídeo em MP4.'; if (a.size > 1e9) return er.textContent = 'O vídeo passou de 1 GB. Cole o link dele.';
    arq = a; pronto = null; $('#vu').value = ''; $('#vt').textContent = 'Trocar vídeo'; if (mostra) URL.revokeObjectURL(mostra); mostra = URL.createObjectURL(a); $('#pv').innerHTML = `<div class="pl"><video src="${mostra}#t=0.1" controls playsinline preload="metadata"></video></div>`;
  };
  $('#vu').oninput = () => { if ($('#vu').value.trim()) { arq = pronto = null; } };
  $('#ok').onclick = ev => {
    if (subindo) return; const b = ev.currentTarget, er = $('.er'), url = $('#vu').value.trim(); if (!arq && !url && !(e && (e.arquivo || !e.url))) return er.textContent = VID ? 'Escolha o vídeo ou cole o link dele.' : 'Cole o link do vídeo.';
    faz(b, async () => {
      const t = b.textContent, nv = $('#nv'), lx = $('#lgx'); subindo = true;
      try {
        if (arq && !pronto) { $('#pg').hidden = false; pronto = await sobeVideo(api, arq, id, 'entrega', p => { if (b.isConnected) { b.textContent = `Enviando ${p}%`; $('#pg i').style.width = p + '%'; } }); }
        const g = F; await api('entregar', { id, entrega: e?.id, nome: nv.value, legenda: lx.value, arquivo: pronto, url: arq ? '' : url }); if (!b.isConnected) { if (g && g.c.id !== id) F = g; diz('Vídeo enviado.'); }
      } finally { subindo = false; if (b.isConnected) { b.textContent = t; if ($('#pg')) $('#pg').hidden = true; } }
      if (!b.isConnected) return; const avisa = !e || arq || url !== (e.url || '') || e.estado === 'ajuste'; aba = 'videos'; history.replaceState(null, '', '#c/' + id); cliente(); if (avisa) areaCli(F.c, 1); else diz('Salvo.');
    }, er);
  };
  if (e) $('#tv').onclick = () => { const d = folha(`<h2>Tirar este vídeo?</h2><p class="sb">Ele some daqui e da área do cliente. Não tem volta.</p><p class="er" role="alert"></p><div class="rp"><button class="bt r" id="lo">Tirar</button><button class="lk" data-x>Voltar</button></div>`); $('#lo').onclick = ev => faz(ev.currentTarget, async () => { await api('tirar-entrega', { id, entrega: e.id }); d.close(); history.replaceState(null, '', '#c/' + id); cliente(); diz('Vídeo tirado.'); }, $('#fo .er')); };
}

/* ---------- vídeos prontos com a marca do cliente ---------- */
async function prontos() {
  const c = F.c, id = c.id, cabeca = volta('#c/' + id); if (!c.logo) return tela(cabeca + `<h1>Vídeos prontos</h1><p class="sb">Coloque a logo de ${esc(c.nome)} para ver os vídeos com a marca dele.</p><div class="rp"><a class="bt" href="#c/${id}/dados">Colocar logo</a></div>`);
  tela(cabeca + '<h1>Vídeos prontos</h1><p class="sb">Carregando…</p>'); const { abrePronto } = await import('/pronto.js'); if (location.hash !== `#c/${id}/pronto`) return;
  await abrePronto(v, { c, marca: F.marca, src: '/api/arquivo/' + c.logo, diz, cabeca, salva: b => api('marca', { id, ...b }) });
}

/* ---------- meu Pix ---------- */
const TP = [['celular', 'Celular'], ['cpf', 'CPF'], ['cnpj', 'CNPJ'], ['email', 'E-mail'], ['aleatoria', 'Chave aleatória']];
async function meuPix() {
  const p = (await api('pix')).pix || {};
  tela(volta('#', 'Clientes') + `<h1>Meu Pix</h1><p class="sb">O cliente paga a mensalidade por ele, na área dele. O valor já vai preenchido.</p><label class="cp">Tipo da chave<select id="pt">${TP.map(t => `<option value="${t[0]}"${t[0] === p.tipo ? ' selected' : ''}>${t[1]}</option>`).join('')}</select></label>${inp('pc', 'Chave Pix', p.chave, 'autocomplete="off" autocapitalize="none" spellcheck="false" maxlength="77"')}${inp('pn', 'Nome de quem recebe', p.nome, 'autocomplete="off" maxlength="60"')}${inp('pd', 'Cidade', p.cidade, 'autocomplete="off" maxlength="40"')}<p class="er" role="alert"></p><div class="rp"><button class="bt" id="ok">Salvar Pix</button></div>`);
  $('#ok').onclick = e => faz(e.currentTarget, async () => { await api('pix', { tipo: $('#pt').value, chave: $('#pc').value, nome: $('#pn').value, cidade: $('#pd').value }); vai('#'); diz('Pix salvo. Faça um teste antes de mandar para o cliente.'); }, $('.er'));
}
function edita(o) {
  const c = { ...F.c }, id = c.id, t = { dados: ['Mudar dados', cDados], plano: ['Mudar assinatura', cPlano], info: ['Informações da empresa', () => `<label class="cp"><span hidden>Informações</span><textarea id="inf" maxlength="4000" style="min-height:260px" placeholder="O que ela faz, diferencial, promoção, jeito de falar">${esc(c.info)}</textarea></label><p class="er" role="alert"></p>`] }[o];
  tela(volta('#c/' + id) + `<h1>${t[0]}</h1><p class="sb">${esc(c.nome)}</p>` + t[1](c) + '<div class="rp"><button class="bt" id="ok">Salvar</button></div>'); o === 'dados' ? ligaDados(c) : o === 'plano' && ligaPlano();
  $('#ok').onclick = e => faz(e.currentTarget, async () => { if (o === 'dados') { const { dlogo, logo: _, ...b } = leDados(c); await api('dados', { ...b, logo: dlogo }); } else if (o === 'plano') { const { videos, preco, vence } = lePlano(c); await api('plano', { id, videos, preco, vence }); } else await api('info', { id, info: $('#inf').value }); history.replaceState(null, '', '#c/' + id); cliente(); diz('Salvo.'); }, $('.er'));
}

/* ---------- caminho ---------- */
async function rota() {
  $$('dialog[open]').forEach(d => d.close()); const p = location.hash.slice(1).split('/');
  try {
    if (p[0] === 'c' && +p[1]) { if (F?.c.id !== +p[1]) aba = 'videos'; await api('cliente?id=' + +p[1]); if (p[2] === 'video') videoCli(+p[3] || 0); else if (p[2] === 'pronto') await prontos(); else if (p[2] && ['dados', 'plano', 'info'].includes(p[2])) edita(p[2]); else cliente(); }
    else if (p[0] === 'pix') await meuPix();
    else { if (!L.length || p[0] !== 'novo') await api('clientes'); if (p[0] === 'novo') { if (+p[1]) { await api('cliente?id=' + +p[1]); novo3(); } else p[1] === 'plano' ? novo2() : novo1(); } else { novo = null; inicio(); } }
  } catch (e) { if ($('.ent')) return; tela(`<div class="vz"><h2>${esc(e.message)}</h2><p class="sb"></p><button class="bt" id="dn">Tentar de novo</button></div>${volta('#', 'Clientes')}`); $('#dn').onclick = rota; }
}
addEventListener('hashchange', rota);
if (new URLSearchParams(location.search).has('convite')) entrar(); else rota();
vigia(() => !subindo && !$('dialog[open]') && !$('#ok') && !$('.ent'));
if ('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js').catch(() => {});
addEventListener('beforeunload', e => { if (subindo) e.preventDefault(); });
