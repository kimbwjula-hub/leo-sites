/* Painel do dono. */
import { Erro, json, sorteia, sha, igual, hashSenha, hoje, limite, limpo, texto, imagem, bytes, inteiro, dinheiro, senhaOk, config, estiloOk, PADRAO, leAjuste, gravaAjuste, cookie, PAINEL, abreApp, abrePainel, anota, zapOk, DIA, ev } from './base.js';
import { dataOk, meses, dias, soma, EPOCAS, instante } from './datas.js';
import { situacao, inicioUso } from './conta.js';
import { confere } from './pix.js';
import { dadosMarca } from './app.js';
import { poeLogo } from './arquivos.js';
import { chaves, enderecoOk, avisa } from './avisos.js';
import { imgAbas, leModelo, enderecos, paraTela, semeia, espaco, escolheBanco, poePedaco, quePedacos, apagaPedacos, ARQS, ARTE, FECHADOS, PEDACO } from './modelos.js';
const VIDEO = 1e9, PARTE = 8 * 1048576, uns = l => l.map(r => r.results);
const COL = 'c.id,c.nome,c.wa,c.insta,c.cidade,c.logo,c.videos,c.preco,c.vence,c.dia,c.sobra,c.ativa,c.criado,c.chave,c.prontos,c.plano,c.teste,c.liberado,c.codigo,c.cor1,c.cor2,c.frase,c.pagou,c.pagador,c.negou,c.quer,c.sai,c.excluir,c.esqueceu,c.cobrado,c.visto,c.origem';
const leC = async (x, id) => { const c = Number.isInteger(id) && await x.db.prepare('SELECT * FROM clientes WHERE id=?').bind(id).first(); if (!c) throw new Erro('Cliente não encontrado.', 404); return c; };

export async function tudo(x) {
  await semeia(x); const h = hoje(), mes = instante(h.slice(0, 8) + '01');
  const [cl, cr, md, ma, ab, pl, us, rc, aj, av] = uns(await x.db.batch([
    x.db.prepare(`SELECT ${COL},(SELECT COUNT(*) FROM entregas e WHERE e.cliente=c.id AND e.ciclo=c.vence) feitos,(SELECT COUNT(*) FROM entregas e WHERE e.cliente=c.id AND e.estado='ajuste') pedidos,EXISTS(SELECT 1 FROM logins l WHERE l.cliente=c.id) login FROM clientes c WHERE c.origem<>'visita' ORDER BY c.nome COLLATE NOCASE`),
    x.db.prepare('SELECT id,cliente,modelo,nome,criado,feito,falhou FROM criacoes WHERE criado>? OR falhou IS NOT NULL').bind(Date.now() - 70 * DIA), x.db.prepare('SELECT * FROM modelos ORDER BY fixo DESC,ordem DESC,COALESCE(saiu,criado) DESC'), x.db.prepare('SELECT modelo,aba FROM modelo_abas'), x.db.prepare('SELECT * FROM abas ORDER BY fixa DESC,ordem,id'), x.db.prepare('SELECT * FROM planos ORDER BY ordem,preco'),
    x.db.prepare('SELECT modelo,COUNT(*) n FROM criacoes GROUP BY modelo'), x.db.prepare('SELECT COALESCE(SUM(valor),0) v FROM pagamentos WHERE criado>=?').bind(mes), x.db.prepare("SELECT k,v FROM ajustes WHERE k IN ('config','pix') OR k='logo' OR k LIKE 'logo-%'"), x.db.prepare('SELECT COUNT(*) n FROM avisos')]));
  const a = Object.fromEntries(aj.map(q => [q.k, JSON.parse(q.v)])), n = new Map(us.map(q => [q.modelo, q.n])), de = {}; for (const q of ma) (de[q.modelo] ||= []).push(q.aba);
  const im = await imgAbas(x.db);
  return {
    hoje: h, todosImg: im[0], video: !!x.env.ARQ, recebido: rc[0].v, criados: cr.filter(q => q.criado >= mes).length, avisos: av[0].n, pix: a.pix || null, config: { ...PADRAO, ...a.config }, estilo: estiloOk(a.logo),
    clientes: cl.map(c => { const ini = inicioUso(c, h), m = cr.filter(q => q.cliente === c.id); return { ...c, estilo: a['logo-' + c.id] ? estiloOk(a['logo-' + c.id]) : null, usados: m.filter(q => q.criado >= ini).length, ultimo: Math.max(0, ...m.map(q => q.criado)), falhas: m.filter(q => q.falhou && !q.feito).map(q => ({ id: q.id, nome: q.nome, modelo: q.modelo, porque: q.falhou })) }; }),
    modelos: md.map(m => ({ ...paraTela({ ...m, abas: de[m.id] || [] }, 'p'), estado: m.estado, tam: m.tam, criado: m.criado, usos: n.get(m.id) || 0, guarda: m.guarda, cheio: enderecos(m, 'p', FECHADOS) })), abas: ab.map(q => ({ ...q, img: im[q.id] })), planos: pl
  };
}
async function ficha(x, id) {
  const [e, a, p, c] = uns(await x.db.batch([x.db.prepare('SELECT id,nome,criado,ciclo,legenda,arquivo,url,estado,pedido FROM entregas WHERE cliente=? ORDER BY id DESC LIMIT 300').bind(id), x.db.prepare("SELECT id,tipo,nome,CASE WHEN tipo='link' THEN dado END url FROM arquivos WHERE cliente=? AND tipo NOT IN ('logo','entrega') ORDER BY criado DESC,id").bind(id), x.db.prepare('SELECT id,ciclo,novo,valor,pagador,criado FROM pagamentos WHERE cliente=? ORDER BY id DESC LIMIT 24').bind(id), x.db.prepare('SELECT id,modelo,nome,criado,feito FROM criacoes WHERE cliente=? ORDER BY id DESC LIMIT 60').bind(id)])), i = await x.db.prepare('SELECT info FROM clientes WHERE id=?').bind(id).first();
  return { ...await tudo(x), ficha: { id, info: i?.info || '', entregas: e, mat: a, pagos: p, criacoes: c } };
}
/* limites e valor: vêm de um plano ou são combinados à parte */
async function combinado(x, b) {
  const p = b.plano ? await x.db.prepare('SELECT * FROM planos WHERE id=?').bind(Number(b.plano) || 0).first() : null; if (b.plano && !p) throw new Erro('Esse plano não existe mais.');
  return p && b.preco === undefined ? { plano: p.id, preco: p.preco, prontos: p.prontos, videos: p.videos } : { plano: p?.id || null, preco: dinheiro(b.preco, 'Confira o valor da assinatura.'), prontos: inteiro(b.prontos, 0, 500, 'Diga quantos vídeos prontos por mês.'), videos: inteiro(b.videos, 0, 200, 'Diga quantos vídeos exclusivos por mês.') };
}
const endereco = v => { let u; try { u = new URL(String(v ?? '').trim()); } catch {} if (!u || !/^https?:$/.test(u.protocol) || u.href.length > 1500) throw new Erro('Cole o link inteiro, começando com https://'); return u; };
const tiraArq = async (x, id) => { if (x.env.ARQ) await x.env.ARQ.delete(id); await x.db.prepare("DELETE FROM arquivos WHERE id=? AND tipo='entrega'").bind(id).run(); };
const envio = async (x, k) => { const e = x.env.ARQ && await x.db.prepare('SELECT * FROM envios WHERE id=?').bind(String(k ?? '')).first(); if (!e) throw new Erro('Esse envio venceu. Comece de novo.', 404); return e; };
const conferePainel = async (x, s) => { await limite(x.db, 'cf-' + x.ip, 8, 900); const q = await x.db.prepare('SELECT * FROM senha').first(); if (!igual(await hashSenha(String(s ?? '').slice(0, 200), q.sal), q.hash)) throw new Erro('A senha está errada.', 403); };
const ids = l => Array.isArray(l) ? l.slice(0, 500) : [];
function info(i) { // dados do modelo, vindos do estúdio
  const n = (v, a, b) => { v = Number(v); if (!(v >= a && v <= b)) throw new Erro('Os dados deste vídeo vieram errados. Suba o ZIP de novo.'); return v; }, total = n(i?.total, 1, 300), final = n(i.final, 0, total);
  return { total, final, quadros: n(i.quadros, 30, 9000), capa: n(i.capa ?? 1.7, 0, total), cena: i.cena === '02' ? '02' : undefined, mov: Array.isArray(i.mov) && i.mov.length > 1 ? i.mov.slice(0, 1500).map(l => Array.from({ length: 10 }, (_, k) => n(l?.[k], ...[[0, total + 1], [-3000, 4000], [-3000, 5000], [1, 6000], [1, 6000], [0, 1], [-3600, 3600], [-3600, 3600], [-3600, 3600], [0, 1]][k]))) : undefined, bytes: n(i.bytes, 1, 4e8), tams: Object.fromEntries(['previa', 'base', 'mapas', 'audio', ...ARTE].map(k => [k, Number(i.tams?.[k]) || 0])), logo: ids(i.logo).slice(0, 20).map(g => ({ t: [n(g.t?.[0], 0, total), n(g.t?.[1], 0, total)], cx: n(g.cx, 0, 1080), cy: n(g.cy, 0, 1920), w: n(g.w, 20, 1080), h: n(g.h, 20, 1920) })) };
}
/* quem presta o serviço: aparece nos termos */
function dono(d) { const r = { nome: limpo(d?.nome, 80), doc: limpo(d?.doc, 20), cidade: limpo(d?.cidade, 60), email: limpo(d?.email, 80).toLowerCase() }, n = r.doc.replace(/\D/g, ''); if (r.doc && n.length !== 11 && n.length !== 14) throw new Erro('Confira o CPF ou o CNPJ.'); if (r.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(r.email)) throw new Erro('Confira o e-mail.'); return r; }
const poeAbas = (x, m, l) => [x.db.prepare('DELETE FROM modelo_abas WHERE modelo=?').bind(m), ...[...new Set(ids(l).map(Number))].filter(Number.isInteger).map(a => x.db.prepare('INSERT INTO modelo_abas SELECT ?,id FROM abas WHERE id=?').bind(m, a))];

/* Atividade: números, linha do tempo e quem fez o quê. dias 0 é hoje */
const SOMA = "SUM(e.tipo='viu') viu,SUM(e.tipo IN ('baixou','refez')) baixou,SUM(e.tipo='postou') postou", GENTE = "JOIN clientes c ON c.id=e.cliente AND c.origem<>'visita'";
async function atividade(x) {
  const q = x.url.searchParams, d = Math.min(400, Math.max(0, Number(q.get('dias')) || 0)), ini = instante(new Date(Date.parse(hoje()) - d * DIA).toISOString().slice(0, 10)), L = 'SELECT e.id,e.cliente,e.tipo,e.modelo,e.nome,e.ap,e.criado FROM eventos e ';
  if (q.has('cliente')) { const id = Number(q.get('cliente')) || 0, [l, n, v] = uns(await x.db.batch([x.db.prepare(L + 'WHERE e.cliente=? ORDER BY e.criado DESC,e.id DESC LIMIT 300').bind(id), x.db.prepare(`SELECT ${SOMA},SUM(e.tipo='abriu') abriu FROM eventos e WHERE e.cliente=?`).bind(id), x.db.prepare(`SELECT e.modelo,MAX(e.nome) nome,${SOMA},MAX(e.criado) ultimo FROM eventos e WHERE e.cliente=? AND e.modelo<>'' GROUP BY e.modelo ORDER BY baixou DESC,viu DESC`).bind(id)])); return { linha: l, num: n[0], videos: v }; }
  if (q.has('modelo')) { const [c] = uns(await x.db.batch([x.db.prepare(`SELECT e.cliente,${SOMA},MAX(CASE WHEN e.tipo IN ('baixou','refez') THEN e.criado END) quando,MAX(e.criado) ultimo FROM eventos e ${GENTE} WHERE e.modelo=? GROUP BY e.cliente ORDER BY quando DESC,ultimo DESC`).bind(String(q.get('modelo')))])); return { clientes: c }; }
  const [l, n, v, c, z] = uns(await x.db.batch([x.db.prepare(`${L}${GENTE} WHERE e.criado>=? ORDER BY e.criado DESC,e.id DESC LIMIT 400`).bind(ini), x.db.prepare(`SELECT COUNT(DISTINCT e.cliente) gente,${SOMA} FROM eventos e ${GENTE} WHERE e.criado>=?`).bind(ini), x.db.prepare(`SELECT e.modelo,MAX(e.nome) nome,${SOMA},COUNT(DISTINCT CASE WHEN e.tipo='baixou' THEN e.cliente END) quem FROM eventos e ${GENTE} WHERE e.criado>=? AND e.modelo<>'' GROUP BY e.modelo ORDER BY baixou DESC,viu DESC`).bind(ini), x.db.prepare(`SELECT e.cliente,${SOMA},SUM(e.tipo='abriu') abriu,MAX(e.criado) ultimo FROM eventos e ${GENTE} WHERE e.criado>=? GROUP BY e.cliente ORDER BY baixou DESC,ultimo DESC`).bind(ini), x.db.prepare("SELECT COUNT(DISTINCT e.cliente) n,SUM(e.tipo='viu') viu FROM eventos e JOIN clientes c ON c.id=e.cliente AND c.origem='visita' WHERE e.criado>=?").bind(ini)]));
  return { linha: l, num: n[0], videos: v, clientes: c, visitas: z[0] };
}
/* troca do ZIP: o arquivo novo assume o lugar, a data e o histórico do antigo, e o antigo sai */
async function trocaArq(x, v, novo) { await x.db.batch([x.db.prepare('UPDATE modelos SET saiu=?,criado=?,estado=?,fixo=?,ordem=? WHERE id=?').bind(v.saiu, v.criado, v.estado, v.fixo, v.ordem, novo), x.db.prepare('UPDATE criacoes SET modelo=?,senha=NULL,expira=0 WHERE modelo=?').bind(novo, v.id), x.db.prepare('UPDATE eventos SET modelo=? WHERE modelo=?').bind(novo, v.id), x.db.prepare('DELETE FROM modelo_abas WHERE modelo=?').bind(v.id), x.db.prepare('DELETE FROM modelos WHERE id=?').bind(v.id)]); await apagaPedacos(x, v); }
export const painel = {
  'GET atividade': atividade,
  'GET tudo': tudo,
  'GET cliente': x => ficha(x, Number(x.url.searchParams.get('id'))),
  'GET espaco': async x => { const { livre, total, cabem } = await espaco(x); return { livre, total, cabem }; },

  /* ---------- clientes ---------- */
  async 'POST cliente-novo'(x) {
    const nome = limpo(x.b.nome, 60), wa = zapOk(x.b.wa), h = hoje(), f = await config(x.db); if (nome.length < 2) throw new Erro('Escreva o nome da empresa.'); if (x.b.logo) imagem(x.b.logo, 6e5); const tst = !x.b.plano && x.b.preco === undefined, k = tst ? { plano: null, preco: 0, prontos: f.gratis, videos: 0 } : await combinado(x, x.b), vence = tst ? soma(h, f.dias) : dataOk(x.b.vence) ? x.b.vence : meses(h, 1);
    const c = await x.db.prepare("INSERT INTO clientes (nome,wa,insta,cidade,ramo,info,videos,preco,vence,dia,criado,chave,prontos,plano,teste,liberado,origem) VALUES (?,?,'',?,'Energia solar','',?,?,?,?,?,?,?,?,?,1,'painel') RETURNING id").bind(nome, wa, limpo(x.b.cidade, 60), k.videos, k.preco, vence, +vence.slice(8), Date.now(), sorteia(), k.prontos, k.plano, tst ? vence : null).first();
    if (x.b.logo) await poeLogo(x, c.id, x.b.logo); return ficha(x, c.id);
  },
  async 'POST cliente-dados'(x) { const c = await leC(x, x.b.id), d = dadosMarca(x.b); if (x.b.logo) imagem(x.b.logo, 6e5); await x.db.prepare('UPDATE clientes SET nome=?,wa=?,insta=?,cidade=?,cor1=?,cor2=?,frase=? WHERE id=?').bind(...d, c.id).run(); if (x.b.logo) await poeLogo(x, c.id, x.b.logo); return ficha(x, c.id); },
  async 'POST cliente-info'(x) { const c = await leC(x, x.b.id); await x.db.prepare('UPDATE clientes SET info=? WHERE id=?').bind(texto(x.b.info, 4000), c.id).run(); return ficha(x, c.id); },
  async 'POST assinatura'(x) {
    const c = await leC(x, x.b.id), k = await combinado(x, x.b); if (!dataOk(x.b.vence)) throw new Erro('Escolha a data do próximo pagamento.'); const v = x.b.vence;
    if (v !== c.vence && await x.db.prepare('SELECT 1 FROM pagamentos WHERE cliente=? AND ciclo>=?').bind(c.id, v).first()) throw new Erro('Esse mês já foi pago. Escolha uma data depois.');
    await x.db.batch([x.db.prepare('UPDATE clientes SET plano=?,preco=?,prontos=?,videos=?,vence=?,dia=?,teste=CASE WHEN teste IS NULL THEN NULL ELSE ? END WHERE id=?').bind(k.plano, k.preco, k.prontos, k.videos, v, v === c.vence ? c.dia : +v.slice(8), v, c.id), x.db.prepare('UPDATE entregas SET ciclo=? WHERE cliente=? AND ciclo=?').bind(v, c.id, c.vence)]); return ficha(x, c.id);
  },
  /* o dinheiro caiu: começa ou continua a assinatura. Guarda como estava, para poder desfazer */
  async 'POST caiu'(x) {
    const c = await leC(x, x.b.id), h = hoje(), f = await config(x.db); if (x.b.vence !== c.vence) throw new Erro('Esse pagamento já foi marcado.', 409); const s = situacao(c, h, f.tolerancia), p = c.quer && (c.teste || s.e === 'encerrada' || x.b.plano) ? await x.db.prepare('SELECT * FROM planos WHERE id=?').bind(c.quer).first() : x.b.plano ? await x.db.prepare('SELECT * FROM planos WHERE id=?').bind(Number(x.b.plano) || 0).first() : null;
    if (c.teste && !p && !(c.preco > 0)) throw new Erro('Escolha o plano que ele assinou.'); const k = p ? { plano: p.id, preco: p.preco, prontos: p.prontos, videos: p.videos } : c;
    /* de onde conta o mês novo: quem estava em teste ou ficou bloqueado começa hoje; o resto mantém o dia de sempre */
    const novoDia = c.teste || s.e === 'encerrada' || s.e === 'bloqueada' || dias(c.vence, h) > f.tolerancia, base = novoDia ? h : c.vence, dia = novoDia ? +base.slice(8) : c.dia, novo = meses(base, 1, dia), fe = (await x.db.prepare('SELECT COUNT(*) n FROM entregas WHERE cliente=? AND ciclo=?').bind(c.id, c.vence).first()).n, sobra = x.b.somar ? Math.max(0, c.videos + c.sobra - fe) : 0;
    const antes = JSON.stringify(Object.fromEntries(['vence', 'dia', 'sobra', 'ativa', 'teste', 'plano', 'preco', 'prontos', 'videos', 'liberado', 'pagou', 'pagador', 'negou', 'quer', 'sai'].map(q => [q, c[q]])));
    await x.db.batch([x.db.prepare('INSERT INTO pagamentos (cliente,ciclo,novo,valor,sobra,criado,antes,pagador) VALUES (?,?,?,?,?,?,?,?)').bind(c.id, c.vence, novo, k.preco, c.sobra, Date.now(), antes, c.pagador), x.db.prepare("UPDATE clientes SET vence=?,dia=?,sobra=?,ativa=1,teste=NULL,liberado=1,plano=?,preco=?,prontos=?,videos=?,pagou=NULL,pagador='',negou=NULL,quer=NULL,sai=NULL,cobrado=NULL WHERE id=? AND vence=?").bind(novo, dia, sobra, k.plano, k.preco, k.prontos, k.videos, c.id, c.vence)]); await anota(x, c.id, 'pagamento confirmado'); ev(x, c.id, 'pago'); return ficha(x, c.id);
  },
  async 'POST desfazer'(x) {
    const c = await leC(x, x.b.id), p = await x.db.prepare('SELECT * FROM pagamentos WHERE cliente=? ORDER BY id DESC LIMIT 1').bind(c.id).first(); if (!p || p.novo !== c.vence) throw new Erro('Não dá mais para desfazer esse pagamento.', 409); if (await x.db.prepare('SELECT 1 FROM entregas WHERE cliente=? AND ciclo=?').bind(c.id, c.vence).first()) throw new Erro('Já tem vídeo entregue neste mês novo. Tire ele antes de desfazer.', 409);
    const a = p.antes ? JSON.parse(p.antes) : { vence: p.ciclo, sobra: p.sobra }, q = Object.keys(a); await x.db.batch([x.db.prepare('DELETE FROM pagamentos WHERE id=?').bind(p.id), x.db.prepare(`UPDATE clientes SET ${q.map(k => k + '=?').join(',')} WHERE id=?`).bind(...q.map(k => a[k]), c.id)]); await x.db.prepare("DELETE FROM eventos WHERE id=(SELECT MAX(id) FROM eventos WHERE cliente=? AND tipo='pago')").bind(c.id).run(); await anota(x, c.id, 'pagamento desfeito'); return ficha(x, c.id);
  },
  async 'POST nao-caiu'(x) { const c = await leC(x, x.b.id); await x.db.prepare("UPDATE clientes SET pagou=NULL,negou=vence WHERE id=?").bind(c.id).run(); return ficha(x, c.id); },
  async 'POST voltar-pix'(x) { const c = await leC(x, x.b.id); await x.db.prepare('UPDATE clientes SET pagou=?,negou=NULL WHERE id=?').bind(Number(x.b.pagou) || Date.now(), c.id).run(); return ficha(x, c.id); },
  async 'POST cobrei'(x) { const c = await leC(x, x.b.id); await x.db.prepare('UPDATE clientes SET cobrado=? WHERE id=?').bind(Date.now(), c.id).run(); return tudo(x); },
  async 'POST liberar'(x) { const c = await leC(x, x.b.id); await x.db.prepare('UPDATE clientes SET liberado=1 WHERE id=?').bind(c.id).run(); await anota(x, c.id, 'vídeo grátis liberado'); return ficha(x, c.id); },
  async 'POST ativa'(x) { const c = await leC(x, x.b.id); await x.db.prepare('UPDATE clientes SET ativa=? WHERE id=?').bind(x.b.ativa ? 1 : 0, c.id).run(); return ficha(x, c.id); },
  /* recado resolvido: link pedido, vídeo que não saiu, pedido de exclusão que a pessoa desistiu */
  async 'POST resolvi'(x) { const c = await leC(x, x.b.id); if (x.b.o === 'link') await x.db.prepare('UPDATE clientes SET esqueceu=NULL WHERE id=?').bind(c.id).run(); if (x.b.o === 'falha') await x.db.prepare('UPDATE criacoes SET falhou=NULL WHERE cliente=?').bind(c.id).run(); if (x.b.o === 'excluir') await x.db.prepare('UPDATE clientes SET excluir=NULL WHERE id=?').bind(c.id).run(); return tudo(x); },
  /* link de acesso. Pedir um novo derruba o anterior e os aparelhos que entraram por ele */
  async 'POST link'(x) { const c = await leC(x, x.b.id); let k = c.chave; if (!k || x.b.novo) { k = sorteia(); await x.db.batch([x.db.prepare('UPDATE clientes SET chave=? WHERE id=?').bind(k, c.id), ...x.b.novo ? [x.db.prepare('DELETE FROM acessos WHERE cliente=?').bind(c.id)] : []]); await anota(x, c.id, 'link de acesso novo'); } return { chave: k, ...await ficha(x, c.id) }; },
  async 'POST ver'(x) { const c = await leC(x, x.b.id); return json({ vai: '/app' }, 200, { 'set-cookie': await abreApp(x, c.id, 2) }); },
  async 'POST cliente-apagar'(x) {
    const c = await leC(x, x.b.id); if (limpo(x.b.nome, 60).toLowerCase() !== c.nome.toLowerCase()) throw new Erro('Escreva o nome igual está no cadastro.'); if (x.env.ARQ) for (const a of (await x.db.prepare("SELECT id FROM arquivos WHERE cliente=? AND dado IS NULL AND tipo<>'link'").bind(c.id).all()).results) await x.env.ARQ.delete(a.id);
    await x.db.batch([...['arquivos', 'entregas', 'pagamentos', 'envios', 'criacoes', 'acessos', 'logins', 'historico', 'eventos'].map(t => x.db.prepare(`DELETE FROM ${t} WHERE cliente=?`).bind(c.id)), x.db.prepare('DELETE FROM ajustes WHERE k=?').bind('marca-' + c.id), x.db.prepare('DELETE FROM ajustes WHERE k=?').bind('logo-' + c.id), x.db.prepare('DELETE FROM clientes WHERE id=?').bind(c.id)]); await anota(x, 0, 'cliente apagado'); return tudo(x);
  },

  /* ---------- vídeos exclusivos ---------- */
  async 'POST entregar'(x) {
    const c = await leC(x, x.b.id), nome = limpo(x.b.nome, 80), leg = texto(x.b.legenda, 3000), v = x.b.entrega ? await x.db.prepare('SELECT * FROM entregas WHERE id=? AND cliente=?').bind(Number(x.b.entrega) || 0, c.id).first() : null; if (x.b.entrega && !v) throw new Erro('Vídeo não encontrado.', 404); let arq = null, url = null;
    if (x.b.arquivo) { arq = (await x.db.prepare("SELECT id FROM arquivos WHERE id=? AND cliente=? AND tipo='entrega'").bind(String(x.b.arquivo), c.id).first())?.id; if (!arq) throw new Erro('O vídeo não chegou inteiro. Envie de novo.'); } else if (x.b.url) url = endereco(x.b.url).href;
    if (!arq && !url) { if (!v) throw new Erro('Escolha o vídeo ou cole o link dele.'); arq = v.arquivo; url = v.url; } if (!v) { await x.db.prepare('INSERT INTO entregas (cliente,ciclo,nome,criado,legenda,arquivo,url) VALUES (?,?,?,?,?,?,?)').bind(c.id, c.vence, nome, Date.now(), leg, arq, url).run(); return ficha(x, c.id); }
    const volta = arq !== v.arquivo || url !== v.url || v.estado === 'ajuste'; await x.db.prepare('UPDATE entregas SET nome=?,legenda=?,arquivo=?,url=?,estado=?,pedido=? WHERE id=?').bind(nome, leg, arq, url, volta ? 'novo' : v.estado, volta ? '' : v.pedido, v.id).run(); if (v.arquivo && v.arquivo !== arq) await tiraArq(x, v.arquivo); return ficha(x, c.id);
  },
  async 'POST tirar-entrega'(x) { const c = await leC(x, x.b.id), v = await x.db.prepare('DELETE FROM entregas WHERE id=? AND cliente=? RETURNING arquivo').bind(Number(x.b.entrega) || 0, c.id).first(); if (v?.arquivo) await tiraArq(x, v.arquivo); return ficha(x, c.id); },
  /* ---------- materiais ---------- */
  async 'POST foto'(x) {
    const c = await leC(x, x.b.id), f = imagem(x.b.dado, 18e5), m = imagem(x.b.mini, 12e4), k = sorteia(); if ((await x.db.prepare('SELECT COUNT(*) n FROM arquivos WHERE cliente=?').bind(c.id).first()).n >= 120) throw new Erro('Esse cliente já tem 120 arquivos. Tire alguns antes.'); if (x.env.ARQ) await x.env.ARQ.put(k, bytes(f.dado), { httpMetadata: { contentType: f.mime } });
    await x.db.prepare("INSERT INTO arquivos (id,cliente,tipo,nome,mime,mini,dado,criado) VALUES (?,?,'foto',?,?,?,?,?)").bind(k, c.id, limpo(x.b.nome, 80), f.mime, m.dado, x.env.ARQ ? null : f.dado, Date.now()).run(); return { id: k };
  },
  async 'POST material-link'(x) { const c = await leC(x, x.b.id), u = endereco(x.b.url); await x.db.prepare("INSERT INTO arquivos (id,cliente,tipo,nome,dado,criado) VALUES (?,?,'link',?,?,?)").bind(sorteia(), c.id, limpo(x.b.nome, 80) || u.hostname.replace(/^www\./, ''), u.href, Date.now()).run(); return ficha(x, c.id); },
  async 'POST tirar-material'(x) { const c = await leC(x, x.b.id), a = await x.db.prepare("DELETE FROM arquivos WHERE id=? AND cliente=? AND tipo NOT IN ('logo','entrega') RETURNING id,tipo,dado IS NULL g").bind(String(x.b.arquivo ?? ''), c.id).first(); if (a && a.g && a.tipo !== 'link' && x.env.ARQ) await x.env.ARQ.delete(a.id); return ficha(x, c.id); },
  /* arquivo grande sobe em partes, quando o R2 estiver ligado */
  async 'POST video-inicio'(x) {
    if (!x.env.ARQ) throw new Erro('O envio de arquivo de vídeo ainda não foi ligado. Cole o link dele.', 503); const c = await leC(x, x.b.id), tipo = x.b.tipo === 'entrega' ? 'entrega' : 'video', mime = String(x.b.mime ?? ''), n = Number(x.b.tam); if (!/^video\/[a-z0-9.+-]{1,40}$/.test(mime) || tipo === 'entrega' && !/\/(mp4|quicktime|webm)$/.test(mime)) throw new Erro('Esse formato não serve. Mande o vídeo em MP4.'); if (!(n > 0 && n <= VIDEO)) throw new Erro('O vídeo pode ter até 1 GB. Se for maior, cole o link dele.', 413);
    const velho = Date.now() - DIA; for (const a of (await x.db.prepare("SELECT id FROM arquivos WHERE cliente=? AND tipo='entrega' AND criado<? AND id NOT IN (SELECT arquivo FROM entregas WHERE arquivo IS NOT NULL)").bind(c.id, velho).all()).results) await tiraArq(x, a.id); const k = sorteia(), m = await x.env.ARQ.createMultipartUpload(k, { httpMetadata: { contentType: mime } });
    await x.db.batch([x.db.prepare('DELETE FROM envios WHERE criado<?').bind(velho), x.db.prepare('INSERT INTO envios VALUES (?,?,?,?,?,?,?)').bind(k, c.id, tipo, m.uploadId, limpo(x.b.nome, 80), mime, Date.now())]); return { k, parte: PARTE };
  },
  async 'POST video-fim'(x) {
    const e = await envio(x, x.b.k), p = ids(x.b.partes).map((t, i) => ({ partNumber: i + 1, etag: String(t) })); let o; try { o = await x.env.ARQ.resumeMultipartUpload(e.id, e.up).complete(p); } catch { throw new Erro('O vídeo não chegou inteiro. Envie de novo.'); } if (o.size > VIDEO) { await x.env.ARQ.delete(e.id); throw new Erro('O vídeo pode ter até 1 GB.', 413); }
    await x.db.batch([x.db.prepare('INSERT INTO arquivos (id,cliente,tipo,nome,mime,criado) VALUES (?,?,?,?,?,?)').bind(e.id, e.cliente, e.tipo, e.nome, e.mime, Date.now()), x.db.prepare('DELETE FROM envios WHERE id=?').bind(e.id)]); return { arquivo: e.id };
  },

  /* ---------- modelos ---------- */
  async 'POST modelo-novo'(x) {
    const nome = limpo(x.b.nome, 80) || 'Vídeo novo', i = info(x.b.info), tam = inteiro(x.b.tam, 1, 12e7, 'Esse vídeo passou do tamanho. Peça o base.mp4 com no máximo 9 Mbps.'); for (const v of (await x.db.prepare("SELECT * FROM modelos WHERE estado='subindo' AND criado<?").bind(Date.now() - 7 * DIA).all()).results) { await apagaPedacos(x, v); await x.db.prepare('DELETE FROM modelos WHERE id=?').bind(v.id).run(); } if (x.b.troca) i.troca = (await leModelo(x, x.b.troca)).id; const g = await escolheBanco(x, tam), id = sorteia(6);
    await x.db.batch([x.db.prepare("INSERT INTO modelos (id,nome,legenda,info,guarda,tam,estado,criado) VALUES (?,?,?,?,?,?,'subindo',?)").bind(id, nome, texto(x.b.legenda, 3000), JSON.stringify(i), g, tam, Date.now()), ...poeAbas(x, id, x.b.abas)]); return { id, pedaco: PEDACO };
  },
  /* para continuar um envio que parou: o que já chegou e o tamanho de cada arquivo */
  'GET modelo-partes': async x => { const m = await leModelo(x, x.url.searchParams.get('id')); if (m.estado !== 'subindo') throw new Erro('Esse vídeo já foi enviado inteiro.', 409); return { tem: (await quePedacos(x, m)).map(p => p.arq + '.' + p.n), tams: JSON.parse(m.info).tams || {}, pedaco: PEDACO }; },
  /* confere se chegou tudo antes de pôr no ar */
  async 'POST modelo-pronto'(x) {
    const m = await leModelo(x, x.b.id), p = await quePedacos(x, m), a = {}; for (const k of [...ARQS, ...ARTE.filter(k => x.b.arq?.[k])]) { const n = inteiro(x.b.arq?.[k], 1, 400, 'Faltou um pedaço do vídeo. Continue o envio.'); for (let i = 0; i < n; i++) if (!p.some(q => q.arq === k && q.n === i)) throw new Erro('Faltou um pedaço do vídeo. Continue o envio.', 409); a[k] = n; }
    const no = !!x.b.publicar, i = JSON.parse(m.info), c = Number(x.b.capa); if (c >= 0 && c <= i.total) i.capa = c; await x.db.prepare('UPDATE modelos SET arq=?,info=?,estado=?,saiu=? WHERE id=?').bind(JSON.stringify(a), JSON.stringify({ ...i, troca: undefined }), no ? 'no_ar' : 'rascunho', no ? Date.now() : null, m.id).run();
    if (i.troca) { const v = await x.db.prepare('SELECT * FROM modelos WHERE id=?').bind(i.troca).first(); if (v) { await trocaArq(x, v, m.id); } } return tudo(x);
  },
  /* troca só a capa de um vídeo que já existe */
  async 'POST modelo-capa'(x) {
    const m = await leModelo(x, x.b.id); if (m.guarda === 'site' || m.estado === 'subindo') throw new Erro('A capa deste vídeo não muda por aqui.'); const p = await quePedacos(x, m), a = JSON.parse(m.arq); for (const k of ARTE) { const n = inteiro(x.b.arq?.[k], 1, 20, 'A capa não chegou inteira. Tente de novo.'); for (let i = 0; i < n; i++) if (!p.some(q => q.arq === k && q.n === i)) throw new Erro('A capa não chegou inteira. Tente de novo.', 409); a[k] = n; }
    await x.db.prepare('UPDATE modelos SET arq=?,info=? WHERE id=?').bind(JSON.stringify(a), JSON.stringify({ ...JSON.parse(m.info), av: Date.now() }), m.id).run(); return tudo(x);
  },
  async 'POST modelo-salvar'(x) { const m = await leModelo(x, x.b.id), nome = limpo(x.b.nome, 80); if (nome.length < 2) throw new Erro('Escreva o nome do vídeo.'); await x.db.batch([x.db.prepare('UPDATE modelos SET nome=?,legenda=? WHERE id=?').bind(nome, texto(x.b.legenda, 3000), m.id), ...poeAbas(x, m.id, x.b.abas)]); return tudo(x); },
  async 'POST modelo-estado'(x) { const m = await leModelo(x, x.b.id); if (m.estado === 'subindo') throw new Erro('O envio deste vídeo ainda não terminou.'); await x.db.prepare('UPDATE modelos SET estado=?1,saiu=CASE WHEN ?1=\'no_ar\' THEN COALESCE(saiu,?2) ELSE saiu END WHERE id=?3').bind(x.b.no ? 'no_ar' : 'rascunho', Date.now(), m.id).run(); return tudo(x); },
  async 'POST modelo-fixar'(x) { const m = await leModelo(x, x.b.id); await x.db.batch([x.db.prepare('UPDATE modelos SET fixo=0 WHERE fixo=1'), x.db.prepare('UPDATE modelos SET fixo=? WHERE id=?').bind(x.b.fixo ? 1 : 0, m.id)]); return tudo(x); },
  async 'POST modelo-apagar'(x) { const m = await leModelo(x, x.b.id); await apagaPedacos(x, m); await x.db.batch([x.db.prepare('DELETE FROM modelos WHERE id=?').bind(m.id), x.db.prepare('DELETE FROM modelo_abas WHERE modelo=?').bind(m.id)]); return tudo(x); },

  /* ---------- abas ---------- */
  async 'POST aba-salvar'(x) {
    const e = String(x.b.epoca || ''), nome = limpo(x.b.nome, 30) || EPOCAS[e]?.[0] || '', md = d => /^(0[1-9]|1[0-2])-([0-2]\d|3[01])$/.test(d || '') && dataOk('2028-' + d); if (nome.length < 2) throw new Erro('Escreva o nome da aba.'); if (e && e !== 'outra' && !EPOCAS[e]) throw new Erro('Escolha a época de novo.'); if (e === 'outra' && !(md(x.b.de) && md(x.b.ate))) throw new Erro('Escolha as duas datas: quando aparece e quando some.');
    const v = [nome, x.b.fixa ? 1 : 0, e || null, e === 'outra' ? x.b.de : null, e === 'outra' ? x.b.ate : null]; if (x.b.id) { const u = await x.db.prepare('UPDATE abas SET nome=?,fixa=?,epoca=?,de=?,ate=? WHERE id=?').bind(...v, Number(x.b.id) || 0).run(); if (!u.meta.changes) throw new Erro('Essa aba não existe mais.', 404); } else { if ((await x.db.prepare('SELECT COUNT(*) n FROM abas').first()).n >= 40) throw new Erro('Já tem 40 abas. Apague alguma antes.'); await x.db.prepare('INSERT INTO abas (nome,fixa,epoca,de,ate,ordem) SELECT ?,?,?,?,?,COALESCE(MAX(ordem),0)+1 FROM abas').bind(...v).run(); } return tudo(x);
  },
  async 'POST aba-fixar'(x) { await x.db.prepare('UPDATE abas SET fixa=? WHERE id=?').bind(x.b.fixa ? 1 : 0, Number(x.b.id) || 0).run(); return tudo(x); },
  async 'POST abas-ordem'(x) { const l = ids(x.b.ids).map(Number).filter(Number.isInteger); if (l.length) await x.db.batch(l.map((i, n) => x.db.prepare('UPDATE abas SET ordem=? WHERE id=?').bind(n + 1, i))); return tudo(x); },
  /* imagem da bolinha. Sem imagem, volta a usar a capa do vídeo mais novo */
  async 'POST aba-img'(x) {
    const i = Number(x.b.id) || 0, k = 'aba-img-' + i, f = x.b.img ? imagem(x.b.img, 2e5) : null, v = await leAjuste(x.db, k), n = sorteia(); if (i && !await x.db.prepare('SELECT 1 FROM abas WHERE id=?').bind(i).first()) throw new Erro('Essa aba não existe mais.', 404);
    await x.db.batch([x.db.prepare("DELETE FROM arquivos WHERE id=? AND tipo='aba'").bind(v || ''), ...f ? [x.db.prepare("INSERT INTO arquivos (id,cliente,tipo,mime,dado,criado) VALUES (?,0,'aba',?,?,?)").bind(n, f.mime, f.dado, Date.now()), gravaAjuste(x.db, k, n)] : [x.db.prepare('DELETE FROM ajustes WHERE k=?').bind(k)]]); return tudo(x);
  },
  async 'POST aba-apagar'(x) { const i = Number(x.b.id) || 0; await x.db.batch([x.db.prepare("DELETE FROM arquivos WHERE tipo='aba' AND id=(SELECT json_extract(v,'$') FROM ajustes WHERE k=?)").bind('aba-img-' + i), x.db.prepare('DELETE FROM ajustes WHERE k=?').bind('aba-img-' + i), x.db.prepare('DELETE FROM modelo_abas WHERE aba=?').bind(i), x.db.prepare('DELETE FROM abas WHERE id=?').bind(i)]); return tudo(x); },

  /* ---------- planos e ajustes ---------- */
  async 'POST plano-salvar'(x) { const nome = limpo(x.b.nome, 30); if (nome.length < 2) throw new Erro('Escreva o nome do plano.'); const v = [nome, dinheiro(x.b.preco, 'Confira o preço do plano.'), inteiro(x.b.prontos, 0, 500, 'Diga quantos vídeos prontos por mês.'), inteiro(x.b.videos, 0, 200, 'Diga quantos vídeos exclusivos por mês.'), limpo(x.b.texto, 120), x.b.publico ? 1 : 0]; if (v[5] && !(v[1] > 0)) throw new Erro('Para mostrar o plano, coloque o preço.'); if (x.b.id) await x.db.prepare('UPDATE planos SET nome=?,preco=?,prontos=?,videos=?,texto=?,publico=? WHERE id=?').bind(...v, Number(x.b.id) || 0).run(); else await x.db.prepare('INSERT INTO planos (nome,preco,prontos,videos,texto,publico,ordem) SELECT ?,?,?,?,?,?,COALESCE(MAX(ordem),0)+1 FROM planos').bind(...v).run(); return tudo(x); },
  async 'POST plano-apagar'(x) { const i = Number(x.b.id) || 0; await x.db.batch([x.db.prepare('UPDATE clientes SET plano=NULL WHERE plano=?').bind(i), x.db.prepare('UPDATE clientes SET quer=NULL WHERE quer=?').bind(i), x.db.prepare('DELETE FROM planos WHERE id=?').bind(i)]); return tudo(x); },
  async 'POST ajustes'(x) { const f = await config(x.db), b = x.b, n = { cadastro: b.cadastro === undefined ? f.cadastro : !!b.cadastro, liberar: b.liberar === undefined ? f.liberar : b.liberar === 'hora' ? 'hora' : 'eu', dias: b.dias === undefined ? f.dias : inteiro(b.dias, 1, 60, 'O teste pode ter de 1 a 60 dias.'), gratis: b.gratis === undefined ? f.gratis : inteiro(b.gratis, 0, 20, 'O teste pode ter de 0 a 20 vídeos.'), tolerancia: b.tolerancia === undefined ? f.tolerancia : inteiro(b.tolerancia, 0, 30, 'A tolerância pode ser de 0 a 30 dias.'), ajuda: b.ajuda === undefined ? f.ajuda : zapOk(b.ajuda, 1), dono: b.dono === undefined ? f.dono : dono(b.dono) }; await gravaAjuste(x.db, 'config', n).run(); return tudo(x); },
  /* aparência da logo: id 0 vale para todos; sem estilo, o cliente volta a seguir o de todos. tirar: apaga os que são só de um cliente */
  async 'POST estilo'(x) { const c = x.b.id ? await leC(x, x.b.id) : null, k = c ? 'logo-' + c.id : 'logo'; await x.db.batch([x.b.estilo ? gravaAjuste(x.db, k, estiloOk(x.b.estilo)) : x.db.prepare('DELETE FROM ajustes WHERE k=?').bind(k), ...!c && x.b.tirar ? [x.db.prepare("DELETE FROM ajustes WHERE k LIKE 'logo-%'")] : []]); return tudo(x); },
  /* trocar a conta que recebe pede a senha de novo */
  async 'POST pix'(x) { await conferePainel(x, x.b.senha); const p = confere(x.b); await gravaAjuste(x.db, 'pix', p).run(); await anota(x, 0, 'painel: trocou o Pix'); return tudo(x); },
  async 'POST senha'(x) { const nova = senhaOk(x.b.nova), sal = sorteia(); await conferePainel(x, x.b.atual); await x.db.batch([x.db.prepare('UPDATE senha SET sal=?,hash=?').bind(sal, await hashSenha(nova, sal)), x.db.prepare('DELETE FROM sessoes')]); await anota(x, 0, 'painel: senha nova'); return json({ ok: 1 }, 200, { 'set-cookie': await abrePainel(x) }); },
  async 'POST sair'(x) { await (x.b.todos ? x.db.prepare('DELETE FROM sessoes') : x.db.prepare('DELETE FROM sessoes WHERE hash=?').bind(x.adm)).run(); return json({ ok: 1 }, 200, { 'set-cookie': cookie(PAINEL, '', 0) }); },

  /* ---------- avisos no celular ---------- */
  'GET aviso-chave': async x => ({ chave: (await chaves(x.db)).pub }),
  async 'POST aviso-ligar'(x) { const e = String(x.b.endereco || ''); if (!enderecoOk(e)) throw new Erro('Este navegador não recebe avisos. Use o Chrome.'); await x.db.batch([x.db.prepare('INSERT OR REPLACE INTO avisos VALUES (?,?)').bind(e, Date.now()), x.db.prepare('DELETE FROM avisos WHERE endereco NOT IN (SELECT endereco FROM avisos ORDER BY criado DESC LIMIT 10)')]); avisa(x, 'Avisos ligados', 'É assim que você vai saber quando alguém pagar ou pedir algo.', '#inicio'); return tudo(x); },
  async 'POST aviso-desligar'(x) { await x.db.prepare('DELETE FROM avisos WHERE endereco=?').bind(String(x.b.endereco || '')).run(); return tudo(x); },
  'GET recado': async x => await leAjuste(x.db, 'recado') || {}
};
/* pedaços: do modelo, em texto; do vídeo grande, direto */
export async function pedacoModelo(x) {
  const q = x.url.searchParams, m = await leModelo(x, q.get('id')), arq = q.get('arq'), n = Number(q.get('n')); const soArte = ARTE.includes(arq); if (!(m.estado === 'subindo' ? soArte || ARQS.includes(arq) : soArte && m.guarda !== 'site') || !Number.isInteger(n) || n < 0 || n > 399) throw new Erro('Pedido inválido.'); const d = await x.req.text(); if (!d.length || d.length > PEDACO * 1.34 + 8 || d.length % 4 || !/^[A-Za-z0-9+/]{4}/.test(d.slice(0, 8)) || !/^[A-Za-z0-9+/]*={0,2}$/.test(d.slice(-200))) throw new Erro('Esse pedaço chegou com defeito.'); await poePedaco(x, m, arq, n, d); return { ok: 1 };
}
export async function parteVideo(x) { const e = await envio(x, x.url.searchParams.get('k')), n = Number(x.url.searchParams.get('n')), d = await x.req.arrayBuffer(); if (!Number.isInteger(n) || n < 1 || n > VIDEO / PARTE + 1 || !d.byteLength || d.byteLength > PARTE) throw new Erro('Pedido inválido.'); return { etag: (await x.env.ARQ.resumeMultipartUpload(e.id, e.up).uploadPart(n, d)).etag }; }
