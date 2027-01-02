/* Área do cliente. Tudo aqui parte do cliente da sessão: nenhum pedido escolhe de quem são os dados. */
import { Erro, json, sorteia, sha, igual, hashSenha, hoje, limite, limpo, texto, imagem, zapOk, senhaOk, config, estiloDe, leAjuste, cookie, APP, anota, abreApp, DIA, ev } from './base.js';
import { janela, instante, soma } from './datas.js';
import { TERMOS } from './publico.js';
import { situacao, inicioUso, restam, chaveMarca, EXTRA } from './conta.js';
import { codigo } from './pix.js';
import { vitrine, paraTela, leModelo, enderecos, semeia, entregaPedaco, FECHADOS } from './modelos.js';
import { avisa } from './avisos.js';
import { arquivo, poeLogo } from './arquivos.js';
const leC = async x => { const c = await x.db.prepare('SELECT * FROM clientes WHERE id=?').bind(x.cli.cliente).first(); if (!c) throw new Erro('Essa conta não existe mais.', 401, { sair: 1 }); return c; };
const usados = async (x, c, h) => { const r = await x.db.prepare('SELECT COUNT(*) n, COALESCE(SUM(criado>=?2),0) m FROM criacoes WHERE cliente=?1 AND criado>=?3').bind(c.id, c.pagou || 9e15, inicioUso(c, h)).first(); return { n: r.n, extra: r.m }; };
const insta = v => { const i = limpo(v, 120).replace(/^https?:\/\/(www\.)?instagram\.com\//i, '').replace(/^@/, '').replace(/[/?].*$/, '').toLowerCase(); if (i && !/^[a-z0-9._]{1,30}$/.test(i)) throw new Erro('Confira o Instagram. Exemplo: @empresa'); return i; };
export const dadosMarca = b => { const nome = limpo(b.nome, 60), cor = v => { v = String(v ?? ''); if (v && !/^#[0-9a-f]{6}$/i.test(v)) throw new Erro('Escolha as cores de novo.'); return v.toLowerCase(); }; if (nome.length < 2) throw new Erro('Escreva o nome da empresa.'); return [nome, zapOk(b.wa), insta(b.insta), limpo(b.cidade, 60), cor(b.cor1), cor(b.cor2), limpo(b.frase, 60)]; };

/* tudo que a tela do cliente precisa, num pedido só */
async function inicio(x, semVisto) {
  await semeia(x); const h = hoje(), [c, f, pix] = await Promise.all([leC(x), config(x.db), leAjuste(x.db, 'pix')]), s = situacao(c, h, f.tolerancia), u = await usados(x, c, h), v = await vitrine(x, h);
  const [cr, en, pg, lg, pn] = await x.db.batch([x.db.prepare('SELECT id,modelo,nome,marca,criado,ultimo,feito FROM criacoes WHERE cliente=? ORDER BY ultimo DESC LIMIT 300').bind(c.id), x.db.prepare('SELECT id,nome,legenda,arquivo,url,estado,pedido,criado FROM entregas WHERE cliente=? AND (arquivo IS NOT NULL OR url IS NOT NULL) ORDER BY id DESC LIMIT 300').bind(c.id), x.db.prepare('SELECT valor,ciclo,novo,criado FROM pagamentos WHERE cliente=? ORDER BY id DESC LIMIT 24').bind(c.id), x.db.prepare('SELECT wa FROM logins WHERE cliente=?').bind(c.id), x.db.prepare('SELECT nome FROM planos WHERE id=?').bind(c.plano || 0)]).then(r => r.map(q => q.results));
  const mk = chaveMarca(c.nome), meus = new Map(cr.filter(q => q.marca === mk).map(q => [q.modelo, q])), novoDesde = Math.max(c.visto || 0, Date.now() - 45 * DIA), viu = x.cli.papel ? c.visto : Date.now();
  if (!x.cli.papel && !semVisto && Date.now() - (c.visto || 0) > 6e5) x.depois(x.db.prepare('UPDATE clientes SET visto=? WHERE id=?').bind(viu, c.id).run());
  if (!x.cli.papel && !semVisto) ev(x, c.id, 'abriu', '', '', 30);
  const quer = c.teste || s.e === 'encerrada', pl = quer ? (await x.db.prepare('SELECT id,nome,preco,prontos,videos,texto FROM planos WHERE publico=1 ORDER BY ordem,preco').all()).results : [], cod = n => pix && n > 0 ? codigo(pix, n) : null;
  return {
    hoje: h, ver: x.cli.papel === 2, ajuda: f.ajuda, recebe: pix?.nome || '',
    conta: { id: c.id, visita: c.origem === 'visita', nome: c.nome, wa: c.wa, insta: c.insta, cidade: c.cidade, logo: c.logo, cor1: c.cor1, cor2: c.cor2, frase: c.frase, estilo: await estiloDe(x.db, c.id), ...s, prontos: c.prontos, usados: u.n, restam: restam(c, s, u.n, u.extra), vira: c.teste ? null : janela(c.vence, c.dia, h).fim, videos: c.videos, preco: c.preco, vence: c.vence, plano: c.plano, planoNome: pn[0]?.nome || '', liberado: !!c.liberado, codigo: c.codigo, entrada: lg[0]?.wa || '', pagador: c.pagador, pediuSair: !!c.sai, excluir: !!c.excluir, quer: c.quer },
    pix: c.preco > 0 && !c.teste && !['encerrada', 'pausada'].includes(s.e) ? cod(c.preco) : null, planos: pl.map(p => ({ ...p, pix: cod(p.preco) })), pagos: pg, exclusivos: en, abas: v.abas, todosImg: v.todos,
    modelos: v.modelos.map(m => ({ ...paraTela(m, 'a'), novo: !meus.has(m.id) && m.saiu > novoDesde && !!c.visto || undefined, meu: meus.get(m.id)?.ultimo, feito: !!meus.get(m.id)?.feito })),
    antigos: cr.filter(q => q.marca === mk && !v.modelos.some(m => m.id === q.modelo)).map(q => ({ id: q.modelo, nome: q.nome, ultimo: q.ultimo, feito: !!q.feito }))
  };
}
const MOTIVO = { pausada: 'Sua assinatura está pausada. Fale com a gente para voltar.', teste_fim: 'Seu teste grátis terminou. Escolha um plano para continuar.', encerrada: 'Sua assinatura terminou. Escolha um plano para voltar.', bloqueada: 'Para voltar a baixar vídeos novos, falta o pagamento. Nada foi apagado.', conferindo: 'Estamos conferindo o seu Pix. Assim que cair, tudo é liberado.' };
export const app = {
  'GET inicio': x => inicio(x),
  /* autoriza um vídeo: conta no limite na hora. Repetir o mesmo vídeo, com a mesma empresa, é grátis */
  async 'POST baixar'(x, denovo) {
    const h = hoje(), [c, f] = await Promise.all([leC(x), config(x.db)]), m = await leModelo(x, x.b.modelo), s = situacao(c, h, f.tolerancia), mk = chaveMarca(c.nome), ex = await x.db.prepare('SELECT * FROM criacoes WHERE cliente=? AND modelo=? AND marca=?').bind(c.id, m.id, mk).first(), nega = (motivo, msg) => { throw new Erro(msg, 402, { motivo }); };
    if (c.origem === 'visita') nega('dados', 'Coloque o nome e o WhatsApp da sua empresa para fazer o vídeo.'); if (ex ? !s.refaz : !s.usa) nega(s.e, MOTIVO[s.e] || 'Sua conta não está liberada agora.'); if (!ex && m.estado !== 'no_ar') throw new Erro('Esse vídeo saiu da biblioteca.', 404); if (c.teste && !c.liberado && !ex) nega('liberar', 'Falta liberar o seu vídeo grátis.');
    await limite(x.db, 'bx-' + c.id, 40, 86400, 'Você já baixou muitos vídeos hoje. Tente de novo amanhã.'); const t = sorteia(), a = Date.now(), ts = await sha(t); let id = ex?.id;
    if (ex) await x.db.prepare('UPDATE criacoes SET senha=?,expira=?,ultimo=?,vezes=vezes+1,falhou=NULL WHERE id=?').bind(ts, a + 36e5, a, ex.id).run();
    else { // confere e grava no mesmo comando: dois toques juntos não passam do limite
      const r = await x.db.prepare('INSERT INTO criacoes (cliente,modelo,nome,marca,senha,expira,vezes,criado,ultimo) SELECT ?1,?2,?3,?4,?5,?6,1,?7,?7 WHERE (SELECT COUNT(*) FROM criacoes WHERE cliente=?1 AND criado>=?8)<?9 OR (?10=1 AND (SELECT COUNT(*) FROM criacoes WHERE cliente=?1 AND criado>=?11)<?12) RETURNING id').bind(c.id, m.id, m.nome, mk, ts, a + 36e5, a, inicioUso(c, h), c.prontos, s.e === 'conferindo' ? 1 : 0, c.pagou || a, EXTRA).first().catch(e => { if (!denovo && /UNIQUE/i.test(e.message)) return 0; throw e; });
      if (r === 0) return app['POST baixar'](x, 1); // dois toques no mesmo vídeo
      if (!r) nega(c.teste ? 'gratis' : 'limite', c.teste ? 'Você já baixou o seu vídeo grátis. Assine para baixar este.' : `Você usou os ${c.prontos} vídeos deste mês.`); id = r.id;
    }
    return { id, numero: 'NV-' + String(id).padStart(6, '0'), arq: enderecos(m, 'a', FECHADOS, t), texto: m.guarda !== 'site', bytes: JSON.parse(m.info).bytes };
  },
  async 'POST baixei'(x) { const r = await x.db.prepare('UPDATE criacoes SET feito=?,falhou=NULL,senha=NULL,expira=0 WHERE id=? AND cliente=? RETURNING modelo,nome,vezes').bind(Date.now(), Number(x.b.id) || 0, x.cli.cliente).first(); if (r) ev(x, x.cli.cliente, r.vezes > 1 ? 'refez' : 'baixou', r.modelo, r.nome); return inicio(x, 1); },
  /* toques que só a tela conhece: assistiu, mandou para postar, copiou o texto, olhou os planos, a capa não abriu */
  async 'POST ev'(x) { const t = String(x.b.t || ''); if (!['viu', 'postou', 'copiou', 'planos', 'pix', 'capa_erro'].includes(t)) throw new Erro('Pedido inválido.'); await limite(x.db, 'ev-' + x.cli.cliente, 400, 86400); const m = x.b.m ? await leModelo(x, x.b.m) : null; ev(x, x.cli.cliente, t, m?.id || '', m?.nome || '', 10); return { ok: 1 }; },
  /* o aparelho não conseguiu: o dono fica sabendo e pode mandar o vídeo pronto */
  async 'POST falhou'(x) { const r = await x.db.prepare('UPDATE criacoes SET falhou=? WHERE id=? AND cliente=? AND feito IS NULL AND falhou IS NULL RETURNING nome,modelo').bind(limpo(x.b.porque, 120) || 'não terminou', Number(x.b.id) || 0, x.cli.cliente).first(); if (r) { ev(x, x.cli.cliente, 'falhou', r.modelo, r.nome); const c = await leC(x); avisa(x, 'Vídeo não saiu', `${c.nome} não conseguiu baixar "${r.nome}".`, '#c/' + c.id); } return { ok: 1 }; },
  /* só as cores: não precisa de nome nem WhatsApp */
  async 'POST cores'(x) { const c = await leC(x), d = dadosMarca({ nome: 'ok', cor1: x.b.cor1, cor2: x.b.cor2 }); await x.db.prepare('UPDATE clientes SET cor1=?,cor2=? WHERE id=?').bind(d[4], d[5], c.id).run(); return { ok: 1 }; },
  async 'POST empresa'(x) { const c = await leC(x), d = dadosMarca(x.b);
    if (c.origem === 'visita') { // a visita virou cadastro: o teste começa agora
      const wa = zapOk(x.b.wa, 1), f = await config(x.db), h = hoje(), fim = soma(h, f.dias); await limite(x.db, 'novo-' + x.ip, 5, 86400, 'Já foram criadas várias contas daqui hoje. Fale com a gente no WhatsApp.'); if (await x.db.prepare('SELECT 1 FROM logins WHERE wa=?1 UNION SELECT 1 FROM clientes WHERE wa=?1').bind(wa).first()) throw new Erro('Esse WhatsApp já tem conta. Toque em Já tenho conta.', 409);
      await x.db.prepare("UPDATE clientes SET origem='site',teste=?,vence=?,dia=?,prontos=?,liberado=?,aceite=?,criado=? WHERE id=?").bind(fim, fim, +fim.slice(8), f.gratis, f.liberar === 'hora' ? 1 : 0, TERMOS + ' ' + h, Date.now(), c.id).run(); ev(x, c.id, 'cadastro'); avisa(x, 'Cadastro novo', `${d[0]} entrou para testar.`, '#c/' + c.id);
    }
    await x.db.prepare('UPDATE clientes SET nome=?,wa=?,insta=?,cidade=?,cor1=?,cor2=?,frase=? WHERE id=?').bind(...d, c.id).run(); ev(x, c.id, 'marca', '', '', 30); return { ok: 1 }; },
  async 'POST logo'(x) { const c = await leC(x); ev(x, c.id, 'logo', '', '', 10); return { logo: await poeLogo(x, c.id, x.b.dado) }; },
  async 'POST aprovar'(x) { const u = await x.db.prepare("UPDATE entregas SET estado='aprovado',pedido='' WHERE id=? AND cliente=?").bind(Number(x.b.video) || 0, x.cli.cliente).run(); if (!u.meta.changes) throw new Erro('Este vídeo não está mais aqui.', 404); ev(x, x.cli.cliente, 'aprovou'); return inicio(x, 1); },
  async 'POST ajuste'(x) {
    const p = texto(x.b.pedido, 1000); if (p.length < 3) throw new Erro('Escreva o que você quer mudar.'); await limite(x.db, 'aj-' + x.cli.cliente, 30, 3600); const r = await x.db.prepare("UPDATE entregas SET estado='ajuste',pedido=? WHERE id=? AND cliente=? RETURNING nome").bind(p, Number(x.b.video) || 0, x.cli.cliente).first(); if (!r) throw new Erro('Este vídeo não está mais aqui.', 404);
    const c = await leC(x); ev(x, c.id, 'ajuste', '', r.nome); avisa(x, 'Pediu ajuste', `${c.nome}: ${p.slice(0, 90)}`, '#c/' + c.id); return inicio(x, 1);
  },
  /* avisou que pagou: segura a conta por 3 dias, uma vez por vencimento */
  async 'POST paguei'(x) {
    const h = hoje(), [c, f] = await Promise.all([leC(x), config(x.db)]), s = situacao(c, h, f.tolerancia), nome = limpo(x.b.pagador, 60); if (c.origem === 'visita') throw new Erro('Primeiro coloque o nome e o WhatsApp da empresa.'); if (nome.length < 3) throw new Erro('Escreva o nome de quem fez o Pix, para a gente achar no extrato.'); await limite(x.db, 'pg-' + c.id, 6, 86400); let quer = c.quer, v = c.preco;
    if (x.b.plano || c.teste || s.e === 'encerrada') { const p = await x.db.prepare('SELECT id,preco FROM planos WHERE id=? AND publico=1').bind(Number(x.b.plano) || 0).first(); if (!p) throw new Erro('Escolha um plano primeiro.'); quer = p.id; v = p.preco; }
    const de = c.negou === c.vence ? Date.now() - 4 * DIA : Date.now(); // já usou neste vencimento: avisa de novo, mas não libera
    await x.db.prepare('UPDATE clientes SET pagou=?,pagador=?,quer=? WHERE id=?').bind(de, nome, quer, c.id).run(); ev(x, c.id, 'paguei'); avisa(x, 'Pix para conferir', `${c.nome}: R$ ${v.toFixed(2).replace('.', ',')}, no nome de ${nome}.`, '#inicio'); return inicio(x, 1);
  },
  /* cria ou troca a senha. Depois da senha, o link antigo para de valer e os outros aparelhos saem */
  async 'POST senha'(x) {
    const c = await leC(x); if (c.origem === 'visita') throw new Erro('Primeiro coloque o nome e o WhatsApp da empresa.'); const l = await x.db.prepare('SELECT * FROM logins WHERE cliente=?').bind(c.id).first(), nova = senhaOk(x.b.nova), sal = sorteia(); let wa = l?.wa; await limite(x.db, 'sn-' + c.id, 8, 900);
    if (l && !(c.chave && x.b.atual === undefined)) { if (!igual(await hashSenha(String(x.b.atual ?? '').slice(0, 200), l.sal), l.hash)) throw new Erro('A senha atual está errada.', 403); }
    if (!l) { wa = zapOk(x.b.wa, 1); if (c.wa && wa !== c.wa) throw new Erro('Use o WhatsApp que está no seu cadastro.'); if (await x.db.prepare('SELECT 1 FROM logins WHERE wa=?').bind(wa).first()) throw new Erro('Esse WhatsApp já entra em outra conta. Fale com a gente.', 409); }
    await x.db.batch([x.db.prepare('INSERT INTO logins (cliente,wa,sal,hash,criado) VALUES (?1,?2,?3,?4,?5) ON CONFLICT(cliente) DO UPDATE SET sal=?3,hash=?4').bind(c.id, wa, sal, await hashSenha(nova, sal), Date.now()), x.db.prepare('UPDATE clientes SET chave=NULL,wa=CASE WHEN wa=\'\' THEN ? ELSE wa END WHERE id=?').bind(wa, c.id), x.db.prepare('DELETE FROM acessos WHERE cliente=?').bind(c.id)]); await anota(x, c.id, 'senha nova');
    return json({ ok: 1 }, 200, { 'set-cookie': await abreApp(x, c.id) });
  },
  async 'POST cancelar'(x) { const c = await leC(x); if (c.teste) throw new Erro('No teste não há o que cancelar. Ele termina sozinho.'); await x.db.prepare('UPDATE clientes SET sai=? WHERE id=?').bind(Date.now(), c.id).run(); await anota(x, c.id, 'pediu cancelamento'); ev(x, c.id, 'cancelou'); avisa(x, 'Cancelou', `${c.nome} cancelou a assinatura.`, '#c/' + c.id); return inicio(x, 1); },
  async 'POST ficar'(x) { const c = await leC(x); if (situacao(c, hoje()).e !== 'saindo') throw new Erro('Essa assinatura já terminou. Escolha um plano para voltar.'); await x.db.prepare('UPDATE clientes SET sai=NULL WHERE id=?').bind(c.id).run(); await anota(x, c.id, 'desistiu de cancelar'); return inicio(x, 1); },
  async 'POST excluir'(x) { const c = await leC(x); await x.db.prepare('UPDATE clientes SET excluir=? WHERE id=?').bind(x.b.nao ? null : Date.now(), c.id).run(); await anota(x, c.id, x.b.nao ? 'desistiu de excluir' : 'pediu exclusão dos dados'); if (!x.b.nao) avisa(x, 'Quer excluir os dados', `${c.nome} pediu para apagar a conta.`, '#c/' + c.id); return inicio(x, 1); },
  async 'POST sair'(x) { await x.db.prepare(x.b.todos ? 'DELETE FROM acessos WHERE cliente=(SELECT cliente FROM acessos WHERE hash=?)' : 'DELETE FROM acessos WHERE hash=?').bind(x.cli.hash).run(); return json({ ok: 1 }, 200, { 'set-cookie': cookie(APP, '', 0) }); }
};
/* quem está só olhando não muda nada */
export const SO_OLHA = new Set(['GET inicio', 'POST sair']);
/* arquivos: logo e vídeos dele, e pedaços dos modelos. Pedaço fechado exige a autorização daquela criação */
export async function appArquivo(x, cam) {
  if (cam[0] === 'arquivo' && cam.length === 2) { const c = await leC(x); if (cam[1] !== c.logo && !await x.db.prepare('SELECT 1 FROM entregas WHERE cliente=? AND arquivo=?').bind(c.id, cam[1]).first()) throw new Erro('Arquivo não encontrado.', 404); return arquivo(x, cam[1]); }
  if (cam[0] === 'aba' && cam.length === 2) { if (!await x.db.prepare("SELECT 1 FROM arquivos WHERE id=? AND tipo='aba'").bind(cam[1]).first()) throw new Erro('Arquivo não encontrado.', 404); return arquivo(x, cam[1]); }
  if (cam[0] === 'm' && cam.length === 4) { const m = await leModelo(x, cam[1]); await podeBaixar(x, m, cam[2]); return entregaPedaco(x, m, cam[2], cam[3]); } return null;
}
export async function podeBaixar(x, m, arq) {
  if (arq === 'arteg') throw new Erro('Não encontrado.', 404); // a capa grande é só do painel
  if (!FECHADOS.includes(arq)) { if (m.estado !== 'no_ar') throw new Erro('Esse vídeo saiu da biblioteca.', 404); return; }
  const t = x.url.searchParams.get('t') || '', r = /^[0-9a-f]{32}$/.test(t) && await x.db.prepare('SELECT 1 FROM criacoes WHERE cliente=? AND modelo=? AND senha=? AND expira>?').bind(x.cli.cliente, m.id, await sha(t), Date.now()).first(); if (!r) throw new Erro('Essa autorização venceu. Toque em Baixar vídeo de novo.', 403);
}
