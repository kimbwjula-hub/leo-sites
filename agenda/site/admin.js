import { abreImagem } from '/imagem.js';
import { vigia } from '/nova.js';
import { CORES, FUNDOS, marca, curto, curtoOk, fone, zap } from '/visual.js';
import { camposV, ligaV, amostra } from '/visual-tela.js';
import { lerLista, PADRAO } from '/lista.js';
const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)], fl = $('#fl');
const esc = s => String(s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';'), din = v => 'R$\u00a0' + v.toLocaleString('pt-BR', v % 1 ? { minimumFractionDigits: 2 } : {});
const P = { vol: '<path d="m15 5-7 7 7 7"/>', dir: '<path d="m9 5 7 7-7 7"/>', mais: '<path d="M12 5v14M5 12h14"/>' }, I = n => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true">${P[n]}</svg>`;
const DC = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'], SEQ = [1, 2, 3, 4, 5, 6, 0], hm = m => String(m / 60 | 0).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0');
const meias = (a, b) => { const r = []; for (let m = a; m <= b; m += 30) r.push(m); return r; }, ops = (l, v) => l.map(m => `<option value="${m}"${m === v ? ' selected' : ''}>${hm(m)}</option>`).join('');
const dBR = d => d.split('-').reverse().slice(0, 2).join('/'), dias = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 864e5);
let D = { l: [], hoje: '', base: '' }, tt;
function diz(t) { $('#to').textContent = t; $('#to').classList.add('o'); clearTimeout(tt); tt = setTimeout(() => $('#to').classList.remove('o'), t.length > 60 ? 7000 : 2800); }
async function api(rota, b) {
  let r; try { r = await fetch('/api/admin/' + rota, b === undefined ? { cache: 'no-store' } : { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(b) }); } catch { throw new Error('Sem internet. Confira e tente de novo.'); }
  const j = await r.json().catch(() => ({ erro: 'Algo deu errado. Tente de novo.' })); if (!r.ok) { const e = new Error(j.erro); e.st = r.status; if (j.sair && D.hoje) location.reload(); throw e; } return j;
}
const recebe = j => { D = j; };
const pe = t => `<div class="pe"><button class="bt" id="ok">${t}</button></div>`;
function f(volta, h) { fl.hidden = false; $('#v').inert = true; $('#to').classList.remove('o'); fl.innerHTML = `<div class="hd"><button id="vo">${I('vol')}Voltar</button><span></span><i></i></div>` + h; fl.scrollTop = 0; $('#vo').onclick = volta; const t = fl.querySelector('h1'); if (t) { t.tabIndex = -1; t.focus({ preventScroll: true }); } }
function fecha() { fl.hidden = true; $('#v').inert = false; history.replaceState(0, '', '/admin/'); lista(); }
function folha(t, p, botao, cls, faz) {
  $('#fo')?.remove(); const e = document.createElement('div'); e.className = 'fo'; e.id = 'fo';
  e.innerHTML = `<div role="dialog" aria-modal="true" aria-label="${esc(t)}"><h2 tabindex="-1">${esc(t)}</h2><p>${p}</p><div class="ax"><button class="bt${cls}" data-k="s">${botao}</button><button class="lk1" data-k="n">Voltar</button></div></div>`;
  $('#app').append(e); e.querySelector('h2').focus(); e.onclick = x => { const b = x.target.closest('[data-k]'); if (b?.dataset.k === 's') { if (faz(e) !== false) e.remove(); } else if (b || x.target === e) e.remove(); };
}
/* ---------- lista ---------- */
const sit = l => { if (l.estado !== 'ativa') return ['tv', 'Bloqueada']; if (!l.preco) return ['', 'Grátis']; const n = dias(D.hoje, l.vence); return n < 0 ? ['tv', 'Atrasada'] : n < 6 ? ['ta', n ? `Vence em ${n} dia${n > 1 ? 's' : ''}` : 'Vence hoje'] : ['', 'Em dia']; };
let busca = '', aba = 'c';
function lista() {
  const am = D.l.filter(l => l.amostra).sort((a, b) => b.criado - a.criado); if (!am.length && D.l.length) aba = 'c'; if (am.length === D.l.length && am.length) aba = 'a'; if (aba === 'a') return listaA(am);
  const cl = D.l.filter(l => !l.amostra), at = cl.filter(l => l.estado === 'ativa'), od = { tv: 0, ta: 1, '': 2 };
  const li = cl.filter(l => !busca || curto(l.nome).includes(curto(busca))).sort((a, b) => od[sit(a)[0]] - od[sit(b)[0]]);
  $('#v').innerHTML = `<h1 class="pt">Barbearias</h1>${abas(cl.length, am.length)}${cl.length ? `<div class="tl"><div><small>Ativas</small><b>${at.length}</b></div><div><small>Por mês</small><b>${din(at.reduce((a, l) => a + l.preco, 0))}</b></div></div>${cl.length > 7 ? `<input class="ip" id="bu" type="search" placeholder="Procurar" aria-label="Procurar barbearia" value="${esc(busca)}" style="margin-top:14px">` : ''}<div class="gp" id="li" style="margin-top:8px">${linhas(li)}</div>` : '<p class="nc" style="padding:60px 0">Nenhuma barbearia ainda.<br>Crie a primeira.</p>'}<button class="lk1 ou" id="sai">Sair</button><div class="pe"><button class="bt" id="amo">Criar amostra</button><button class="lk1" id="nova">Nova barbearia completa</button></div>`; ligaAbas();
  $('#nova').onclick = () => nova(); $('#sai').onclick = () => folha('Sair?', 'Para entrar de novo, use a sua senha.', 'Sair', '', () => { api('sair', {}).finally(() => location.reload()); });
  if ($('#bu')) $('#bu').oninput = e => { busca = e.target.value; $('#li').innerHTML = linhas(cl.filter(l => curto(l.nome).includes(curto(busca)))); liga(); }; liga();
}
const abas = (c, a) => c && a ? `<div class="sg2"><button data-ab="c" aria-pressed="${aba === 'c'}">Clientes (${c})</button><button data-ab="a" aria-pressed="${aba === 'a'}">Amostras (${a})</button></div>` : '';
const ligaAbas = () => { $$('[data-ab]').forEach(b => b.onclick = () => { aba = b.dataset.ab; lista(); }); if ($('#amo')) $('#amo').onclick = novaA; };
function listaA(am) {
  $('#v').innerHTML = `<h1 class="pt">Barbearias</h1>${abas(D.l.length - am.length, am.length) || '<h2>Amostras</h2>'}<div class="gp" id="li" style="margin-top:8px">${am.map(l => `<button class="li lj" data-l="${l.id}"><img class="lg${l.quad ? ' q' : ''}" src="${marca(l)}" alt=""><span class="n"><b>${esc(l.nome)}</b><small>${l.insta ? '@' + esc(l.insta) : l.slug}</small></span>${l.n ? `<em class="tg">${l.n} teste${l.n > 1 ? 's' : ''}</em>` : ''}${I('dir')}</button>`).join('')}</div><button class="lk1 ou" id="sai">Sair</button><div class="pe"><button class="bt" id="amo">Criar amostra</button><button class="lk1" id="nova">Nova barbearia completa</button></div>`;
  $('#nova').onclick = () => nova(); $('#sai').onclick = () => folha('Sair?', 'Para entrar de novo, use a sua senha.', 'Sair', '', () => { api('sair', {}).finally(() => location.reload()); }); liga(); ligaAbas();
}
const linhas = li => li.map(l => { const s = sit(l); return `<button class="li lj" data-l="${l.id}"><img class="lg${l.quad ? ' q' : ''}" src="${marca(l)}" alt=""><span class="n"><b>${esc(l.nome)}</b><small>${l.senha && l.mp ? l.slug : !l.senha ? 'Falta o barbeiro criar a senha' : 'Falta conectar o Mercado Pago'}</small></span><em class="tg ${s[0]}">${s[1]}</em></button>`; }).join('') || '<p class="nc">Nada encontrado.</p>';
const liga = () => $$('[data-l]').forEach(b => b.onclick = () => ver(+b.dataset.l));
/* ---------- uma barbearia ---------- */
const acha = id => D.l.find(l => l.id === id);
function ver(id) {
  const l = acha(id); if (!l) return fecha(); history.replaceState(0, '', '/admin/#' + id); if (l.amostra) return verA(l); const s = sit(l), u = `${D.base}/${l.slug}`;
  const mais = () => { f(() => ver(id), `<h1>Mais opções</h1><p class="sb">${esc(l.nome)}</p><div class="gp" style="margin-top:14px">${l.senha ? op('convite', 'Barbeiro esqueceu a senha') : op('painel', 'Abrir o painel dele')}${op('link', 'Mudar o link')}${l.estado === 'ativa' ? op('bloq', 'Bloquear barbearia') : op('libera', 'Liberar barbearia') + op('apaga', 'Apagar barbearia')}</div>`); arma(); };
  const op = (k, t, p) => `<button class="li" data-o="${k}"><span class="n"><b>${t}</b>${p ? `<small>${p}</small>` : ''}</span>${I('dir')}</button>`;
  f(fecha, `<div class="lh"><img class="lg${l.quad ? ' q' : ''}" src="${marca(l)}" alt=""><div><h1>${esc(l.nome)}</h1><em class="tg ${s[0]}">${s[1]}</em></div></div>
  ${!l.senha ? `<button class="bt" data-o="convite" style="margin-top:18px">Mandar para o barbeiro</button>` : `<button class="bt" data-o="painel" style="margin-top:18px">Abrir o painel dele</button>`}${l.senha && !l.mp ? '<p class="avs">Ele ainda não conectou o Mercado Pago. Sem isso, o cliente não consegue marcar.</p>' : ''}
  <h2>Mudar</h2><div class="gp">${op('vis', 'Nome, logo e cor')}${op('fot', 'Fotos da capa')}${op('pre', 'Serviços e preços')}${op('fix', 'Horário')}</div>
  <h2>Site e cobrança</h2><div class="gp">${op('site', 'Ver o site', esc(u.replace(/^https?:\/\//, '')))}${op('copia', 'Copiar o link')}${op('mens', 'Mensalidade', l.preco ? `${din(l.preco)}, vence ${dBR(l.vence)}` : 'Grátis')}${op('mais', 'Mais opções')}</div><div style="height:30px"></div>`);
  const muda = (rota, b, t) => api(rota, { id, ...b }).then(j => { recebe(j); ver(id); diz(t); }, e => diz(e.message));
  const abre = async h => { try { const j = await api('abrir', { id }); location.href = j.url + h; } catch (e) { diz(e.message); } };
  const A = {
    painel: () => abre(''), vis: () => abre('#vis'), fot: () => abre('#fot'), pre: () => abre('#pre'), fix: () => abre('#fix'), mais, site: () => { location.href = '/' + l.slug; },
    copia: () => copia(u, 'Link copiado.'), mens: () => mensal(l), link: () => mudaLink(l),
    convite: () => l.senha ? folha('Mandar uma senha nova?', 'Você manda um link e ele cria outra senha. A atual vale até ele trocar.', 'Gerar o link', '', () => { pronta(id, 1); }) : pronta(id),
    bloq: () => folha(`Bloquear ${l.nome}?`, 'Ninguém consegue marcar até você liberar. Quem já pagou continua marcado, e o barbeiro continua vendo a agenda.', 'Bloquear', ' r', () => { muda('estado', { ativa: false }, 'Bloqueada.'); }),
    libera: () => muda('estado', { ativa: true }, 'Liberada.'),
    apaga: () => { folha(`Apagar ${l.nome}?`, `Some tudo: agenda, clientes, fotos e pagamentos. Não tem volta. Para confirmar, escreva <b>${l.slug}</b>.<input class="ip" id="ap" autocomplete="off" autocapitalize="none" aria-label="Link da barbearia">`, 'Apagar de vez', ' r', e => { const v = e.querySelector('#ap').value.trim(); if (v !== l.slug) { e.querySelector('#ap').focus(); return false; } api('apagar', { id, slug: v }).then(j => { recebe(j); fecha(); diz('Apagada.'); }, x => diz(x.message)); }); }
  };
  const arma = () => $$('#fl [data-o]').forEach(b => b.onclick = A[b.dataset.o]); arma();
}
/* ---------- amostra ---------- */
function verA(l) {
  const u = `${D.base}/${l.slug}`, op = (k, t, p) => `<button class="li" data-o="${k}"><span class="n"><b>${t}</b>${p ? `<small>${p}</small>` : ''}</span>${I('dir')}</button>`;
  f(fecha, `<div class="lh"><img class="lg${l.quad ? ' q' : ''}" src="${marca(l)}" alt=""><div><h1>${esc(l.nome)}</h1><em class="tg">Amostra</em></div></div><textarea class="ip" id="mt" rows="8" aria-label="Mensagem" style="margin-top:18px;line-height:1.5;padding:14px"></textarea><button class="bt" id="ok" style="margin-top:10px">Mandar no WhatsApp</button><div class="du" style="margin-top:10px"><button class="bt s" id="cp">Copiar o link</button><button class="bt s" id="vs">Ver a amostra</button></div>
  <div class="gp" style="margin-top:22px">${op('virar', 'Fechou! Virar cliente', 'Mantém o link e o visual')}${op('vis', 'Mudar nome, logo e contato')}${op('pre', 'Mudar serviços e preços')}${op('apaga', 'Apagar amostra')}</div><div style="height:30px"></div>`);
  $('#mt').value = `Fala! Montei uma agenda com a marca da ${l.nome}. O cliente escolhe o horário e já paga no Pix antes de ir.\n\nDá uma olhada e testa à vontade, é só uma amostra:\n${u}`;
  $('#ok').onclick = () => { window.open(`${l.wa ? zap(l.wa) : 'https://wa.me/'}?text=${encodeURIComponent($('#mt').value)}`, '_blank', 'noopener'); }; $('#cp').onclick = () => copia(u, 'Link copiado.'); $('#vs').onclick = () => { location.href = '/' + l.slug; };
  const abre = async h => { try { const j = await api('abrir', { id: l.id }); location.href = j.url + h; } catch (e) { diz(e.message); } };
  const A = { vis: () => abre('#vis'), pre: () => abre('#pre'), virar: () => virar(l), apaga: () => folha(`Apagar a amostra?`, `${esc(l.nome)} sai da lista e o link para de abrir.`, 'Apagar', ' r', () => { api('apagar', { id: l.id, slug: l.slug }).then(j => { recebe(j); fecha(); diz('Apagada.'); }, x => diz(x.message)); }) };
  $$('#fl [data-o]').forEach(b => b.onclick = A[b.dataset.o]);
}
const fz = e => { const t = e.target.value.replace(/\D/g, '').replace(/^55(?=\d{10})/, '').slice(0, 11); e.target.value = t.length > 7 ? `(${t.slice(0, 2)}) ${t.slice(2, 7)}-${t.slice(7)}` : t.length > 2 ? `(${t.slice(0, 2)}) ${t.slice(2)}` : t; };
const daqui = n => new Date(Date.parse(D.hoje) + n * 864e5).toISOString().slice(0, 10);
function virar(l) {
  f(() => ver(l.id), `<h1>Virar cliente</h1><p class="sb">Os testes somem. O link, o logo e as cores ficam.</p><label class="cp">WhatsApp do barbeiro<input class="ip" id="nw" inputmode="tel" autocomplete="off" placeholder="(81) 90000-0000" value="${l.wa ? fone(l.wa) : ''}"></label><div class="d2c"><label class="cp">Mensalidade<span class="rp"><i>R$</i><input class="ip" id="mp" inputmode="decimal" value="49,90"></span></label><label class="cp">Primeiro vencimento<input class="ip" id="mv" type="date" value="${daqui(15)}"></label></div><p class="er" id="er" role="alert"></p>` + pe('Virar cliente'));
  $('#nw').oninput = fz; $('#ok').onclick = async e => { const b = e.target; b.disabled = true; try { recebe(await api('virar', { id: l.id, wa: $('#nw').value, preco: num($('#mp').value), vence: $('#mv').value })); aba = 'c'; await pronta(l.id); } catch (x) { b.disabled = false; $('#er').textContent = x.message; } };
}
function novaA() {
  const v = { cor: CORES[0], fundo: FUNDOS[0][1], logo: '' };
  f(fecha, `<h1>Criar amostra</h1><p class="sb">Só o nome e o logo. O resto já vem pronto.</p><label class="cp">Nome da barbearia<input class="ip" id="nn" maxlength="40" autocomplete="off" placeholder="Barbearia do Zé"></label><div id="am0" style="margin-top:14px"></div>${camposV(v).replace('<div class="cp">Cor<', '<details class="ms"><summary>Mudar as cores</summary><div class="cp">Cor<')}</details>
  <details class="ms"><summary>Instagram, WhatsApp e endereço</summary><label class="cp">Instagram<input class="ip" id="ni" maxlength="80" autocomplete="off" autocapitalize="none" placeholder="@barbeariadoze"></label><label class="cp">WhatsApp<input class="ip" id="nw" inputmode="tel" autocomplete="off" placeholder="(81) 90000-0000"></label><label class="cp">Endereço<input class="ip" id="ne" maxlength="140" autocomplete="off" placeholder="Rua, número e bairro"></label></details><p class="er" id="er" role="alert"></p>` + pe('Criar amostra'));
  const des = () => { $('#am0').innerHTML = amostra({ ...v, nome: $('#nn').value.trim() }); }; ligaV(fl, v, des, diz); $('#nn').oninput = des; $('#nw').oninput = fz;
  $('#ok').onclick = async e => {
    const b = e.target; if ($('#nn').value.trim().length < 2) { $('#er').textContent = 'Escreva o nome da barbearia.'; return $('#nn').focus(); }
    b.disabled = true; b.textContent = 'Criando'; let id;
    try { id = (await api('amostra', { nome: $('#nn').value, insta: $('#ni').value, wa: $('#nw').value, end: $('#ne').value, cor: v.cor, fundo: v.fundo, ...(v.logo ? { logo: v.logo, quad: v.quad } : {}) })).id; } catch (x) { b.disabled = false; b.textContent = 'Criar amostra'; $('#er').textContent = x.message; return diz(x.message); }
    recebe(await api('lojas').catch(() => D)); aba = 'a'; if (!acha(id)) return location.reload(); ver(id); diz('Amostra pronta.');
  };
}
async function copia(t, m) { try { await navigator.clipboard.writeText(t); diz(m); } catch { folha('Copie o link', `<input class="ip" readonly value="${esc(t)}">`, 'Pronto', '', () => {}); } }
function mensal(l) {
  f(() => ver(l.id), `<h1>Mensalidade</h1><p class="sb">${esc(l.nome)}</p>${l.preco && l.estado ? `<button class="bt" id="pg" style="margin-top:18px">Recebi este mês</button><p class="dv" style="margin-top:9px">O vencimento passa de ${dBR(l.vence)} para o mês seguinte.</p>` : ''}<label class="cp">Valor por mês<span class="rp"><i>R$</i><input class="ip" id="mp" inputmode="decimal" value="${String(l.preco).replace('.', ',')}"></span></label><label class="cp">Vence em<input class="ip" id="mv" type="date" value="${l.vence}"></label><p class="er" id="er" role="alert"></p>` + pe('Salvar'));
  const vai = (r, b, t) => api(r, { id: l.id, ...b }).then(j => { recebe(j); ver(l.id); diz(t); }, e => { $('#er').textContent = e.message; });
  if ($('#pg')) $('#pg').onclick = e => { e.target.disabled = true; vai('pagou', {}, 'Recebido. Próximo mês liberado.'); };
  $('#ok').onclick = () => vai('mensalidade', { preco: num($('#mp').value), vence: $('#mv').value }, 'Salvo.');
}
const num = t => { t = String(t).replace(/[^\d.,]/g, ''); return t ? Number(t.includes(',') ? t.replace(/\./g, '').replace(',', '.') : t) : 0; };
function mudaLink(l) {
  f(() => ver(l.id), `<h1>Mudar o link</h1><p class="sb">O link antigo para de funcionar. Mude só antes de o barbeiro divulgar.</p>${campoLink()}<p class="er" id="er" role="alert"></p>` + pe('Salvar'));
  $('#sl').value = l.slug; $('#sl').oninput = e => { e.target.value = curto(e.target.value); }; $('#ok').onclick = () => api('link', { id: l.id, slug: $('#sl').value }).then(j => { recebe(j); ver(l.id); diz('Link trocado.'); }, e => { $('#er').textContent = e.message; });
}
const campoLink = () => `<label class="cp">Link<span class="lkp"><i>${esc(D.base.replace(/^https?:\/\//, ''))}/</i><input class="ip" id="sl" maxlength="30" autocomplete="off" autocapitalize="none" spellcheck="false"></span></label>`;
/* ---------- mandar para o barbeiro ---------- */
async function pronta(id, troca) {
  const l = acha(id); f(() => ver(id), '<div class="wt"><div class="gi"></div><h2 role="status">Preparando a mensagem</h2></div>'); let c; try { c = await api('convite', { id }); } catch (e) { ver(id); return diz(e.message); }
  const t = troca ? `Oi! Para criar uma senha nova na sua agenda, toque aqui:\n${c.url}\n\nO link vale 7 dias.` : `Fala! A agenda online da ${l.nome} está pronta.\n\n1. Crie a sua senha aqui (o link vale 7 dias):\n${c.url}\n\n2. Lá dentro, toque em "Conecte o Mercado Pago" e entre na sua conta. O dinheiro dos clientes cai direto para você.\n\n3. Este é o link para mandar aos seus clientes:\n${D.base}/${l.slug}`;
  f(() => ver(id), `<h1>${troca ? 'Senha nova' : 'Pronta!'}</h1><p class="sb">Mande só para o barbeiro. Quem abrir primeiro cria a senha.</p><textarea class="ip" id="mt" rows="${troca ? 7 : 15}" aria-label="Mensagem" style="margin-top:16px;line-height:1.5;padding:14px"></textarea><div class="pe"><button class="bt" id="ok">Enviar no WhatsApp</button><div class="du" style="margin-top:10px"><button class="bt s" id="cp">Copiar</button><button class="bt s" id="vs">Ver o site</button></div></div>`);
  $('#mt').value = t; $('#ok').onclick = () => { window.open(`${zap(l.wa)}?text=${encodeURIComponent($('#mt').value)}`, '_blank', 'noopener'); }; $('#cp').onclick = () => copia($('#mt').value, 'Mensagem copiada.'); $('#vs').onclick = () => { location.href = '/' + l.slug; };
}
/* ---------- nova barbearia, em uma tela ---------- */
const reduz = async a => { const b = await abreImagem(a); for (const [m, q] of [[1080, .82], [900, .72], [720, .6]]) { const k = Math.min(1, m / Math.max(b.width, b.height)), c = document.createElement('canvas'); c.width = b.width * k; c.height = b.height * k; const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(b, 0, 0, c.width, c.height); const d = c.toDataURL('image/jpeg', q); if (d.length < 85e4) return d; } throw 0; };
function nova() {
  const v = { cor: CORES[0], fundo: FUNDOS[0][1], logo: '' }, h = { d: [2, 3, 4, 5, 6], p: true }, fo = []; let meu = false;
  const [a, m, d] = D.hoje.split('-').map(Number), ve = new Date(Date.UTC(a, m, Math.min(d, new Date(Date.UTC(a, m + 1, 0)).getUTCDate()))).toISOString().slice(0, 10);
  f(() => $('#nn').value || $('#ls').value || v.logo || fo.length ? folha('Sair sem criar?', 'O que você preencheu se perde.', 'Sair', '', () => { fecha(); }) : fecha(), `<h1>Nova barbearia</h1><div id="am0"></div>
  <label class="cp">Nome<input class="ip" id="nn" maxlength="40" autocomplete="off" placeholder="Barbearia do Zé"></label>${campoLink()}
  <label class="cp">WhatsApp do barbeiro<input class="ip" id="nw" inputmode="tel" autocomplete="off" placeholder="(81) 90000-0000"></label>
  <label class="cp">Instagram<input class="ip" id="ni" maxlength="80" autocomplete="off" autocapitalize="none" placeholder="@barbeariadoze"></label>
  <label class="cp">Endereço<input class="ip" id="ne" maxlength="140" autocomplete="off" placeholder="Rua, número e bairro"></label>
  ${camposV(v)}
  <div class="cp">Fotos da capa<div class="fts" id="ff"></div></div>
  <label class="cp">Serviços e preços<textarea class="ip" id="ls" rows="7" placeholder="Cole a lista do barbeiro. Um por linha:&#10;Corte 30&#10;Barba 20&#10;Corte e barba 45" style="line-height:1.55;padding:13px 14px"></textarea></label><div id="lr" aria-live="polite"></div><button class="lk1 ou" id="pd" style="margin-top:2px">Usar uma lista pronta</button>
  <div class="cp">Dias que atende<div class="dsx">${SEQ.map(x => `<button type="button" data-g="${x}" aria-pressed="${h.d.includes(x)}">${DC[x]}</button>`).join('')}</div></div>
  <div class="d2c"><label class="cp">Abre<select class="ip" id="ha">${ops(meias(360, 1230), 540)}</select></label><label class="cp">Fecha<select class="ip" id="hb">${ops(meias(390, 1380), 1140)}</select></label></div>
  <div class="li" style="margin-top:12px;border:0"><span class="n"><b>Almoço</b></span><button class="sw" role="switch" id="spa" aria-checked="true" aria-label="Fecha para o almoço"></button></div><div class="d2c" id="al"><label class="cp" style="margin-top:2px">Das<select class="ip" id="hc">${ops(meias(390, 1200), 720)}</select></label><label class="cp" style="margin-top:2px">Até<select class="ip" id="he">${ops(meias(420, 1230), 840)}</select></label></div>
  <div class="d2c"><label class="cp">Mensalidade<span class="rp"><i>R$</i><input class="ip" id="mp" inputmode="decimal" placeholder="0"></span></label><label class="cp">Primeiro vencimento<input class="ip" id="mv" type="date" value="${ve}"></label></div><p class="er" id="er" role="alert"></p>` + pe('Criar barbearia'));
  const des = () => { $('#am0').innerHTML = amostra({ ...v, nome: $('#nn').value.trim() }); }; ligaV(fl, v, des, diz);
  $('#nn').oninput = e => { if (!meu) $('#sl').value = curto(e.target.value); des(); }; $('#sl').oninput = e => { e.target.value = curto(e.target.value); meu = !!e.target.value; };
  $('#nw').oninput = e => { const t = e.target.value.replace(/\D/g, '').replace(/^55(?=\d{10})/, '').slice(0, 11); e.target.value = t.length > 7 ? `(${t.slice(0, 2)}) ${t.slice(2, 7)}-${t.slice(7)}` : t.length > 2 ? `(${t.slice(0, 2)}) ${t.slice(2)}` : t; };
  const le = () => { const r = lerLista($('#ls').value), G = { a: 'Serviço', c: 'Combo', f: 'Família', p: 'Produto' }; $('#lr').innerHTML = r.itens.map(i => `<p class="lr"><span>${esc(i.n)}</span><small>${G[i.g]}</small><b>${din(i.p)}</b></p>`).join('') + r.erros.map(t => `<p class="lr x">Falta o preço: ${esc(t)}</p>`).join(''); $('#pd').hidden = !!$('#ls').value.trim(); }; $('#ls').oninput = le; $('#pd').onclick = () => { $('#ls').value = PADRAO; le(); };
  const ff = () => { $('#ff').innerHTML = fo.map((x, i) => `<button type="button" data-r="${i}" aria-label="Tirar foto ${i + 1}"><img src="${x}" alt=""><i>×</i></button>`).join('') + `<label class="am" aria-label="Adicionar fotos">${I('mais')}<input type="file" accept="image/*" multiple id="up"></label>`; $('#up').onchange = async e => { let r = 0, mo = ''; for (const a of e.target.files) if (fo.length < 20) try { fo.push(await reduz(a)); } catch (x) { r++; mo = x.message; } ff(); if (r) diz(r > 1 ? `${r} fotos não abriram. Tente outras.` : mo || 'Uma foto não abriu. Tente outra.'); }; $$('#ff [data-r]').forEach(b => b.onclick = () => { fo.splice(+b.dataset.r, 1); ff(); }); }; ff();
  $$('.dsx button').forEach(b => b.onclick = () => { const x = +b.dataset.g; h.d = h.d.includes(x) ? h.d.filter(y => y !== x) : [...h.d, x]; b.setAttribute('aria-pressed', h.d.includes(x)); }); $('#spa').onclick = e => { h.p = !h.p; e.currentTarget.setAttribute('aria-checked', h.p); $('#al').hidden = !h.p; };
  $('#ok').onclick = async e => {
    const er = (t, q) => { $('#er').textContent = t; if (q) { $(q).focus(); $(q).scrollIntoView({ block: 'center' }); } diz(t); }, b = e.target, [x, y, p, q] = ['#ha', '#hb', '#hc', '#he'].map(i => +$(i).value), r = lerLista($('#ls').value); $('#er').textContent = '';
    if ($('#nn').value.trim().length < 2) return er('Escreva o nome da barbearia.', '#nn'); if (!curtoOk($('#sl').value)) return er('Escolha outro link, de 3 a 30 letras ou números.', '#sl'); if ($('#nw').value.replace(/\D/g, '').length < 10) return er('Escreva o WhatsApp com o DDD.', '#nw');
    if (r.erros.length) return er(`Falta o preço: ${r.erros[0]}`, '#ls'); if (!r.itens.length) return er('Coloque pelo menos um serviço com preço.', '#ls'); if (!h.d.length) return er('Escolha os dias.'); if (y <= x || (h.p && !(x < p && p < q && q < y))) return er('Confira as horas de abrir, fechar e almoço.');
    const fx = h.p ? [[x, p], [q, y]] : [[x, y]]; b.disabled = true; b.textContent = 'Criando';
    let id; try { id = (await api('criar', { nome: $('#nn').value, insta: $('#ni').value, slug: $('#sl').value, wa: $('#nw').value, end: $('#ne').value, cor: v.cor, fundo: v.fundo, ...(v.logo ? { logo: v.logo, quad: v.quad } : {}), lista: $('#ls').value, H: [0, 1, 2, 3, 4, 5, 6].map(z => h.d.includes(z) ? fx : []), preco: num($('#mp').value), vence: $('#mv').value })).id; } catch (z) { b.disabled = false; b.textContent = 'Criar barbearia'; return er(z.message, /link/.test(z.message) ? '#sl' : null); }
    let ruim = 0; for (const [i, dado] of fo.entries()) { b.textContent = `Enviando foto ${i + 1} de ${fo.length}`; try { await api('foto', { id, dado }); } catch { ruim++; } }
    recebe(await api('lojas').catch(() => D)); history.replaceState(0, '', '/admin/#' + id); if (!acha(id)) return location.reload(); await pronta(id); if (ruim) diz(`${ruim} foto${ruim > 1 ? 's' : ''} não subiu. Mande de novo em Fotos da capa.`);
  };
}
/* ---------- entrada ---------- */
function entrar() {
  const cv = new URLSearchParams(location.search).get('convite');
  return new Promise(ok => { $('#v').innerHTML = `<form class="ent" id="ent"><h1>${cv ? 'Crie a sua senha' : 'Minhas barbearias'}</h1><p class="sb">${cv ? 'Você vai usar esta senha para entrar aqui.' : 'Entre com a sua senha.'}</p><input type="text" name="username" autocomplete="username" value="admin" hidden><label class="cp">Senha<input class="ip" type="password" id="sn" autocomplete="${cv ? 'new-password' : 'current-password'}" required></label>${cv ? '<label class="cp">Repita a senha<input class="ip" type="password" id="s2" autocomplete="new-password" required></label>' : ''}<p class="er" id="er" role="alert"></p><button class="bt">${cv ? 'Criar senha' : 'Entrar'}</button></form>`;
    $('#ent').onsubmit = async e => { e.preventDefault(); const b = e.target.querySelector('button'), s = $('#sn').value, er = $('#er'); er.textContent = ''; if (cv && s.length < 8) { er.textContent = 'A senha precisa ter 8 letras ou números, no mínimo.'; return; } if (cv && s !== $('#s2').value) { er.textContent = 'As duas senhas estão diferentes.'; return; } b.disabled = true; try { await api(cv ? 'criar-senha' : 'entrar', { senha: s, convite: cv }); history.replaceState(0, '', '/admin/' + location.hash); ok(); } catch (x) { er.textContent = x.message; b.disabled = false; } }; });
}
if (new URLSearchParams(location.search).get('convite')) await entrar();
for (;;) try { recebe(await api('lojas')); break; } catch (e) { if (e.st === 401) { await entrar(); continue; } await new Promise(ok => { $('#v').innerHTML = `<div class="vz" style="padding-top:30vh"><p>${esc(e.message)}</p><button class="bt" id="tn">Tentar de novo</button></div>`; $('#tn').onclick = ok; }); }
lista(); const h0 = +location.hash.slice(1); if (h0 && acha(h0)) ver(h0);
addEventListener('pageshow', e => { if (e.persisted) location.reload(); });
vigia(() => fl.hidden && !$('#fo'));
