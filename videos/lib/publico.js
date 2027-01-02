/* Entrada: o que qualquer pessoa pode chamar sem estar logada. */
import { Erro, json, sorteia, sha, igual, hashSenha, hoje, limite, perdoa, limpo, zapOk, senhaOk, config, abrePainel, abreApp, anota } from './base.js';
import { soma } from './datas.js';
import { avisa } from './avisos.js';
export const TERMOS = '2027-01';
const resp = (o, ck) => json(o, 200, { 'set-cookie': ck }), SAL = '00000000000000000000000000000000';
export const publico = {
  async 'GET entrada'(x) { const c = await config(x.db); return { cadastro: !!c.cadastro, gratis: c.gratis, dias: c.dias, ajuda: c.ajuda, dono: c.dono }; },
  /* visita: entra na hora, sem preencher. Vira cadastro quando a pessoa põe o nome e o WhatsApp. Visita parada há 60 dias some */
  async 'POST visitar'(x) {
    const f = await config(x.db); if (!f.cadastro) throw new Erro('O cadastro está fechado agora.', 403); await limite(x.db, 'vis-' + x.ip, 40, 86400); const h = hoje(), fim = soma(h, 60), cod = String(1000 + crypto.getRandomValues(new Uint16Array(1))[0] % 9000), V = "(SELECT id FROM clientes WHERE origem='visita' AND COALESCE(visto,criado)<?)", a = Date.now() - 60 * 864e5;
    const c = await x.db.prepare("INSERT INTO clientes (nome,wa,insta,cidade,ramo,info,videos,preco,vence,dia,criado,prontos,teste,liberado,codigo,origem) VALUES ('','','','','Energia solar','',0,0,?,?,?,?,?,?,?,'visita') RETURNING id").bind(fim, +fim.slice(8), Date.now(), f.gratis, fim, f.liberar === 'hora' ? 1 : 0, cod).first();
    x.depois(x.db.batch([x.db.prepare('DELETE FROM arquivos WHERE cliente IN ' + V).bind(a), x.db.prepare('DELETE FROM acessos WHERE cliente IN ' + V).bind(a), x.db.prepare('DELETE FROM eventos WHERE cliente IN ' + V).bind(a), x.db.prepare('DELETE FROM eventos WHERE criado<?').bind(Date.now() - 400 * 864e5), x.db.prepare("DELETE FROM clientes WHERE origem='visita' AND COALESCE(visto,criado)<?").bind(a)])); return resp({ vai: '/app' }, await abreApp(x, c.id));
  },
  /* cliente entra com WhatsApp e senha */
  async 'POST entrar'(x) {
    const wa = zapOk(x.b.wa, 1); await limite(x.db, 'ent-' + wa + x.ip, 6, 900); await limite(x.db, 'ip-' + x.ip, 30, 900);
    const l = await x.db.prepare('SELECT * FROM logins WHERE wa=?').bind(wa).first(), h = await hashSenha(String(x.b.senha ?? '').slice(0, 200), l?.sal || SAL); if (!l || !igual(h, l.hash)) throw new Erro('WhatsApp ou senha errados. Confira e tente de novo.', 401);
    await perdoa(x.db, 'ent-' + wa + x.ip); return resp({ vai: '/app' }, await abreApp(x, l.cliente));
  },
  /* link que o dono manda. Vale até a pessoa criar uma senha; depois disso só um link novo */
  async 'POST link'(x) {
    await limite(x.db, 'lnk-' + x.ip, 30, 900); const c = /^[0-9a-f]{32}$/.test(x.b.chave || '') && await x.db.prepare('SELECT id FROM clientes WHERE chave=?').bind(x.b.chave).first(); if (!c) throw new Erro('Este link não vale mais. Entre com o seu WhatsApp e a sua senha.', 404);
    await x.db.prepare('UPDATE clientes SET esqueceu=NULL WHERE id=?').bind(c.id).run(); return resp({ vai: '/app' }, await abreApp(x, c.id));
  },
  async 'POST esqueci'(x) {
    const wa = zapOk(x.b.wa, 1); await limite(x.db, 'esq-' + x.ip, 6, 3600); const l = await x.db.prepare('SELECT cliente id FROM logins WHERE wa=?1 UNION SELECT id FROM clientes WHERE wa=?1 LIMIT 1').bind(wa).first();
    if (l) { const u = await x.db.prepare('UPDATE clientes SET esqueceu=? WHERE id=? AND esqueceu IS NULL RETURNING nome').bind(Date.now(), l.id).first(); if (u) avisa(x, 'Pediu um link novo', `${u.nome} não está conseguindo entrar.`, '#c/' + l.id); } return { ok: 1 };
  },
  async 'POST criar-conta'(x) {
    const f = await config(x.db); if (!f.cadastro) throw new Erro('O cadastro está fechado agora. Fale com a gente no WhatsApp.', 403);
    if (x.b.site || !(Number(x.b.t) > 1500)) throw new Erro('Confira os campos e tente de novo.'); // robô preenche tudo na hora
    const nome = limpo(x.b.nome, 60), wa = zapOk(x.b.wa, 1), senha = senhaOk(x.b.senha); if (nome.length < 2) throw new Erro('Escreva o nome da sua empresa.'); if (!x.b.aceito) throw new Erro('Para criar a conta, aceite os termos de uso.');
    await limite(x.db, 'novo-' + x.ip, 5, 86400, 'Já foram criadas várias contas daqui hoje. Fale com a gente no WhatsApp.');
    if (await x.db.prepare('SELECT 1 FROM logins WHERE wa=?1 UNION SELECT 1 FROM clientes WHERE wa=?1').bind(wa).first()) throw new Erro('Esse WhatsApp já tem conta. Toque em Entrar ou em Esqueci a senha.', 409);
    const h = hoje(), fim = soma(h, f.dias), sal = sorteia(), cod = String(1000 + crypto.getRandomValues(new Uint16Array(1))[0] % 9000), hash = await hashSenha(senha, sal), c = await x.db.prepare("INSERT INTO clientes (nome,wa,insta,cidade,ramo,info,videos,preco,vence,dia,criado,prontos,teste,liberado,codigo,origem,aceite) VALUES (?,?,'','','Energia solar','',0,0,?,?,?,?,?,?,?,'site',?) RETURNING id").bind(nome, wa, fim, +fim.slice(8), Date.now(), f.gratis, fim, f.liberar === 'hora' ? 1 : 0, cod, TERMOS + ' ' + h).first();
    try { await x.db.prepare('INSERT INTO logins VALUES (?,?,?,?,?)').bind(c.id, wa, sal, hash, Date.now()).run(); } catch (e) { await x.db.prepare('DELETE FROM clientes WHERE id=?').bind(c.id).run(); throw new Erro('Esse WhatsApp já tem conta. Toque em Entrar ou em Esqueci a senha.', 409); }
    avisa(x, 'Cadastro novo', `${nome} criou uma conta para testar.`, '#c/' + c.id); return resp({ vai: '/app' }, await abreApp(x, c.id));
  },
  /* dono do sistema */
  async 'POST painel'(x) {
    await limite(x.db, 'adm-' + x.ip, 8, 900); const s = await x.db.prepare('SELECT * FROM senha').first(); if (!s?.hash || !igual(await hashSenha(String(x.b.senha ?? '').slice(0, 200), s.sal), s.hash)) throw new Erro('Senha errada. Tente de novo.', 401); await perdoa(x.db, 'adm-' + x.ip); await anota(x, 0, 'painel: entrou'); return resp({ vai: '/painel' }, await abrePainel(x));
  },
  async 'POST criar-senha'(x) {
    await limite(x.db, 'adm-' + x.ip, 8, 900); const senha = senhaOk(x.b.senha), sal = sorteia(), u = await x.db.prepare('UPDATE senha SET sal=?,hash=?,convite=NULL WHERE convite=? AND convite_expira>?').bind(sal, await hashSenha(senha, sal), await sha(String(x.b.convite ?? '')), Date.now()).run(); if (!u.meta.changes) throw new Erro('Este link já foi usado ou venceu.', 403);
    await x.db.prepare('DELETE FROM sessoes').run(); await anota(x, 0, 'painel: senha nova'); return resp({ vai: '/painel' }, await abrePainel(x));
  }
};
