/* Modelos de vídeo: onde ficam guardados, quem pode ver e em que época aparecem. */
import { Erro, json } from './base.js';
import { epoca } from './datas.js';
/* cada banco grátis guarda até 500 MB. O texto ocupa um terço a mais que o arquivo */
export const CABE = 48e7, PEDACO = 45e4, INCHA = 1.345, ARQS = ['capa', 'previa', 'base', 'mapas', 'audio'], FECHADOS = ['base', 'mapas', 'audio'];
/* arte da capa: um pacote para a tela e um grande para baixar. Nem todo vídeo tem */
export const ARTE = ['arte', 'arteg']; const ARTE_SITE = { '01': { arte: ['arte.webp'], arteg: ['arteg.webp'] } };
export const bancos = env => Object.keys(env).filter(k => /^MODELOS\d$/.test(k)).sort().map(k => [k, env[k]]);
const qual = (x, m) => { const b = x.env[m.guarda]; if (!b) throw new Erro('O lugar onde este vídeo estava guardado não está ligado.', 503); return b; };
const ocupa = async db => ((await db.prepare('SELECT SUM(tam) t FROM partes').first())?.t || 0) * 1.02; // pelo que está guardado: o banco não encolhe quando se apaga, mas reaproveita o lugar
/* quanto ainda cabe, somando os bancos */
export async function espaco(x) { const l = await Promise.all(bancos(x.env).map(async ([k, b]) => [k, Math.max(0, CABE - await ocupa(b).catch(() => CABE))])); return { l, cabem: l.reduce((a, b) => a + Math.floor(b[1] / (62e6 * INCHA)), 0), livre: Math.round(l.reduce((a, b) => a + b[1], 0) / INCHA), total: Math.round(l.length * CABE / INCHA) }; }
export async function escolheBanco(x, tam) { const { l } = await espaco(x), b = l.find(q => q[1] >= tam * INCHA); if (!b) throw new Erro('Acabou o espaço dos vídeos. Apague um modelo antigo para colocar este.', 507); return b[0]; }
export const poePedaco = (x, m, arq, n, d) => qual(x, m).prepare('INSERT INTO partes (modelo,arq,n,tam,d) VALUES (?1,?2,?3,?4,?5) ON CONFLICT(modelo,arq,n) DO UPDATE SET tam=?4,d=?5').bind(m.id, arq, n, d.length, d).run();
export const quePedacos = async (x, m) => m.guarda === 'site' ? [] : (await qual(x, m).prepare('SELECT arq,n,tam FROM partes WHERE modelo=? ORDER BY arq,n').bind(m.id).all()).results;
export const apagaPedacos = async (x, m) => { if (m.guarda !== 'site' && x.env[m.guarda]) await x.env[m.guarda].prepare('DELETE FROM partes WHERE modelo=?').bind(m.id).run(); };
/* entrega um pedaço como texto; quem decodifica é o aparelho, porque aqui custaria caro */
export async function entregaPedaco(x, m, arq, n) {
  if (![...ARQS, ...ARTE].includes(arq) || !/^\d{1,4}$/.test(n)) throw new Erro('Não encontrado.', 404); const r = await qual(x, m).prepare('SELECT d FROM partes WHERE modelo=? AND arq=? AND n=?').bind(m.id, arq, +n).first(); if (!r) throw new Erro('Esse pedaço do vídeo não está mais aqui.', 404);
  return new Response(r.d, { headers: { 'content-type': 'text/plain', 'cache-control': FECHADOS.includes(arq) ? 'no-store' : 'private, max-age=31536000, immutable', 'x-content-type-options': 'nosniff' } });
}
/* endereços dos arquivos. grupo: 'a' para o app, 'p' para o painel; t: autorização de uma criação */
export function enderecos(m, grupo, quais, t = '') {
  const a = { ...m.guarda === 'site' && ARTE_SITE[m.id], ...JSON.parse(m.arq) }, r = {}, av = quais.includes('arte') && JSON.parse(m.info).av, q = t ? '?t=' + t : m.guarda === 'site' ? '' : '?v=' + (m.v || 0); for (const k of quais) r[k] = m.guarda === 'site' ? (a[k] || []).map(f => `/modelos/${m.id}/${f}${q}`) : Array.from({ length: a[k] || 0 }, (_, i) => `/api/${grupo}/m/${m.id}/${k}/${i}${q}${av && ARTE.includes(k) ? '-' + av : ''}`); return r;
}
export const leModelo = async (x, id) => { const m = /^[a-z0-9]{2,32}$/.test(String(id ?? '')) && await x.db.prepare('SELECT * FROM modelos WHERE id=?').bind(String(id)).first(); if (!m) throw new Erro('Esse vídeo não está mais aqui.', 404); return m; };
/* imagem escolhida pelo dono para cada categoria. 0 é a bolinha Todos */
export const imgAbas = async db => Object.fromEntries((await db.prepare("SELECT k,v FROM ajustes WHERE k LIKE 'aba-img-%'").all()).results.map(r => [r.k.slice(8), JSON.parse(r.v)]));
/* lista o que o cliente pode ver hoje. Vídeo que só está em abas fora de época some até a época voltar */
export async function vitrine(x, h) {
  const [m, b, l] = (await x.db.batch([x.db.prepare("SELECT id,nome,legenda,info,arq,guarda,fixo,ordem,saiu FROM modelos WHERE estado='no_ar' ORDER BY fixo DESC,ordem DESC,saiu DESC"), x.db.prepare('SELECT * FROM abas ORDER BY fixa DESC,ordem,id'), x.db.prepare('SELECT modelo,aba FROM modelo_abas')])).map(r => r.results);
  const vale = new Map(b.map(a => { const e = epoca(a, h); return [a.id, !e || e.agora]; })), de = new Map(); for (const { modelo, aba } of l) if (vale.has(aba)) de.set(modelo, [...de.get(modelo) || [], aba]);
  const ms = m.filter(q => { const a = de.get(q.id); return !a || a.some(i => vale.get(i)); }).map(q => ({ ...q, abas: (de.get(q.id) || []).filter(i => vale.get(i)) }));
  const im = await imgAbas(x.db); return { modelos: ms, todos: im[0], abas: b.filter(a => vale.get(a.id) && ms.some(q => q.abas.includes(a.id))).map(a => ({ id: a.id, nome: a.nome, fixa: a.fixa, img: im[a.id] })) };
}
export const paraTela = (m, grupo) => { const i = JSON.parse(m.info); return { id: m.id, nome: m.nome, legenda: m.legenda, total: i.total, final: i.final, logo: i.logo, quadros: i.quadros, capa: i.capa, cena: i.cena, mov: i.mov, bytes: i.bytes, v: m.saiu || 0, texto: m.guarda !== 'site', fixo: m.fixo, abas: m.abas, saiu: m.saiu, arq: enderecos({ ...m, v: m.saiu }, grupo, grupo === 'p' ? ['capa', 'previa', ...ARTE] : ['capa', 'previa', 'arte']) }; };
/* primeira vez: coloca as abas, os planos de exemplo (escondidos) e o vídeo que já existe no site */
export async function semeia(x) {
  if (await x.db.prepare("SELECT 1 FROM ajustes WHERE k='semente'").first()) return; const t = Date.now(), A = (i, n, e, f) => x.db.prepare('INSERT OR IGNORE INTO abas (id,nome,fixa,ordem,epoca) VALUES (?,?,?,?,?)').bind(i, n, f ? 1 : 0, i, e || null), P = (i, n, v, p, q, tx) => x.db.prepare('INSERT OR IGNORE INTO planos (id,nome,preco,prontos,videos,texto,publico,ordem) VALUES (?,?,?,?,?,?,0,?)').bind(i, n, v, p, q, tx, i);
  const leg = 'O sol já está fazendo a parte dele. ☀️\n\nTodo dia, ele entrega energia de graça em cima do seu telhado. E todo mês, a conta de luz chega do mesmo jeito.\n\nE se essa luz trabalhasse para você? Na casa, no comércio ou no campo.\n\nA [empresa] avalia o seu consumo e o seu telhado e explica, sem complicação, se a energia solar faz sentido para você.\n\n📍 [cidade]\n📲 Chame no WhatsApp: [whatsapp]\n\n#energiasolar #energiafotovoltaica #paineissolares #contadeluz #energialimpa';
  const info = { total: 28.6, final: 24.05, quadros: 858, capa: 1.75, bytes: 37388256, logo: [{ t: [.35, 2.15], cx: 540, cy: 330, w: 380, h: 170 }, { t: [20.35, 22.45], cx: 540, cy: 520, w: 620, h: 300 }] }, arq = { capa: ['capa.jpg'], previa: ['previa.mp4'], base: ['base.0', 'base.1'], mapas: ['mapas.mp4'], audio: ['audio.m4a'] };
  await x.db.batch([A(1, 'Ano Novo', 'ano-novo', 1), A(2, 'Conta de luz'), A(3, 'Como funciona'), A(4, 'Casa'), A(5, 'Comércio'), A(6, 'Campo'), P(1, 'Presença', 97, 12, 0, 'Vídeos prontos com a sua marca, para postar toda semana.'), P(2, 'Completo', 497, 12, 4, 'Os prontos e mais 4 vídeos feitos só para a sua empresa.'), P(3, 'Destaque', 897, 20, 8, 'Para quem quer aparecer quase todo dia.'),
    x.db.prepare("INSERT OR IGNORE INTO modelos (id,nome,legenda,info,arq,guarda,tam,estado,fixo,criado,saiu) VALUES ('01','O sol já faz a parte dele',?,?,?,'site',37388256,'no_ar',0,?,?)").bind(leg, JSON.stringify(info), JSON.stringify(arq), t, t), x.db.prepare("INSERT OR IGNORE INTO modelo_abas VALUES ('01',2)"), x.db.prepare("INSERT OR IGNORE INTO modelo_abas VALUES ('01',4)"), x.db.prepare("INSERT OR IGNORE INTO ajustes (k,v) VALUES ('semente','1')")]);
}
export const naoAchei = () => json({ erro: 'Não encontrado.' }, 404);
